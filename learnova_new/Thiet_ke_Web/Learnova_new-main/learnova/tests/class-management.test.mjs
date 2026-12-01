import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webcrypto } from "node:crypto";
import { classView } from "../teacher/classes/classes-view.js";
globalThis.crypto ??= webcrypto;

const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
};
let sequence = 0;
async function load(clear = true) {
  if (clear) memory.clear();
  const source = await readFile(new URL("../assets/js/data.js", import.meta.url), "utf8");
  return import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}#${++sequence}`);
}
const fields = (extra = {}) => ({ name: "Lớp thử", code: "TH-TEST", grade: 2, subjects: ["toan"], year: "2026-2027", ...extra });

test("LH01: thêm lớp, cập nhật dữ liệu chung và giữ lớp sau khi tải lại", async () => {
  const d = await load();
  const c = d.createClass(fields());
  assert.equal(d.CLASS_BY_ID[c.id], c);
  assert.equal(d.studentsOf(c.id).length, 0);
  assert.ok(d.getGarden().some((x) => x.id === c.id));
  const reloaded = await load(false);
  assert.equal(reloaded.CLASS_BY_ID[c.id].code, "TH-TEST");
  assert.equal(reloaded.STUDENTS.length, 165);
});

test("LH01: chặn trường thiếu, mã trùng, khối sai và năm học sai", async () => {
  const d = await load();
  for (const invalid of [{ name: " " }, { code: "th-1a" }, { grade: 6 }, { subjects: [] }, { year: "2026-2028" }]) {
    assert.throws(() => d.createClass(fields(invalid)));
  }
  assert.equal(d.CLASSES.length, 5);
});

test("LH01: báo lỗi lưu trữ, không thêm lớp khi chưa lưu được", async () => {
  const d = await load();
  const original = localStorage.setItem;
  localStorage.setItem = () => { throw new Error("quota"); };
  try { assert.throws(() => d.createClass(fields()), /Không lưu được/); }
  finally { localStorage.setItem = original; }
  assert.equal(d.CLASSES.length, 5);
});

test("LH02: sửa lớp giữ nguyên định danh, học sinh và cập nhật sau tải lại", async () => {
  const d = await load();
  const original = d.CLASS_BY_ID["1A"], students = d.studentsOf("1A").map((s) => s.id);
  d.updateClass("1A", fields({ code: "TH-1A", name: "Lớp Một A" }));
  assert.equal(d.CLASS_BY_ID["1A"], original);
  assert.deepEqual(d.studentsOf("1A").map((s) => s.id), students);
  assert.throws(() => d.updateClass("1A", fields({ code: "th-2b" })), /Mã lớp/);
  const reloaded = await load(false);
  assert.equal(reloaded.CLASS_BY_ID["1A"].name, "Lớp Một A");
});

test("LH03: lớp có học sinh phải chuyển sang lớp khác trước khi xóa", async () => {
  const d = await load();
  for (const target of ["", "1A", "khong-co"]) assert.throws(() => d.deleteClass("1A", target), /Cần chọn lớp/);
  const student = d.studentsOf("1A")[0], parent = student.parent;
  const oldResults = d.studentSummary(student.id).total;
  d.deleteClass("1A", "2B");
  assert.equal(d.CLASS_BY_ID["1A"], undefined);
  assert.equal(d.studentsOf("2B").length, 65);
  assert.equal(student.parent, parent);
  assert.equal(d.studentSummary(student.id).total, oldResults);
  d.updateClass("2B", fields({ code: "TH-2B" }));
  const reloaded = await load(false);
  assert.equal(reloaded.CLASS_BY_ID["1A"], undefined);
  assert.equal(reloaded.studentsOf("2B").length, 65);
  assert.ok(reloaded.STUDENTS.every((s) => reloaded.CLASS_BY_ID[s.classId]));
});

test("LH03: xóa lớp trống và giữ kết quả sau tải lại", async () => {
  const d = await load(), c = d.createClass(fields());
  d.deleteClass(c.id);
  assert.equal(d.CLASSES.length, 5);
  const reloaded = await load(false);
  assert.equal(reloaded.CLASS_BY_ID[c.id], undefined);
});

test("LH04: đổi trạng thái, ẩn khỏi vườn và khôi phục sau tải lại", async () => {
  const d = await load();
  for (const status of ["Đã kết thúc", "Lưu trữ"]) {
    d.setClassStatus("1A", status);
    assert.ok(!d.getGarden().some((c) => c.id === "1A"));
    assert.equal(d.activeClasses().length, 4);
    assert.equal(d.studentsOf("1A").length, 32);
  }
  assert.throws(() => d.deleteClass("2B", "1A"), /Cần chọn lớp/);
  assert.throws(() => d.setClassStatus("1A", "Sai"), /không hợp lệ/);
  const reloaded = await load(false);
  assert.equal(reloaded.CLASS_BY_ID["1A"].status, "Lưu trữ");
  reloaded.setClassStatus("1A", "Đang hoạt động");
  assert.equal(reloaded.getGarden().length, 5);
});

test("LH05: số liệu dùng toàn bộ kết quả lọc và phân trang không lặp, không sót", async () => {
  const d = await load();
  for (let i = 0; i < 12; i++) d.createClass(fields({ code: `NEW-${i}` }));
  const first = classView(d.CLASSES, d.STUDENTS, { perPage: 5 });
  assert.equal(first.rows.length, 17);
  assert.equal(first.students, 165);
  assert.equal(first.pages, 4);
  const all = Array.from({ length: 4 }, (_, i) => classView(d.CLASSES, d.STUDENTS, { page: i + 1, perPage: 5 }).items).flat();
  assert.equal(new Set(all.map((c) => c.id)).size, 17);
  const filtered = classView(d.CLASSES, d.STUDENTS, { search: "TH-1A", grade: "1", page: 4 });
  assert.equal(filtered.rows.length, 1);
  assert.equal(filtered.students, 32);
  assert.equal(filtered.linked, d.parentLinkStats(d.studentsOf("1A")).linked);
  assert.equal(filtered.page, 1);
  const empty = classView(d.CLASSES, d.STUDENTS, { search: "Không có lớp này", page: 99 });
  assert.equal(empty.students, 0);
  assert.deepEqual(empty.items, []);
  assert.equal(empty.page, 1);
});

test("LH06: nhân bản chỉ cấu hình lớp, sinh mã riêng và lưu màu đã chọn", async () => {
  const d = await load();
  const copy = d.createClass({ ...d.copyClassFields("1A"), color: "blue" });
  const second = d.createClass(d.copyClassFields("1A"));
  assert.notEqual(copy.id, "1A");
  assert.notEqual(copy.code, second.code);
  assert.equal(d.studentsOf(copy.id).length, 0);
  assert.notEqual(copy.subjects, d.CLASS_BY_ID["1A"].subjects);
  assert.equal(d.STUDENTS.length, 165);
  const reloaded = await load(false);
  assert.equal(reloaded.CLASS_BY_ID[copy.id].color, "blue");
});

test("GARDEN dùng ở thanh trên cùng đồng bộ sau thao tác lớp và tải lại", async () => {
  const d = await load();
  const c = d.createClass(fields());
  assert.equal(d.GARDEN.length, 6);
  d.updateClass(c.id, fields({ name: "Lớp đã sửa" }));
  assert.equal(d.GARDEN.find((item) => item.id === c.id).name, "Lớp đã sửa");
  d.setClassStatus(c.id, "Lưu trữ");
  assert.equal(d.GARDEN.length, 5);
  const reloaded = await load(false);
  assert.deepEqual(reloaded.GARDEN, reloaded.getGarden());
  reloaded.setClassStatus(c.id, "Đang hoạt động");
  assert.equal(reloaded.GARDEN.length, 6);
  reloaded.deleteClass(c.id);
  assert.equal(reloaded.GARDEN.length, 5);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const memory = new Map();
const storage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
globalThis.localStorage = storage;
let sequence = 0;
async function load(clear = true) {
  if (clear) memory.clear();
  const source = await readFile(new URL("../assets/js/data.js", import.meta.url), "utf8");
  return import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}#students-${++sequence}`);
}
const fields = (extra = {}) => ({ id: "HS2026166", name: "Nguyễn An", classId: "1A", gender: "Nam", dob: "2020-03-12", ...extra });
const parent = { name: "Nguyễn Bình", relation: "Bố", phone: "0900 123 456", email: "binh@example.com" };

test("Thêm học sinh vào lớp, mở được kết quả trống và lưu sau tải lại", async () => {
  const d = await load();
  assert.equal(d.nextStudentCode(), "HS2026166");
  const s = d.createStudent(fields());
  assert.equal(d.STUDENT_BY_ID[s.id], s);
  assert.equal(d.studentsOf("1A").length, 33);
  assert.equal(s.link, "none");
  assert.equal(s.parent, null);
  assert.equal(d.studentSummary(s.id).total, 0);
  assert.equal(d.nextStudentCode(), "HS2026167");
  const reloaded = await load(false);
  assert.equal(reloaded.STUDENTS.length, 166);
  assert.equal(reloaded.STUDENT_BY_ID[s.id].name, "Nguyễn An");
});

test("Thông tin phụ huynh mới chờ xác nhận, chỉnh sửa được giữ sau tải lại", async () => {
  const d = await load();
  const s = d.createStudent(fields({ parent }));
  assert.equal(s.link, "pending");
  assert.equal(d.parentLinkStats(d.studentsOf("1A")).pending, 5);
  d.saveParent(s.id, { ...parent, name: "Nguyễn Bình đã sửa" }, "pending");
  const reloaded = await load(false);
  assert.equal(reloaded.STUDENT_BY_ID[s.id].parent.name, "Nguyễn Bình đã sửa");
  assert.equal(reloaded.STUDENT_BY_ID[s.id].link, "pending");
});

test("Chặn ngày sinh sai, trường thiếu và liên hệ phụ huynh sai", async () => {
  const d = await load();
  for (const invalid of [{ name: " " }, { dob: "2020-02-30" }, { dob: "2030-01-01" }, { gender: "" }, { classId: "khong-co" },
    { parent: { ...parent, name: "" } }, { parent: { ...parent, phone: "123" } }, { parent: { ...parent, email: "sai-email" } }]) {
    assert.throws(() => d.createStudent(fields(invalid)));
  }
  d.setClassStatus("1A", "Lưu trữ");
  assert.throws(() => d.createStudent(fields()), /lớp đang hoạt động/);
  assert.equal(d.STUDENTS.length, 165);
});

test("Chuyển lớp khi xóa vẫn giữ học sinh thêm mới, không tái sinh học sinh mẫu", async () => {
  const d = await load();
  const s = d.createStudent(fields({ parent }));
  d.deleteClass("1A", "2B");
  const reloaded = await load(false);
  assert.equal(reloaded.STUDENTS.length, 166);
  assert.equal(reloaded.STUDENT_BY_ID[s.id].classId, "2B");
  assert.equal(reloaded.studentsOf("2B").length, 66);
  assert.equal(reloaded.studentsOf("1A").length, 0);
  assert.equal(reloaded.STUDENT_BY_ID[s.id].parent.name, parent.name);
});

test("Học sinh thêm mới vẫn được nạp khi lớp đã lưu trữ", async () => {
  const d = await load();
  const s = d.createStudent(fields());
  d.setClassStatus("1A", "Lưu trữ");
  const reloaded = await load(false);
  assert.equal(reloaded.STUDENT_BY_ID[s.id].classId, "1A");
});

test("Lỗi lưu trữ không tạo học sinh dở dang", async () => {
  const d = await load(), original = storage.setItem;
  storage.setItem = () => { throw Error("quota"); };
  try { assert.throws(() => d.createStudent(fields()), /Không lưu được học sinh/); }
  finally { storage.setItem = original; }
  assert.equal(d.STUDENTS.length, 165);
  assert.equal(d.STUDENT_BY_ID.HS2026166, undefined);
});

test("Mã được sinh khi lưu, bỏ qua mã nhập tay và không trùng bản ghi trước", async () => {
  const d = await load();
  const first = d.createStudent(fields({ id: "HS2026001" }));
  const second = d.createStudent(fields({ id: first.id }));
  assert.equal(first.id, "HS2026166");
  assert.equal(second.id, "HS2026167");
  const reloaded = await load(false);
  assert.equal(reloaded.createStudent(fields()).id, "HS2026168");
});

test("Sửa học sinh mẫu giữ mã, ngày tham gia, kết quả và lưu sau tải lại", async () => {
  const d = await load();
  const s = d.STUDENTS[0], id = s.id, joined = s.joined;
  const results = d.query({ studentId: id }).map((row) => row.score);
  d.updateStudent(id, { ...s, id: "MA-SAI", name: "Tên đã chỉnh", classId: "2B" });
  assert.equal(d.STUDENT_BY_ID[id], s);
  assert.equal(s.id, id);
  assert.equal(s.joined, joined);
  assert.deepEqual(d.query({ studentId: id }).map((row) => row.score), results);
  const reloaded = await load(false);
  assert.equal(reloaded.STUDENT_BY_ID[id].name, "Tên đã chỉnh");
  assert.equal(reloaded.STUDENT_BY_ID[id].classId, "2B");
  assert.deepEqual(reloaded.query({ studentId: id }).map((row) => row.score), results);
});

test("Sửa thông tin liên hệ phụ huynh yêu cầu xác nhận lại và không bị dữ liệu cũ ghi đè", async () => {
  const d = await load();
  const s = d.STUDENTS.find((item) => item.link === "linked");
  const original = { ...s.parent };
  memory.set("learnova.parentEdits", JSON.stringify({ [s.id]: { parent: original, link: "linked" } }));
  d.updateStudent(s.id, { ...s, name: "Sửa tên, giữ liên hệ" });
  assert.equal(s.link, "linked");
  d.updateStudent(s.id, { ...s, parent: { ...s.parent, phone: "0912 345 678" } });
  assert.equal(s.link, "pending");
  const reloaded = await load(false);
  assert.equal(reloaded.STUDENT_BY_ID[s.id].parent.phone, "0912 345 678");
  assert.equal(reloaded.STUDENT_BY_ID[s.id].link, "pending");
});

test("Nhân bản có mã riêng, phụ huynh chờ xác nhận và không mang theo kết quả", async () => {
  const d = await load();
  const source = d.STUDENTS.find((s) => s.link === "linked");
  const copy = d.createStudent(d.copyStudentFields(source.id));
  assert.notEqual(copy.id, source.id);
  assert.notEqual(copy.parent, source.parent);
  assert.equal(copy.link, "pending");
  assert.equal(d.studentSummary(copy.id).total, 0);
  assert.match(copy.name, /bản sao/);
  const reloaded = await load(false);
  assert.equal(reloaded.STUDENT_BY_ID[copy.id].parent.name, source.parent.name);
  assert.equal(reloaded.studentSummary(copy.id).total, 0);
});

test("Xóa học sinh mẫu không tái xuất hiện sau tải lại và không còn kết quả trong thống kê", async () => {
  const d = await load(), id = d.STUDENTS[0].id;
  d.deleteStudent(id);
  assert.equal(d.STUDENTS.length, 164);
  assert.equal(d.STUDENT_BY_ID[id], undefined);
  assert.equal(d.query({ studentId: id }).length, 0);
  const reloaded = await load(false);
  assert.equal(reloaded.STUDENT_BY_ID[id], undefined);
  assert.equal(reloaded.STUDENTS.length, 164);
  assert.ok(!reloaded.SUBMISSIONS.some((row) => row.studentId === id));
});

test("Xóa học sinh mới không tái sử dụng mã, kể cả sau tải lại", async () => {
  const d = await load(), s = d.createStudent(fields());
  d.deleteStudent(s.id);
  assert.equal(d.nextStudentCode(), "HS2026167");
  const reloaded = await load(false);
  assert.equal(reloaded.STUDENT_BY_ID[s.id], undefined);
  assert.equal(reloaded.createStudent(fields()).id, "HS2026167");
});

test("Lỗi lưu trữ khi sửa hoặc xóa giữ nguyên học sinh và kết quả", async () => {
  const d = await load(), s = d.STUDENTS[0], originalName = s.name, results = d.query({ studentId: s.id }).length;
  const originalSet = storage.setItem;
  storage.setItem = () => { throw Error("quota"); };
  try {
    assert.throws(() => d.updateStudent(s.id, { ...s, name: "Không lưu được" }), /Không lưu được/);
    assert.throws(() => d.deleteStudent(s.id), /Không lưu được/);
  } finally { storage.setItem = originalSet; }
  assert.equal(s.name, originalName);
  assert.equal(d.STUDENTS.length, 165);
  assert.equal(d.query({ studentId: s.id }).length, results);
});

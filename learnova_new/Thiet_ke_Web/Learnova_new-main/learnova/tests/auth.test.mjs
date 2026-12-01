import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { DEMO_TEACHER, signIn, signOut, getTeacherSession, registerTeacher } from "../assets/js/auth.js";

function storage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    clear: () => values.clear(),
    values,
  };
}

beforeEach(() => {
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
});

const credentials = (overrides = {}) => ({ username: DEMO_TEACHER.email, password: DEMO_TEACHER.password, role: "teacher", ...overrides });

test("Giáo viên đăng nhập đúng mở Tổng quan, không lưu mật khẩu", async () => {
  const result = await signIn(credentials());
  assert.equal(result.ok, true);
  const target = new URL(result.redirect);
  assert.equal(target.hash, "#/overview");
  assert(target.pathname.endsWith("/index.html"));
  assert.equal(getTeacherSession().role, "teacher");
  assert.equal(localStorage.values.size, 0);
  const stored = [...sessionStorage.values.values()].join("");
  assert(!stored.includes(DEMO_TEACHER.password));
  assert(!stored.includes('"password"'));
});

test("Cho phép email có chữ hoa hoặc tên đăng nhập với khoảng trắng ngoài", async () => {
  assert.equal((await signIn(credentials({ username: " THULAN@LEARNOVA.VN " }))).ok, true);
  signOut();
  assert.equal((await signIn(credentials({ username: " giaovien " }))).ok, true);
});

test("Sai tài khoản hoặc mật khẩu không tạo phiên", async () => {
  for (const fields of [{ username: "unknown" }, { password: "wrong" }, { password: DEMO_TEACHER.password + " " }, { username: "", password: "" }]) {
    assert.equal((await signIn(credentials(fields))).ok, false);
    assert.equal(getTeacherSession(), null);
  }
});

test("Học sinh và vai trò chưa hỗ trợ không được vào tài khoản giáo viên", async () => {
  for (const role of ["student", "parent", "admin"]) {
    assert.equal((await signIn(credentials({ role }))).ok, false);
    assert.equal(getTeacherSession(), null);
  }
});

test("Ghi nhớ phiên và chuyển sang phiên tạm thời không để lại phiên cũ", async () => {
  await signIn(credentials({ remember: true }));
  assert.equal(localStorage.values.size, 1);
  assert.equal(sessionStorage.values.size, 0);
  assert.equal(getTeacherSession().email, DEMO_TEACHER.email);
  await signIn(credentials({ remember: false }));
  assert.equal(localStorage.values.size, 0);
  assert.equal(sessionStorage.values.size, 1);
  await signIn(credentials({ remember: true }));
  assert.equal(localStorage.values.size, 1);
  assert.equal(sessionStorage.values.size, 0);
  signOut();
  assert.equal(localStorage.values.size + sessionStorage.values.size, 0);
  assert.equal(getTeacherSession(), null);
});

test("Phiên hỏng hoặc sai vai trò không được nhận là giáo viên", async () => {
  await signIn(credentials());
  const key = [...sessionStorage.values.keys()][0];
  for (const value of ["{broken", "null", JSON.stringify({ role: "student", email: DEMO_TEACHER.email }), JSON.stringify({ role: "teacher", email: "other@example.com" })]) {
    sessionStorage.setItem(key, value);
    assert.equal(getTeacherSession(), null);
  }
});

test("Lưu trữ bị chặn trả lỗi thay vì báo đăng nhập thành công", async () => {
  sessionStorage.setItem = () => { throw new Error("blocked"); };
  const result = await signIn(credentials());
  assert.equal(result.ok, false);
  assert.match(result.message, /Không lưu được phiên/);
  assert.equal(getTeacherSession(), null);
});

const registration = (overrides = {}) => ({ name: "Trần Minh Anh", email: "minhanh@example.com", password: "Matkhau123!", confirmPassword: "Matkhau123!", role: "teacher", ...overrides });

test("Tạo giáo viên, chuẩn hóa họ tên/email, đăng nhập lại và giữ tài khoản sau đăng xuất", async () => {
  const created = await registerTeacher(registration({ name: "  Trần   Minh Anh ", email: " MINHANH@EXAMPLE.COM " }));
  assert.equal(created.ok, true);
  assert.equal(created.email, "minhanh@example.com");
  assert.equal(getTeacherSession(), null);
  const login = await signIn({ username: " MINHANH@EXAMPLE.COM ", password: "Matkhau123!", remember: true });
  assert.equal(login.ok, true);
  assert.equal(new URL(login.redirect).hash, "#/overview");
  assert.deepEqual(getTeacherSession(), { role: "teacher", email: "minhanh@example.com", name: "Trần Minh Anh", isDemo: false });
  const stored = [...localStorage.values.values(), ...sessionStorage.values.values()].join("");
  assert(!stored.includes("Matkhau123!"));
  signOut();
  assert.equal(getTeacherSession(), null);
  assert.equal((await signIn({ username: created.email, password: "wrong-password" })).ok, false);
  assert.equal((await signIn({ username: created.email, password: "Matkhau123!" })).ok, true);
});

test("Cùng mật khẩu được băm với salt khác nhau cho từng tài khoản", async () => {
  await registerTeacher(registration());
  await registerTeacher(registration({ email: "teacher2@example.com" }));
  const accounts = JSON.parse([...localStorage.values.values()][0]);
  assert.equal(accounts.length, 2);
  assert.notEqual(accounts[0].salt, accounts[1].salt);
  assert.notEqual(accounts[0].passwordHash, accounts[1].passwordHash);
  assert.equal(accounts[0].password, undefined);
  assert.equal(accounts[1].password, undefined);
});

test("Chặn email trùng không phân biệt hoa/thường và email tài khoản mẫu", async () => {
  assert.equal((await registerTeacher(registration())).ok, true);
  const before = [...localStorage.values.values()];
  assert.equal((await registerTeacher(registration({ email: " MINHANH@EXAMPLE.COM " }))).field, "email");
  assert.equal((await registerTeacher(registration({ email: DEMO_TEACHER.email }))).field, "email");
  assert.deepEqual([...localStorage.values.values()], before);
});

test("Đăng ký chặn trường thiếu, email sai, mật khẩu yếu và xác nhận không khớp", async () => {
  for (const fields of [{ name: " " }, { name: "A" }, { name: "A".repeat(81) }, { email: "sai-email" }, { password: "short", confirmPassword: "short" },
    { password: "        ", confirmPassword: "        " }, { password: "A".repeat(129), confirmPassword: "A".repeat(129) }, { confirmPassword: "khong-khop" }]) {
    assert.equal((await registerTeacher(registration(fields))).ok, false);
    assert.equal(localStorage.values.size, 0);
  }
});

test("Không tạo tài khoản học sinh hoặc vai trò khác khi chưa có giao diện", async () => {
  for (const role of ["student", "parent", "admin"]) {
    assert.equal((await registerTeacher(registration({ role }))).ok, false);
  }
  assert.equal(localStorage.values.size, 0);
});

test("Lưu tài khoản thất bại không báo thành công và không đăng nhập được tài khoản dở dang", async () => {
  localStorage.setItem = () => { throw new Error("quota"); };
  assert.equal((await registerTeacher(registration())).ok, false);
  assert.equal((await signIn({ username: "minhanh@example.com", password: "Matkhau123!" })).ok, false);
  assert.equal(getTeacherSession(), null);
});

test("Kho tài khoản hỏng không bị ghi đè khi đăng ký", async () => {
  await registerTeacher(registration());
  const key = [...localStorage.values.keys()][0];
  localStorage.setItem(key, "{broken");
  assert.equal((await registerTeacher(registration({ email: "teacher2@example.com" }))).ok, false);
  assert.equal(localStorage.getItem(key), "{broken");
});

test("Hai đăng ký email giống nhau chạy cùng lúc chỉ tạo một tài khoản", async () => {
  const results = await Promise.all([registerTeacher(registration()), registerTeacher(registration())]);
  assert.equal(results.filter((result) => result.ok).length, 1);
  const accounts = JSON.parse([...localStorage.values.values()][0]);
  assert.equal(accounts.length, 1);
});

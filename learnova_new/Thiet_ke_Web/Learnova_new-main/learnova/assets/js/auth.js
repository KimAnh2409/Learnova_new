/* Luồng đăng nhập minh họa cho bản frontend tĩnh, không phải xác thực máy chủ.
   Không lưu mật khẩu trong phiên hoặc đưa thông tin đăng nhập lên URL. */
export const DEMO_TEACHER = Object.freeze({
  email: "thulan@learnova.vn",
  username: "giaovien",
  password: "Learnova123!",
});

const SESSION_KEY = "learnova.auth.v1";
const ACCOUNTS_KEY = "learnova.accounts.v1";
const PASSWORD_ITERATIONS = 120000;
export const TEACHER_HOME = new URL("../../index.html#/overview", import.meta.url).href;
export const LOGIN_PAGE = new URL("../../login/login.html", import.meta.url).href;

function readAccounts() {
  const raw = localStorage.getItem(ACCOUNTS_KEY);
  if (raw === null) return [];
  const accounts = JSON.parse(raw);
  if (!Array.isArray(accounts) || accounts.some((account) => !account || account.role !== "teacher"
    || typeof account.name !== "string" || typeof account.email !== "string"
    || !/^[a-f0-9]{32}$/.test(account.salt) || !/^[a-f0-9]{64}$/.test(account.passwordHash)
    || account.iterations !== PASSWORD_ITERATIONS)) throw new Error("Invalid account storage");
  return accounts;
}

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bytes = Uint8Array.from(salt.match(/../g), (pair) => parseInt(pair, 16));
  const hash = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: bytes, iterations: PASSWORD_ITERATIONS, hash: "SHA-256" }, key, 256);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function registerTeacher({ name, email, password, confirmPassword, role = "teacher" }) {
  const fail = (message, field) => ({ ok: false, message, field });
  if (role !== "teacher") return fail("Không gian học sinh đang được hoàn thiện. Bạn vui lòng quay lại sau nhé.", "role");
  const fullName = String(name ?? "").trim().replace(/\s+/g, " ");
  const address = String(email ?? "").trim().toLowerCase();
  if (fullName.length < 2 || fullName.length > 80) return fail("Họ và tên cần từ 2 đến 80 ký tự.", "fullName");
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return fail("Vui lòng nhập email hợp lệ.", "email");
  if (typeof password !== "string" || password.length < 8 || password.length > 128 || !password.trim()) return fail("Mật khẩu cần từ 8 đến 128 ký tự.", "password");
  if (password !== confirmPassword) return fail("Mật khẩu xác nhận chưa khớp.", "confirmPassword");

  const duplicate = (accounts) => address === DEMO_TEACHER.email || accounts.some((account) => account.email === address);
  try {
    if (duplicate(readAccounts())) return fail("Email này đã được đăng ký. Bạn hãy đăng nhập hoặc dùng email khác.", "email");
  } catch {
    return fail("Không đọc được tài khoản đã lưu. Hãy cho phép trình duyệt lưu dữ liệu của trang rồi thử lại.");
  }
  if (!globalThis.crypto?.subtle) return fail("Hãy mở trang bằng Live Server tại localhost hoặc HTTPS để tạo tài khoản.");

  try {
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const passwordHash = await hashPassword(password, salt);
    // Đọc lại sau tác vụ băm để không ghi đè đăng ký vừa hoàn tất trong cùng trình duyệt.
    const accounts = readAccounts();
    if (duplicate(accounts)) return fail("Email này đã được đăng ký. Bạn hãy đăng nhập hoặc dùng email khác.", "email");
    accounts.push({ role: "teacher", name: fullName, email: address, salt, passwordHash, iterations: PASSWORD_ITERATIONS });
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    return { ok: true, email: address };
  } catch {
    return fail("Không lưu được tài khoản. Hãy cho phép trình duyệt lưu dữ liệu của trang rồi thử lại.");
  }
}

export function getTeacherSession() {
  for (const name of ["sessionStorage", "localStorage"]) {
    try {
      const session = JSON.parse(globalThis[name].getItem(SESSION_KEY) || "null");
      if (session?.role !== "teacher") continue;
      if (session.email === DEMO_TEACHER.email) return { ...session, isDemo: true };
      const account = readAccounts().find((account) => account.email === session.email);
      if (account) return { role: "teacher", email: account.email, name: account.name, isDemo: false };
    } catch { /* Trình duyệt chặn lưu trữ hoặc dữ liệu phiên bị hỏng. */ }
  }
  return null;
}

export async function signIn({ username, password, role = "teacher", remember = false }) {
  if (role !== "teacher") {
    return { ok: false, message: "Không gian học sinh đang được hoàn thiện. Bạn vui lòng quay lại sau nhé." };
  }
  const account = String(username ?? "").trim().toLowerCase();
  let authenticated = false;
  let email = DEMO_TEACHER.email;
  if ([DEMO_TEACHER.email, DEMO_TEACHER.username].includes(account)) {
    authenticated = password === DEMO_TEACHER.password;
  } else {
    try {
      const registered = readAccounts().find((item) => item.email === account);
      if (registered && typeof password === "string" && password.length <= 128) {
        authenticated = await hashPassword(password, registered.salt) === registered.passwordHash;
        email = registered.email;
      }
    } catch {
      return { ok: false, message: "Không đọc được tài khoản đã lưu. Hãy dùng cùng trình duyệt đã đăng ký và thử lại." };
    }
  }
  if (!authenticated) {
    return { ok: false, message: "Email, tên đăng nhập hoặc mật khẩu chưa đúng. Vui lòng thử lại." };
  }
  const session = { role: "teacher", email };
  try {
    const target = remember ? localStorage : sessionStorage;
    const other = remember ? sessionStorage : localStorage;
    other.removeItem(SESSION_KEY);
    target.setItem(SESSION_KEY, JSON.stringify(session));
    return { ok: true, redirect: TEACHER_HOME };
  } catch {
    return { ok: false, message: "Không lưu được phiên đăng nhập. Hãy cho phép trình duyệt lưu dữ liệu của trang rồi thử lại." };
  }
}

export function signOut() {
  for (const name of ["sessionStorage", "localStorage"]) {
    try { globalThis[name].removeItem(SESSION_KEY); } catch { /* Có thể lưu trữ bị chặn. */ }
  }
}

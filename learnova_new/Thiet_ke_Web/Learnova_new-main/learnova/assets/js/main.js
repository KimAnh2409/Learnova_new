import { getTeacherSession, LOGIN_PAGE } from "./auth.js";
import "./learning.js";
import "./prefs.js"; // áp dụng cỡ chữ đã lưu ngay khi tải trang

const ROOT = new URL("../../", import.meta.url);
const url = (path) => new URL(path, ROOT).href;
/* Danh sách trang: key = tên thư mục trong /teacher */
export const ROUTES = {
  overview: { title: "Tổng quan", crumbs: ["Trang chủ"] },
  classes: { title: "Danh sách lớp", crumbs: ["Trang chủ", "Lớp học"] },
  students: { title: "Danh sách học sinh", crumbs: ["Trang chủ", "Lớp học"] },
  "question-bank": { title: "Ngân hàng câu hỏi", crumbs: ["Trang chủ"] },
  assignments: {
    title: "Danh sách bài",
    crumbs: ["Trang chủ", "Bài tập & kiểm tra"],
  },
  analytics: { title: "Phân tích học tập", crumbs: ["Trang chủ", "Kết quả"] },
  profile: { title: "Thông tin cá nhân", crumbs: ["Trang chủ", "Tài khoản"] },
  billing: { title: "Thanh toán", crumbs: ["Trang chủ", "Tài khoản"] },
  settings: { title: "Cài đặt", crumbs: ["Trang chủ", "Tài khoản"] },
  support: { title: "Trung tâm trợ giúp", crumbs: ["Trang chủ", "Hỗ trợ"] },
  policy: { title: "Chính sách bảo mật", crumbs: ["Trang chủ", "Pháp lý"] },
  terms: { title: "Điều khoản sử dụng", crumbs: ["Trang chủ", "Pháp lý"] },
};
const DEFAULT_ROUTE = "overview";

/* Tiện ích toàn cục */
window.Learnova = {
  toast(message) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    document.getElementById("toast-stack").append(el);
    setTimeout(() => el.remove(), 2800);
  },
};

function addCss(id, href) {
  let link = document.getElementById(id);
  if (!link) {
    link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    document.head.append(link);
  }
  link.href = href;
}

async function mountPartial(name, mountId) {
  const base = `partials/${name}/${name}`;
  const mount = document.getElementById(mountId);
  mount.innerHTML = await fetch(url(`${base}.html`)).then((r) => r.text());
  addCss(`css-${name}`, url(`${base}.css`));
  const mod = await import(url(`${base}.js`));
  mod.init?.(mount);
}

let cleanup = null;
async function renderRoute() {
  const key = location.hash.replace(/^#\//, "") || DEFAULT_ROUTE;
  const dir = ROUTES[key] ? key : DEFAULT_ROUTE;
  const route = ROUTES[dir];
  const mount = document.getElementById("page-mount");

  cleanup?.();
  cleanup = null;
  const base = `teacher/${dir}/${dir}`;
  mount.innerHTML = await fetch(url(`${base}.html`)).then((r) => r.text());
  document.getElementById("page-css").href = url(`${base}.css`);
  document.title = `${route.title} – Learnova`;
  document.dispatchEvent(
    new CustomEvent("learnova:page", { detail: { key: dir, ...route } }),
  );
  window.scrollTo(0, 0);
  const mod = await import(url(`${base}.js`));
  cleanup = mod.init?.(mount) ?? null;
}

const teacherSession = getTeacherSession();
if (!teacherSession) {
  window.location.replace(LOGIN_PAGE);
} else {
  if (!teacherSession.isDemo) {
    const { ACCOUNT } = await import("./data.js");
    Object.assign(ACCOUNT, {
      name: teacherSession.name,
      email: teacherSession.email,
      initials: teacherSession.name
        .split(/\s+/)
        .slice(-2)
        .map((part) => part[0])
        .join("")
        .toUpperCase(),
      phone: "",
      school: "",
      plan: "free",
      planRenewal: "",
    });
  }
  await Promise.all([
    mountPartial("sidebar", "sidebar-mount"),
    mountPartial("topbar", "topbar-mount"),
    mountPartial("footer", "footer-mount"),
  ]);
  window.addEventListener("hashchange", renderRoute);
  window.addEventListener("pageshow", () => {
    if (!getTeacherSession()) window.location.replace(LOGIN_PAGE);
  });
  renderRoute();
}

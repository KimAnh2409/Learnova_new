/* Topbar: tiêu đề/breadcrumb theo trang, menu chuông & menu giáo viên (dữ liệu từ data.js) */
import {
  GARDEN,
  HEALTHY_THRESHOLD,
  ACCOUNT,
  PLANS,
  notifications,
} from "../../assets/js/data.js";

const NOTIF_STORAGE_KEY = "learnova_read_notifications_v1";

/* Hàm hỗ trợ: Tạo ID ổn định từ nội dung nếu data.js chưa gắn id */
function getNotifId(item, index) {
  if (item.id !== undefined && item.id !== null) return String(item.id);
  const raw = (item.html || item.title || `notif-${index}`)
    .replace(/<[^>]+>/g, "")
    .trim();
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  return `notif_${Math.abs(hash)}`;
}

/* Hàm hỗ trợ: Lấy route điều hướng (ưu tiên item.route -> href trong html -> đoán theo ngữ cảnh) */
function getNotifRoute(item) {
  if (item.route) return item.route;
  if (item.href) return item.href;

  // Tìm thẻ <a href="#/..."> bên trong chuỗi html của data.js nếu có
  const hrefMatch = (item.html || "").match(/href=["']([^"']+)["']/i);
  if (hrefMatch && hrefMatch[1]) return hrefMatch[1];

  // Fallback tự động điều hướng theo từ khóa trong thông báo giáo dục
  const text = (item.html || item.title || "").toLowerCase();
  if (text.includes("bài") || text.includes("chấm") || text.includes("nộp"))
    return "#/assignments";
  if (text.includes("lớp") || text.includes("cây")) return "#/classes";
  if (text.includes("học sinh") || text.includes("phụ huynh"))
    return "#/students";
  if (text.includes("thanh toán") || text.includes("gói")) return "#/billing";
  return "#/overview";
}

/* Hàm hỗ trợ: Tính thời gian tương đối động từ timestamp (fallback về n.when nếu data.js chưa có timestamp) */
function formatNotifTime(item) {
  const rawTime = item.createdAt || item.timestamp || item.time;
  if (!rawTime) return item.when || "";

  const ts = new Date(rawTime).getTime();
  if (Number.isNaN(ts)) return item.when || "";

  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Vừa xong";

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;

  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} ngày trước`;

  return new Date(ts).toLocaleDateString("vi-VN");
}

/* Quản lý danh sách ID đã đọc trong localStorage */
function getReadIds() {
  try {
    const saved = JSON.parse(localStorage.getItem(NOTIF_STORAGE_KEY) || "[]");
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

function saveReadIds(idSet) {
  try {
    localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify([...idSet]));
  } catch (err) {
    console.warn("Không thể lưu trạng thái thông báo vào localStorage:", err);
  }
}
import {
  classSubmitRate,
  HEALTHY_THRESHOLD,
  ACCOUNT,
  PLANS,
  notifications,
} from "../../assets/js/data.js";
import { activeClasses } from "../../assets/js/learning.js";
import { signOut, LOGIN_PAGE } from "../../assets/js/auth.js";

export function init(root) {
  const $ = (id) => root.querySelector(id);
  const heading = $("#tb-heading"),
    crumbs = $("#tb-crumbs"),
    health = $("#tb-health");
  const heading = $("#tb-heading"),
    crumbs = $("#tb-crumbs"),
    health = $("#tb-health");
  function refreshHealth() {
    const classes = activeClasses(),
      healthy = classes.filter(
        (c) => Math.round(classSubmitRate(c.id) * 100) >= HEALTHY_THRESHOLD,
      ).length;
    $("#tb-health-text").textContent = `${healthy}/${classes.length} cây khỏe`;
  }
  document.addEventListener("learnova:data", refreshHealth);

  /* 1. Thông tin tài khoản (GIỮ NGUYÊN) */
  const planName =
    PLANS.find((p) => p.id === ACCOUNT.plan)?.name ?? ACCOUNT.plan;
  const acc = {
    initials: ACCOUNT.initials,
    name: ACCOUNT.name,
    role: ACCOUNT.role,
    email: ACCOUNT.email,
    plan: `Gói ${planName}`,
  };
  root.querySelectorAll("[data-acc]").forEach((el) => {
    el.textContent = acc[el.dataset.acc];
  });

  /* 2. Thông báo (NÂNG CẤP: click chuyển trang, lưu localStorage, thời gian động, trạng thái rỗng) */
  const notifListEl = $("#tb-notif-list");
  const badge = $("#tb-bell-count");
  const readAllBtn = $("#tb-readall");

  // Đổi nhãn nút thành "Đánh dấu tất cả đã đọc" cho chuẩn yêu cầu
  if (readAllBtn) readAllBtn.textContent = "Đánh dấu tất cả đã đọc";

  const setCount = (n) => {
    badge.textContent = n > 99 ? "99+" : n;
    badge.dataset.zero = String(n === 0);
    badge.hidden = n === 0; // Hỗ trợ cả CSS dùng [data-zero="true"] lẫn [hidden]
    if (readAllBtn) readAllBtn.disabled = n === 0;
  };

  // Chuẩn hóa dữ liệu từ data.js kết hợp trạng thái đã lưu trong localStorage
  const readIds = getReadIds();
  const rawItems = notifications() || [];
  const items = rawItems.map((n, idx) => {
    const id = getNotifId(n, idx);
    return {
      ...n,
      _id: id,
      _route: getNotifRoute(n),
      _read: Boolean(n.read) || readIds.has(id),
    };
  });

  function renderNotifications() {
    // Trạng thái rỗng khi không có thông báo nào
    if (items.length === 0) {
      notifListEl.innerHTML = `
        <li class="tb-notif-empty">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>
            <path d="m2 2 20 20"/>
          </svg>
          <span>Chưa có thông báo mới.</span>
        </li>`;
      setCount(0);
      return;
    }

    notifListEl.innerHTML = items
      .map((n) => {
        // Loại bỏ thẻ <a> lồng nhau nếu n.html có sẵn thẻ <a> để tránh xung đột click
        const cleanHtml = (n.html || n.title || "").replace(
          /<\/?a[^>]*>/gi,
          "",
        );
        return `
          <li class="${n._read ? "is-read" : "is-unread"}" data-notif-id="${n._id}" data-route="${n._route}" role="button" tabindex="0">
            <div class="tb-notif-content">${cleanHtml}</div>
            <small>${formatNotifTime(n)}</small>
          </li>`;
      })
      .join("");

    const unreadCount = items.filter((n) => !n._read).length;
    setCount(unreadCount);
  }

  // Sự kiện bấm vào từng thông báo -> Đánh dấu đã đọc + Lưu localStorage + Chuyển đúng trang
  notifListEl.addEventListener("click", (e) => {
    const li = e.target.closest("li[data-notif-id]");
    if (!li) return;

    const id = li.dataset.notifId;
    const route = li.dataset.route;
    const target = items.find((n) => n._id === id);

    if (target && !target._read) {
      target._read = true;
      readIds.add(id);
      saveReadIds(readIds);
      renderNotifications();
    }

    closeAll();
    if (route) {
      window.location.hash = route.startsWith("#") ? route : `#${route}`;
    }
  });

  // Hỗ trợ nhấn Enter trên bàn phím khi focus vào thông báo
  notifListEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      const li = e.target.closest("li[data-notif-id]");
      if (li) {
        e.preventDefault();
        li.click();
      }
    }
  });

  // Sự kiện "Đánh dấu tất cả đã đọc" -> Lưu toàn bộ ID vào localStorage
  if (readAllBtn) {
    readAllBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      items.forEach((n) => {
        n._read = true;
        readIds.add(n._id);
      });
      saveReadIds(readIds);
      renderNotifications();
    });
  }

  // Vẽ thông báo lần đầu
  renderNotifications();

  /* 3. Cập nhật tiêu đề, breadcrumb & vườn lớp học khi chuyển trang (GIỮ NGUYÊN) */
  document.addEventListener("learnova:page", ({ detail }) => {
    heading.textContent = detail.title;
    crumbs.innerHTML = [
      ...detail.crumbs,
      ...(detail.crumbs.length > 1 ? [detail.title] : []),
    ]
      .map((c) => `<span>${c}</span>`)
      .join("");
    const healthy = GARDEN.filter((c) => c.pct >= HEALTHY_THRESHOLD).length;
    $("#tb-health-text").textContent = `${healthy}/${GARDEN.length} cây khỏe`;
    crumbs.innerHTML = [
      ...detail.crumbs,
      ...(detail.crumbs.length > 1 ? [detail.title] : []),
    ]
      .map((c) => `<span>${c}</span>`)
      .join("");
    refreshHealth();
    health.hidden = false;
    closeAll();
  });

  /* 4. Dropdown chuông & user (GIỮ NGUYÊN + cập nhật lại mốc thời gian mỗi khi mở chuông) */
  const dropdowns = [
    { btn: $("#tb-bell"), menu: $("#tb-notif") },
    { btn: $("#tb-user"), menu: $("#tb-usermenu") },
  ];
  function closeAll(except) {
    dropdowns.forEach((d) => {
      if (d !== except) {
        d.menu.hidden = true;
        d.btn.setAttribute("aria-expanded", "false");
      }
    });
  }
  dropdowns.forEach((d) =>
    d.btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = d.menu.hidden;
      closeAll(d);
      d.menu.hidden = !open;
      d.btn.setAttribute("aria-expanded", String(open));
      // Cập nhật lại thời gian ("X phút trước") mỗi lần giáo viên bấm mở chuông
      if (open && d.btn.id === "tb-bell") renderNotifications();
    }),
  );
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".tb-dd")) closeAll();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAll();
  });
  $("#tb-usermenu").addEventListener("click", (e) => {
    if (e.target.closest("a")) closeAll();
  });

  /* 5. Đăng xuất & Mobile sidebar toggle (GIỮ NGUYÊN) */
  $("#tb-logout").addEventListener("click", () => {
    closeAll();
    window.Learnova.toast("Đã đăng xuất (bản minh họa)");
  });
  dropdowns.forEach((d) =>
    d.btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = d.menu.hidden;
      closeAll(d);
      d.menu.hidden = !open;
      d.btn.setAttribute("aria-expanded", String(open));
    }),
  );
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".tb-dd")) closeAll();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAll();
  });
  $("#tb-usermenu").addEventListener("click", (e) => {
    if (e.target.closest("a")) closeAll();
  });

  $("#tb-readall").addEventListener("click", () => {
    root
      .querySelectorAll("#tb-notif-list li")
      .forEach((li) => li.classList.remove("is-unread"));
    setCount(0);
  });
  $("#tb-logout").addEventListener("click", () => {
    closeAll();
    signOut();
    window.location.replace(LOGIN_PAGE);
  });

  $("#tb-burger").addEventListener("click", (e) => {
    e.stopPropagation();
    document.body.classList.toggle("sidebar-open");
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".sidebar") && !e.target.closest("#tb-burger"))
      document.body.classList.remove("sidebar-open");
  });
}

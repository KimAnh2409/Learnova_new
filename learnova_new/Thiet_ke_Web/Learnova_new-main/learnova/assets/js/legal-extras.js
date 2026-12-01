/* =========================================================
   Trang pháp lý (Điều khoản / Chính sách) – phần bổ sung
   1) Mục lục dạng nút thả xuống khi màn hình ≤ 960px (mục lục cạnh bên cũ bị ẩn)
   2) Hộp xác nhận đồng ý ở cuối trang (lưu localStorage, có thể rút lại)
   Dùng sau initLegalPage(root), không phụ thuộc vào cách legal.js dựng mục lục.
   ========================================================= */

export const LEGAL_VERSION = "1.1";
const CONSENT_KEY = "learnova.consent";

const toast = (msg) => window.Learnova?.toast?.(msg);
const reduceMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function readConsent() {
  try {
    return JSON.parse(localStorage.getItem(CONSENT_KEY));
  } catch {
    return null;
  }
}

export function initLegalExtras(root, docKey = "legal") {
  const layout = root.querySelector(".legal-layout");
  const body = root.querySelector("#legal-body");
  if (!layout || !body) return () => {};
  const cleanups = [buildMobileToc(layout, body, docKey), buildConsent(body)];
  return () => cleanups.forEach((fn) => fn && fn());
}

/* ---------------- 1. Mục lục thả xuống ---------------- */
function buildMobileToc(layout, body, docKey) {
  const sections = [...body.querySelectorAll(":scope > section")];
  if (!sections.length) return null;

  sections.forEach((s, i) => {
    if (!s.id) s.id = `${docKey}-muc-${i + 1}`;
  });
  const titles = sections.map(
    (s) =>
      s.querySelector("h2")?.textContent.trim() ||
      `Mục ${sections.indexOf(s) + 1}`,
  );

  const menuId = `${docKey}-toc-menu`;
  const wrap = document.createElement("div");
  wrap.className = "legal-toc-m";
  wrap.innerHTML = `
    <button type="button" class="legal-toc-m-btn" aria-expanded="false" aria-controls="${menuId}">
      <span class="legal-toc-m-text">
        <span class="legal-toc-m-cap">Mục lục</span>
        <span class="legal-toc-m-cur"></span>
      </span>
    </button>
    <div class="legal-toc-m-menu" id="${menuId}" role="group" aria-label="Mục lục" hidden></div>`;
  const btn = wrap.querySelector("button");
  const cur = wrap.querySelector(".legal-toc-m-cur");
  const menu = wrap.querySelector(".legal-toc-m-menu");

  const items = titles.map((t, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t;
    b.addEventListener("click", () => {
      setActive(i);
      close();
      sections[i].scrollIntoView({
        behavior: reduceMotion() ? "auto" : "smooth",
        block: "start",
      });
      btn.focus({ preventScroll: true });
    });
    menu.append(b);
    return b;
  });

  let active = 0;
  function setActive(i) {
    active = i;
    cur.textContent = titles[i];
    items.forEach((b, k) => {
      b.classList.toggle("is-active", k === i);
      k === i
        ? b.setAttribute("aria-current", "true")
        : b.removeAttribute("aria-current");
    });
  }
  function open() {
    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    items[active].scrollIntoView({ block: "nearest" });
  }
  function close() {
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  }
  btn.addEventListener("click", () => (menu.hidden ? open() : close()));

  const onPointerDown = (e) => {
    if (!menu.hidden && !wrap.contains(e.target)) close();
  };
  const onKey = (e) => {
    if (e.key === "Escape" && !menu.hidden) {
      close();
      btn.focus();
    }
  };
  document.addEventListener("pointerdown", onPointerDown);
  document.addEventListener("keydown", onKey);

  // Theo dõi mục đang đọc để cập nhật nhãn của nút
  const visible = new Set();
  let io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) =>
          en.isIntersecting
            ? visible.add(en.target)
            : visible.delete(en.target),
        );
        const first = sections.find((s) => visible.has(s));
        if (first) setActive(sections.indexOf(first));
      },
      { rootMargin: "-150px 0px -60% 0px" },
    );
    sections.forEach((s) => io.observe(s));
  }

  setActive(0);
  layout.prepend(wrap);

  return () => {
    io?.disconnect();
    document.removeEventListener("pointerdown", onPointerDown);
    document.removeEventListener("keydown", onKey);
    wrap.remove();
  };
}

/* ---------------- 2. Hộp đồng ý điều khoản ---------------- */
function buildConsent(body) {
  const box = document.createElement("div");
  box.className = "legal-consent";
  box.innerHTML = `
    <h2>Xác nhận đồng ý</h2>
    <p class="legal-consent-status" role="status"></p>
    <label class="check">
      <input type="checkbox" class="legal-consent-check" />
      <span>Tôi đã đọc, hiểu và đồng ý với <a href="#/terms">Điều khoản sử dụng</a> và
      <a href="#/policy">Chính sách bảo vệ dữ liệu cá nhân và an toàn thông tin</a> của Learnova (phiên bản ${LEGAL_VERSION}).</span>
    </label>
    <div class="legal-consent-actions">
      <button type="button" class="btn btn-primary" data-act="accept" disabled>Xác nhận đồng ý</button>
      <button type="button" class="btn" data-act="withdraw" hidden>Rút lại đồng ý</button>
    </div>`;
  body.append(box);

  const status = box.querySelector(".legal-consent-status");
  const check = box.querySelector(".legal-consent-check");
  const accept = box.querySelector('[data-act="accept"]');
  const withdraw = box.querySelector('[data-act="withdraw"]');

  function render() {
    const c = readConsent();
    const valid = !!c && c.version === LEGAL_VERSION;
    check.checked = valid;
    check.disabled = valid;
    accept.hidden = valid;
    accept.disabled = !check.checked;
    withdraw.hidden = !valid;
    if (valid) {
      status.textContent = `Bạn đã đồng ý lúc ${new Date(c.at).toLocaleString("vi-VN")} (phiên bản ${c.version}).`;
    } else if (c) {
      status.textContent = `Điều khoản và Chính sách đã cập nhật lên phiên bản ${LEGAL_VERSION}. Vui lòng xác nhận lại.`;
    } else {
      status.textContent = "Bạn chưa xác nhận đồng ý.";
    }
  }

  check.addEventListener("change", () => {
    accept.disabled = !check.checked;
  });

  accept.addEventListener("click", () => {
    if (!check.checked) return;
    const record = {
      version: LEGAL_VERSION,
      at: new Date().toISOString(),
      docs: ["terms", "policy"],
    };
    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
    } catch {
      toast("Không thể lưu xác nhận (trình duyệt chặn bộ nhớ cục bộ)");
      return;
    }
    document.dispatchEvent(
      new CustomEvent("learnova:consent-changed", { detail: record }),
    );
    toast("Đã ghi nhận sự đồng ý của bạn");
    render();
  });

  withdraw.addEventListener("click", () => {
    try {
      localStorage.removeItem(CONSENT_KEY);
    } catch {
      /* bỏ qua */
    }
    document.dispatchEvent(
      new CustomEvent("learnova:consent-changed", { detail: null }),
    );
    toast("Đã rút lại sự đồng ý");
    render();
  });

  render();
  return () => box.remove();
}

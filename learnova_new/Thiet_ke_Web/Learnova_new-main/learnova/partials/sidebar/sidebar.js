/* Sidebar: tô sáng mục đang mở, đóng menu khi chọn trang (mobile) */
export function init(root) {
  const links = root.querySelectorAll(".sb-link");
  document.addEventListener("learnova:page", (e) => {
    links.forEach((a) => {
      const active = a.dataset.route === e.detail.key;
      a.classList.toggle("is-active", active);
      active ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    });
    document.body.classList.remove("sidebar-open");
  });
}

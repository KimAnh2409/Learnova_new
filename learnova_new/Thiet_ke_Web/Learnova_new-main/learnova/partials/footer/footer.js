/* Footer: tô đậm link của trang đang mở (Về Learnova, Chính sách, Điều khoản, Hỗ trợ) */
export function init(root) {
  const links = root.querySelectorAll("a[data-route]");
  document.addEventListener("learnova:page", (e) => {
    links.forEach((a) =>
      a.dataset.route === e.detail.key
        ? a.setAttribute("aria-current", "page")
        : a.removeAttribute("aria-current"),
    );
  });
}

/* Dùng chung cho trang Chính sách bảo mật và Điều khoản sử dụng:
   tạo mục lục từ các thẻ <h2>, bấm để cuộn tới mục, tô sáng mục đang đọc. */
export function initLegalPage(root) {
  const toc = root.querySelector("#legal-toc");
  const sections = [...root.querySelectorAll("#legal-body > section")];
  toc.innerHTML = sections.map((s, i) => {
    s.id = `legal-s${i + 1}`;
    return `<button type="button" data-target="${s.id}">${s.querySelector("h2").textContent}</button>`;
  }).join("");

  toc.addEventListener("click", (e) => {
    const b = e.target.closest("[data-target]");
    if (b) root.querySelector(`#${b.dataset.target}`).scrollIntoView({ behavior: "smooth", block: "start" });
  });

  const buttons = new Map([...toc.children].map((b) => [b.dataset.target, b]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) {
      buttons.forEach((b) => b.classList.remove("is-active"));
      buttons.get(en.target.id)?.classList.add("is-active");
    } });
  }, { rootMargin: "-20% 0px -70% 0px" });
  sections.forEach((s) => io.observe(s));
  return () => io.disconnect();   // router gọi khi rời trang
}

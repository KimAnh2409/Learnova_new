const SUPPORT_EMAIL = "support@learnova.vn";

export function init(root) {
  const form = root.querySelector("#sp-form");
  const err = root.querySelector("#sp-error");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const topic = root.querySelector("#sp-topic").value;
    const msg = root.querySelector("#sp-msg").value.trim();
    if (msg.length < 10) {
      err.textContent = "Vui lòng mô tả vấn đề (ít nhất 10 ký tự).";
      err.hidden = false;
      root.querySelector("#sp-msg").focus();
      return;
    }
    err.hidden = true;
    const href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`[Hỗ trợ Learnova] ${topic}`)}&body=${encodeURIComponent(msg)}`;
    const a = document.createElement("a"); // dùng thẻ a để không đổi hash của router
    a.href = href;
    a.click();
    window.Learnova?.toast?.("Đã mở ứng dụng email để gửi yêu cầu");
  });
}

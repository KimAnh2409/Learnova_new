import { DEMO_TEACHER, signIn } from "../assets/js/auth.js";

const form = document.getElementById("login-form");
const fields = document.getElementById("credentials");
const submit = document.getElementById("login-submit");
const status = document.getElementById("login-status");
const username = form.elements.namedItem("username");
const password = form.elements.namedItem("password");
let submitting = false;
const role = () => form.elements.namedItem("role").value;

function showStatus(message = "", error = false) {
  status.textContent = message;
  status.classList.toggle("is-error", error);
  status.hidden = !message;
}

function updateRole() {
  const student = role() === "student";
  fields.disabled = student;
  submit.disabled = student || submitting;
  username.removeAttribute("aria-invalid");
  password.removeAttribute("aria-invalid");
  showStatus(student ? "Không gian học sinh đang được hoàn thiện. Bạn vui lòng quay lại sau nhé." : "");
}

form.querySelectorAll('[name="role"]').forEach((input) => input.addEventListener("change", updateRole));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submit.disabled || submitting) return;
  submitting = true;
  submit.disabled = true;
  form.setAttribute("aria-busy", "true");
  const result = await signIn({ username: username.value, password: password.value, role: role(), remember: form.elements.namedItem("remember").checked });
  submitting = false;
  form.removeAttribute("aria-busy");
  submit.disabled = role() === "student";
  if (!result.ok) {
    showStatus(result.message, role() === "teacher");
    if (role() === "teacher") {
      username.setAttribute("aria-invalid", "true");
      password.setAttribute("aria-invalid", "true");
      password.focus();
    }
    return;
  }
  window.location.assign(result.redirect);
});

fields.addEventListener("input", () => {
  showStatus();
  username.removeAttribute("aria-invalid");
  password.removeAttribute("aria-invalid");
});

document.getElementById("show-password").addEventListener("click", (event) => {
  const showing = password.type === "password";
  password.type = showing ? "text" : "password";
  event.currentTarget.textContent = showing ? "Ẩn" : "Hiện";
  event.currentTarget.setAttribute("aria-pressed", String(showing));
});

document.getElementById("demo-email").textContent = DEMO_TEACHER.email;
document.getElementById("demo-password").textContent = DEMO_TEACHER.password;
document.getElementById("fill-demo").addEventListener("click", () => {
  form.querySelector('[name="role"][value="teacher"]').checked = true;
  updateRole();
  username.value = DEMO_TEACHER.email;
  password.value = DEMO_TEACHER.password;
  submit.focus();
});

document.getElementById("forgot-password").addEventListener("click", () => showStatus("Nếu cần hỗ trợ tài khoản, bạn liên hệ support@learnova.vn nhé."));

// Có thể mở thẳng lựa chọn học sinh từ lời kêu gọi trên landing page.
if (new URLSearchParams(window.location.search).get("role") === "student") {
  form.querySelector('[name="role"][value="student"]').checked = true;
}
updateRole();
try {
  const registeredEmail = sessionStorage.getItem("learnova.registration-email");
  if (registeredEmail && role() === "teacher") {
    username.value = registeredEmail;
    sessionStorage.removeItem("learnova.registration-email");
    showStatus("Đăng ký thành công! Nhập mật khẩu để đăng nhập vào tài khoản của bạn.");
    password.focus();
  }
} catch { /* Không bắt buộc lưu email điền sẵn. */ }

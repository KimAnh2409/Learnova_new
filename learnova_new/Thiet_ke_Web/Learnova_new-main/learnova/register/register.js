import { registerTeacher } from "../assets/js/auth.js";

const form = document.getElementById("register-form");
const fields = document.getElementById("register-credentials");
const submit = document.getElementById("register-submit");
const label = document.getElementById("register-button-label");
const status = document.getElementById("register-status");
const roleInputs = form.querySelectorAll('[name="role"]');
let submitting = false;
const role = () => form.elements.namedItem("role").value;

function showStatus(message = "", error = false) {
  status.textContent = message;
  status.classList.toggle("is-error", error);
  status.hidden = !message;
}

function clearErrors() {
  fields.querySelectorAll("input").forEach((input) => {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-errormessage");
  });
}

function updateRole() {
  const student = role() === "student";
  fields.disabled = student || submitting;
  submit.disabled = student || submitting;
  clearErrors();
  showStatus(student ? "Không gian học sinh đang được hoàn thiện. Bạn vui lòng quay lại sau nhé." : "");
  document.getElementById("back-to-login").href = student ? "../login/login.html?role=student" : "../login/login.html";
}

roleInputs.forEach((input) => input.addEventListener("change", updateRole));
fields.addEventListener("input", () => { clearErrors(); showStatus(); });

form.querySelectorAll("[data-password-toggle]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.passwordToggle);
    const showing = input.type === "password";
    input.type = showing ? "text" : "password";
    button.textContent = showing ? "Ẩn" : "Hiện";
    button.setAttribute("aria-pressed", String(showing));
  });
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitting || role() !== "teacher") return;
  const values = {
    name: form.elements.namedItem("fullName").value,
    email: form.elements.namedItem("email").value,
    password: form.elements.namedItem("password").value,
    confirmPassword: form.elements.namedItem("confirmPassword").value,
    role: role(),
  };
  submitting = true;
  clearErrors();
  showStatus();
  fields.disabled = true;
  roleInputs.forEach((input) => { input.disabled = true; });
  submit.disabled = true;
  label.textContent = "Đang tạo tài khoản…";
  form.setAttribute("aria-busy", "true");
  const result = await registerTeacher(values);
  submitting = false;
  fields.disabled = false;
  roleInputs.forEach((input) => { input.disabled = false; });
  submit.disabled = false;
  label.textContent = "Tạo tài khoản";
  form.removeAttribute("aria-busy");
  if (!result.ok) {
    showStatus(result.message, true);
    const input = result.field ? form.elements.namedItem(result.field) : null;
    if (input && typeof input.focus === "function") {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-errormessage", "register-status");
      input.focus();
    }
    return;
  }
  try { sessionStorage.setItem("learnova.registration-email", result.email); } catch { /* Email điền sẵn không bắt buộc. */ }
  form.reset();
  document.getElementById("registered-name").textContent = values.name.trim().replace(/\s+/g, " ");
  document.getElementById("registered-email").textContent = result.email;
  document.getElementById("register-content").hidden = true;
  const success = document.getElementById("registration-success");
  success.hidden = false;
  document.getElementById("registration-panel").setAttribute("aria-labelledby", "success-title");
  success.focus();
});

const requestedRole = new URLSearchParams(window.location.search).get("role");
if (requestedRole === "student") form.querySelector('[name="role"][value="student"]').checked = true;
updateRole();

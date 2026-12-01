import { SUBJECTS } from "../../assets/js/data.js";
import {
  NOTIFY_TYPES,
  FONT_SIZES,
  RANGE_OPTIONS,
  SORT_OPTIONS,
  ATTENTION_MODES,
  DEFAULT_SETTINGS,
  getSettings,
  saveSettings,
} from "../../assets/js/prefs.js";

const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const toast = (msg) => window.Learnova?.toast?.(msg);
const options = (list) =>
  list
    .map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`)
    .join("");

export function init(root) {
  const $ = (s) => root.querySelector(s);
  const form = $("#st-form");
  const errEl = $("#st-error");
  const statusEl = $("#st-status");
  const preview = $("#st-preview");

  /* ---------- Dựng các nhóm điều khiển ---------- */
  $("#st-notify").innerHTML = NOTIFY_TYPES.map(
    (t) => `<li class="st-row">
      <div class="st-row-text">
        <label class="st-row-title" for="st-n-${t.key}">${esc(t.label)}</label>
        <small id="st-n-${t.key}-d">${esc(t.desc)}</small>
      </div>
      <span class="switch">
        <input type="checkbox" role="switch" id="st-n-${t.key}" data-notify="${t.key}" aria-describedby="st-n-${t.key}-d" />
        <span class="switch-track" aria-hidden="true"></span>
      </span>
    </li>`,
  ).join("");

  $("#st-font").innerHTML = FONT_SIZES.map(
    (f) =>
      `<label><input type="radio" name="st-font" value="${f.value}" /><span>${esc(f.label)}</span></label>`,
  ).join("");

  $("#st-mode").innerHTML = options(ATTENTION_MODES);
  $("#st-f-range").innerHTML = options(RANGE_OPTIONS);
  $("#st-f-sort").innerHTML = options(SORT_OPTIONS);
  $("#st-f-subject").innerHTML =
    `<option value="all">Tất cả môn</option>` +
    SUBJECTS.map(
      (s) => `<option value="${esc(s.id ?? s.name)}">${esc(s.name)}</option>`,
    ).join("");

  /* ---------- Đổ dữ liệu vào form ---------- */
  function fill(s) {
    form.querySelectorAll("[data-notify]").forEach((cb) => {
      cb.checked = !!s.notifications[cb.dataset.notify];
    });
    form.querySelectorAll('input[name="st-font"]').forEach((r) => {
      r.checked = r.value === s.appearance.fontSize;
    });
    $("#st-avg").value = s.attention.avgBelow;
    $("#st-overdue").value = s.attention.overdueAtLeast;
    $("#st-mode").value = s.attention.mode;
    const subj = $("#st-f-subject");
    subj.value = s.filters.subject;
    if (subj.value !== s.filters.subject) subj.value = "all"; // môn đã bị xóa khỏi danh sách
    $("#st-f-range").value = s.filters.range;
    $("#st-f-sort").value = s.filters.sort;
    updatePreview();
  }

  function selectedFont() {
    return (
      form.querySelector('input[name="st-font"]:checked')?.value ??
      DEFAULT_SETTINGS.appearance.fontSize
    );
  }
  function updatePreview() {
    const f = FONT_SIZES.find((x) => x.value === selectedFont());
    if (f) preview.style.fontSize = `${f.base}px`;
  }

  /* ---------- Đọc + kiểm tra form ---------- */
  function showError(msg, field) {
    errEl.textContent = msg;
    errEl.hidden = false;
    form
      .querySelectorAll(".input")
      .forEach((i) => i.removeAttribute("aria-invalid"));
    if (field) {
      field.setAttribute("aria-invalid", "true");
      field.focus();
    }
    return null;
  }

  function readForm() {
    errEl.hidden = true;
    form
      .querySelectorAll(".input")
      .forEach((i) => i.removeAttribute("aria-invalid"));

    const avgEl = $("#st-avg");
    const odEl = $("#st-overdue");
    const avg = avgEl.value.trim() === "" ? NaN : Number(avgEl.value);
    const od = odEl.value.trim() === "" ? NaN : Number(odEl.value);

    if (!Number.isFinite(avg) || avg < 0 || avg > 10)
      return showError("Điểm trung bình phải là số từ 0 đến 10.", avgEl);
    if (!Number.isInteger(od) || od < 1 || od > 20)
      return showError("Số bài quá hạn phải là số nguyên từ 1 đến 20.", odEl);

    const notifications = {};
    form.querySelectorAll("[data-notify]").forEach((cb) => {
      notifications[cb.dataset.notify] = cb.checked;
    });

    return {
      notifications,
      appearance: { fontSize: selectedFont() },
      attention: {
        avgBelow: avg,
        overdueAtLeast: od,
        mode: $("#st-mode").value,
      },
      filters: {
        subject: $("#st-f-subject").value,
        range: $("#st-f-range").value,
        sort: $("#st-f-sort").value,
      },
    };
  }

  /* ---------- Trạng thái lưu ---------- */
  function setStatus(text, dirty = false) {
    statusEl.textContent = text;
    statusEl.classList.toggle("is-dirty", dirty);
  }
  const markDirty = () => setStatus("Có thay đổi chưa lưu", true);

  form.addEventListener("input", markDirty);
  form.addEventListener("change", (e) => {
    if (e.target.name === "st-font") updatePreview();
    markDirty();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const next = readForm();
    if (!next) return;
    if (!saveSettings(next)) {
      showError("Không thể lưu: bộ nhớ trình duyệt đầy hoặc đang bị chặn.");
      return;
    }
    setStatus(
      `Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`,
    );
    toast("Đã lưu cài đặt");
  });

  $("#st-reset").addEventListener("click", () => {
    errEl.hidden = true;
    fill(DEFAULT_SETTINGS);
    markDirty();
    toast("Đã đặt lại giá trị mặc định – nhấn “Lưu cài đặt” để áp dụng");
  });

  fill(getSettings());
  setStatus("");
}

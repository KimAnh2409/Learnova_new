import { CLASSES, CLASS_BY_ID, CLASS_STATUSES, ASSIGNMENTS, SUBJECTS, studentsOf, parentLinkStats, fmtDate, DEMO_NOW, toDate, STUDENTS, createClass, updateClass, deleteClass, setClassStatus, copyClassFields } from "../../assets/js/data.js";
import { classView } from "./classes-view.js";
import { wirePopover } from "../../assets/js/list-popover.js";
import { enhanceFilter } from "../../assets/js/list-filter.js";
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const percent = (linked, total) => total ? Math.round(linked / total * 100) : 0;

export function init(root) {
  const $ = (s) => root.querySelector(s);
  const dlg = $("#cl-dialog"), form = $("#cl-form");
  let editingId = null;
  let copying = false;
  let deletingId = null;
  const deleteDlg = $("#cl-delete-dialog");
  let page = 1, perPage = 8;
  const grades = [1, 2, 3, 4, 5];
  $("#cl-grade").insertAdjacentHTML("beforeend", grades.map((g) => `<option value="${g}">Khối ${g}</option>`).join(""));
  const syncStatus = enhanceFilter($("#cl-status"));

  function renderStats(view) {
    $("#cl-stats").innerHTML = [
      ["Tổng số lớp", view.rows.length, "Theo bộ lọc hiện tại"],
      ["Tổng học sinh", view.students, `Trung bình ${view.rows.length ? Math.round(view.students / view.rows.length) : 0} học sinh/lớp`],
      ["Đang hoạt động", view.active, "Trong các lớp đang lọc"],
      ["Phụ huynh liên kết", `${percent(view.linked, view.students)}%`, `${view.linked}/${view.students} học sinh`],
    ].map(([l, v, n]) => `<div class="card stat-card"><div class="stat-label">${l}</div><div class="stat-value">${v}</div><div class="stat-note">${n}</div></div>`).join("");
  }

  const latest = (id) => ASSIGNMENTS.filter((a) => a.status === "Đã giao" && a.classIds.includes(id) && toDate(a.created) <= DEMO_NOW)
    .sort((a, b) => b.created.localeCompare(a.created))[0];

  function render() {
    syncStatus();
    const view = classView(CLASSES, STUDENTS, { search: $("#cl-search").value, grade: $("#cl-grade").value, status: $("#cl-status").value, page, perPage });
    page = view.page;
    renderStats(view);
    $("#cl-body").innerHTML = view.items.map((c) => {
      const st = studentsOf(c.id), l = parentLinkStats(st), a = latest(c.id);
      return `<tr><td><span class="cl-name cl-color-${c.color}" title="${esc(c.name)}">${esc(c.name)}</span></td><td class="code" title="${esc(c.code)}">${esc(c.code)}</td><td>${st.length}</td>
        <td>${l.linked}/${l.total} <small>(${percent(l.linked, l.total)}%)</small></td>
        <td><select class="select cl-status" data-status="${esc(c.id)}" aria-label="Trạng thái ${esc(c.name)}">${CLASS_STATUSES.map((s) => `<option ${s === c.status ? "selected" : ""}>${s}</option>`).join("")}</select></td>
        <td>${a ? `Giao bài: ${esc(a.title)}<small>${fmtDate(a.created)}</small>` : "—"}</td>
        <td><div class="cl-actions"><button class="btn btn-sm" data-detail="${esc(c.id)}">Chi tiết</button><button type="button" class="btn btn-sm cl-more" data-menu="${esc(c.id)}" aria-haspopup="menu" aria-expanded="false" aria-controls="cl-menu-${esc(c.id)}" aria-label="Thao tác cho ${esc(c.name)}">⋯</button>
          <div class="cl-menu" id="cl-menu-${esc(c.id)}" popover="auto" role="menu" aria-label="Thao tác cho ${esc(c.name)}"><button type="button" role="menuitem" data-edit="${esc(c.id)}">Sửa lớp</button><button type="button" role="menuitem" data-copy="${esc(c.id)}">Nhân bản lớp</button><button type="button" role="menuitem" class="cl-danger" data-delete="${esc(c.id)}">Xóa lớp</button></div>
        </div></td></tr>`;
    }).join("") || `<tr><td colspan="7" class="muted" style="text-align:center;padding:32px">Không có lớp phù hợp.</td></tr>`;
    root.querySelectorAll("[data-menu]").forEach((trigger) => wirePopover(trigger, document.getElementById(trigger.getAttribute("aria-controls"))));
    $("#cl-total").textContent = view.rows.length ? `Hiển thị ${view.start + 1}–${view.start + view.items.length} trên ${view.rows.length} lớp` : "Tổng cộng 0 lớp";
    $("#cl-pages").innerHTML = `<button data-page="${page - 1}" ${page === 1 ? "disabled" : ""} aria-label="Trang trước">‹</button>`
      + Array.from({ length: view.pages }, (_, i) => `<button data-page="${i + 1}" ${page === i + 1 ? 'class="is-active" aria-current="page"' : ""} aria-label="Trang ${i + 1}">${i + 1}</button>`).join("")
      + `<button data-page="${page + 1}" ${page === view.pages ? "disabled" : ""} aria-label="Trang sau">›</button>`;
  }
  $("#cl-search").addEventListener("input", () => { page = 1; render(); });
  ["#cl-grade", "#cl-status"].forEach((s) => $(s).addEventListener("change", () => { page = 1; render(); }));
  $("#cl-page-size").addEventListener("change", (e) => { perPage = Number(e.target.value); page = 1; render(); });
  $("#cl-pages").addEventListener("click", (e) => {
    const b = e.target.closest("[data-page]");
    if (b && !b.disabled) { page = Number(b.dataset.page); render(); }
  });
  $("#cl-body").addEventListener("change", (e) => {
    const control = e.target.closest("[data-status]");
    if (!control) return;
    try {
      const c = setClassStatus(control.dataset.status, control.value);
      window.Learnova.toast(`Đã đổi trạng thái ${c.name} thành ${c.status.toLowerCase()}.`);
    } catch (err) { window.Learnova.toast(err.message); }
    render();
  });
  function openForm(id = null, duplicate = false) {
    copying = duplicate;
    editingId = duplicate ? null : id;
    const c = duplicate ? copyClassFields(id) : CLASS_BY_ID[id];
    form.reset();
    $("#cl-d-title").textContent = duplicate ? "Nhân bản lớp" : c ? "Sửa lớp" : "Thêm lớp";
    $("#cl-error").hidden = true;
    $("#cl-name").value = c?.name ?? "";
    $("#cl-code").value = c?.code ?? "";
    $("#cl-form-grade").value = c?.grade ?? "";
    $("#cl-subjects").innerHTML = SUBJECTS.map((s) => `<label class="check"><input type="checkbox" name="subjects" value="${s.id}" ${c?.subjects?.includes(s.id) ? "checked" : ""}>${s.name}</label>`).join("");
    $("#cl-year").value = c?.year ?? "2026-2027";
    $("#cl-color").value = c?.color ?? "green";
    dlg.showModal();
  }
  $("#cl-add").addEventListener("click", () => openForm());
  dlg.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) dlg.close(); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const error = $("#cl-error");
    error.hidden = true;
    if (!form.checkValidity()) {
      const invalid = form.querySelector(":invalid");
      error.textContent = `Vui lòng kiểm tra trường ${invalid.labels?.[0]?.textContent.replace(" *", "") || "bắt buộc"}.`;
      error.hidden = false; invalid.focus(); return;
    }
    try {
      const data = new FormData(form);
      const input = { name: data.get("name"), code: data.get("code"), grade: data.get("grade"), subjects: data.getAll("subjects"), year: data.get("year"), color: data.get("color") };
      const c = editingId ? updateClass(editingId, input) : createClass(input);
      $("#cl-search").value = ""; $("#cl-grade").value = "";
      $("#cl-status").value = c.status;
      page = Math.floor(CLASSES.filter((x) => x.status === c.status).findIndex((x) => x.id === c.id) / perPage) + 1;
      render(); dlg.close(); window.Learnova.toast(editingId ? `Đã cập nhật lớp ${c.name}.` : copying ? `Đã nhân bản lớp thành ${c.name}.` : `Đã thêm lớp ${c.name}.`);
    } catch (err) { error.textContent = err.message; error.hidden = false; }
  });
  function openDelete(id) {
    deletingId = id;
    const c = CLASS_BY_ID[id], count = studentsOf(id).length;
    $("#cl-delete-form").reset();
    $("#cl-delete-title").textContent = `Xóa ${c.name}`;
    $("#cl-delete-note").textContent = count
      ? `Lớp đang có ${count} học sinh. Hãy chuyển toàn bộ học sinh sang lớp khác trước khi xóa. Thông tin phụ huynh và kết quả học tập được giữ lại.`
      : `Bạn có chắc muốn xóa ${c.name}? Thao tác này không thể hoàn tác.`;
    $("#cl-transfer-field").hidden = !count;
    $("#cl-delete-check").hidden = !count;
    $("#cl-transfer").required = !!count;
    $("#cl-delete-confirm").required = !!count;
    $("#cl-transfer").innerHTML = '<option value="">Chọn lớp nhận học sinh</option>' + CLASSES.filter((x) => x.id !== id && (!x.status || x.status === "Đang hoạt động"))
      .map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("");
    $("#cl-delete-error").hidden = true;
    deleteDlg.showModal();
  }
  deleteDlg.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) deleteDlg.close(); });
  $("#cl-delete-form").addEventListener("submit", (e) => {
    e.preventDefault();
    try {
      if (!e.currentTarget.checkValidity()) throw new Error("Vui lòng chọn lớp nhận học sinh và đánh dấu xác nhận trước khi xóa.");
      const name = CLASS_BY_ID[deletingId].name;
      deleteClass(deletingId, $("#cl-transfer").value);
      render(); deleteDlg.close(); window.Learnova.toast(`Đã xóa lớp ${name}.`);
    } catch (err) { $("#cl-delete-error").textContent = err.message; $("#cl-delete-error").hidden = false; }
  });
  $("#cl-body").addEventListener("click", (e) => {
    const menu = e.target.closest(".cl-menu");
    if (menu && e.target.closest('[role="menuitem"]')) menu.hidePopover();
    const copy = e.target.closest("[data-copy]");
    if (copy) { openForm(copy.dataset.copy, true); return; }
    const del = e.target.closest("[data-delete]");
    if (del) { openDelete(del.dataset.delete); return; }
    const edit = e.target.closest("[data-edit]");
    if (edit) { openForm(edit.dataset.edit); return; }
    const b = e.target.closest("[data-detail]"); if (!b) return;
    try { sessionStorage.setItem("learnova.st.class", b.dataset.detail); } catch {}
    location.hash = "#/students";
  });
  render();
  return () => { if (dlg.open) dlg.close(); if (deleteDlg.open) deleteDlg.close(); };
}

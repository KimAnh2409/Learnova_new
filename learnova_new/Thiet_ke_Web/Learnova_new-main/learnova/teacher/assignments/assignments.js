import {
  ASSIGNMENTS,
  CLASSES,
  SUBJECTS,
  subjectName,
  classLabel,
  phaseOf,
  assignmentStats,
  fmtDate,
  fmtScore,
  DEMO_NOW,
} from "../../assets/js/data.js";
import {
  mountAssignmentFlows,
  getAssignmentPhase,
  hydrateAssignmentsExt,
  persistAssignmentExt,
  removeAssignmentExt,
} from "./flows.js";
import { classTabs, esc } from "../../assets/js/learning.js";

const PER_PAGE = 8;
const PHASES = [
  "Đang giao",
  "Sắp giao",
  "Đã kết thúc",
  "Bản nháp",
  "Đã lưu trữ",
];
const PHASE_CLASS = {
  "Đang giao": "",
  "Sắp giao": "badge-warning",
  "Đã kết thúc": "badge-neutral",
  "Bản nháp": "badge-neutral",
  "Đã lưu trữ": "badge-neutral",
};
const ASG_SESSION_KEY = "learnova.asg.filters";

export function init(root) {
  hydrateAssignmentsExt();

  let sessionState = {};
  try {
    sessionState = JSON.parse(sessionStorage.getItem(ASG_SESSION_KEY) || "{}");
  } catch {}

  let tab = sessionState.tab || "all";
  let page = sessionState.page || 1;
  const $ = (s) => root.querySelector(s);

  let preset = null;
  try {
    preset = JSON.parse(
      sessionStorage.getItem("learnova.asg.preset") || "null",
    );
    sessionStorage.removeItem("learnova.asg.preset");
  } catch {}

  $("#asg-class").insertAdjacentHTML(
    "beforeend",
    CLASSES.map(
      (c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`,
    ).join(""),
  );
  $("#asg-subject").insertAdjacentHTML(
    "beforeend",
    SUBJECTS.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join(
      "",
    ),
  );

  if (sessionState.search) $("#asg-search").value = sessionState.search;
  if (
    sessionState.classId &&
    CLASSES.some((c) => c.id === sessionState.classId)
  )
    $("#asg-class").value = sessionState.classId;
  if (sessionState.subject) $("#asg-subject").value = sessionState.subject;
  if (sessionState.kind) $("#asg-kind").value = sessionState.kind;
  if (sessionState.sort) $("#asg-sort").value = sessionState.sort;

  function saveSession() {
    try {
      sessionStorage.setItem(
        ASG_SESSION_KEY,
        JSON.stringify({
          tab,
          page,
          search: $("#asg-search").value,
          classId: $("#asg-class").value,
          subject: $("#asg-subject").value,
          kind: $("#asg-kind").value,
          sort: $("#asg-sort").value,
        }),
      );
    } catch {}
  }

  function hasActiveFilters() {
    return Boolean(
      $("#asg-search").value.trim() ||
      $("#asg-class").value ||
      $("#asg-subject").value ||
      $("#asg-kind").value,
    );
  }

  let withPhase = ASSIGNMENTS.map((a) => ({
    a,
    phase: getAssignmentPhase(a),
    st: assignmentStats(a),
  }));

  function render() {
    $("#asg-clear-filter").hidden = !hasActiveFilters();
    withPhase = ASSIGNMENTS.filter((a) => !a.deleted).map((a) => ({
      a,
      phase: getAssignmentPhase(a),
      st: assignmentStats(a),
    }));

    $("#asg-tabs").innerHTML =
      `<button class="${tab === "all" ? "is-active" : ""}" data-tab="all">Tất cả <span>${withPhase.length}</span></button>` +
      PHASES.map(
        (p) =>
          `<button class="${tab === p ? "is-active" : ""}" data-tab="${p}">${p} <span>${withPhase.filter((x) => x.phase === p).length}</span></button>`,
      ).join("");

    const q = $("#asg-search").value.trim().toLowerCase();
    const c = $("#asg-class").value;
    const sub = $("#asg-subject").value;
    const k = $("#asg-kind").value;

    let rows = withPhase.filter(
      ({ a, phase }) =>
        (tab === "all" || phase === tab) &&
        a.title.toLowerCase().includes(q) &&
        (!c || (a.classIds || []).includes(c)) &&
        (!sub || a.subject === sub) &&
        (!k || a.kind === k) &&
        (!preset?.assigned || !["Bản nháp", "Sắp giao"].includes(phase)),
    );

    rows = [...rows].sort((x, y) =>
      $("#asg-sort").value === "due"
        ? (x.a.due || "").localeCompare(y.a.due || "")
        : (y.a.created || "").localeCompare(x.a.created || ""),
    );

    // Phân trang (DB07)
    const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    page = Math.min(page, pages);
    const start = (page - 1) * PER_PAGE;
    const slice = rows.slice(start, start + PER_PAGE);

    $("#asg-body").innerHTML =
      slice
        .map(({ a, phase, st }) => {
          const p = Math.round(st.rate * 100);
          const started = phase !== "Bản nháp" && phase !== "Sắp giao";
          const qCount = a.questions?.length || a.questionIds?.length || 0;
          return `<tr data-row-detail="${esc(a.id)}" style="cursor:pointer;">
        <td>
          <button class="asg-title" data-detail="${esc(a.id)}">${esc(a.title)}</button>
          <small>Tạo ${fmtDate(a.created)}${qCount ? ` · ${qCount} câu` : ""}${a.grading === "manual" ? " · Giáo viên chấm" : ""}</small>
        </td>
        <td>${esc(subjectName(a.subject))}</td>
        <td>${esc(classLabel(a) || "Chưa gán lớp")}</td>
        <td><span class="badge ${a.kind === "Bài tập" ? "badge-neutral" : ""}">${esc(a.kind)}</span></td>
        <td>${a.due ? fmtDate(a.due) : "Chưa đặt"}</td>
        <td><div class="asg-progress">${started ? `${st.submitted}/${st.expected} học sinh · ${p}%` : `0/${st.expected} học sinh`}<i><b style="width:${started ? p : 0}%"></b></i></div></td>
        <td>${fmtScore(st.avg)}</td>
        <td><span class="badge ${PHASE_CLASS[phase] || ""}">${esc(phase)}</span></td>
        <td class="asg-row-actions">
          <button class="btn btn-sm" data-detail="${esc(a.id)}">Chi tiết</button>
          ${phase === "Bản nháp" ? `<button class="btn btn-sm btn-primary" data-assign-id="${esc(a.id)}">Giao bài</button>` : ""}
          ${st.pending ? `<button class="btn btn-sm" data-grade="${esc(a.id)}">Chấm (${st.pending})</button>` : ""}
          <button class="btn btn-sm" data-edit-asg="${esc(a.id)}">Sửa</button>
          <button class="btn btn-sm" data-clone-asg="${esc(a.id)}" title="Nhân bản đề">Nhân bản</button>
          <button class="btn btn-sm" data-del-asg="${esc(a.id)}" style="color:#dc2626;">Xóa</button>
        </td>
      </tr>`;
        })
        .join("") ||
      `<tr><td colspan="9" class="muted" style="text-align:center;padding:32px">Chưa có bài nào ở mục này.</td></tr>`;

    $("#asg-range").textContent = rows.length
      ? `Hiển thị ${start + 1}–${start + slice.length} / ${rows.length} bài`
      : "";
    $("#asg-pages").innerHTML = Array.from(
      { length: pages },
      (_, i) =>
        `<button data-p="${i + 1}" class="${i + 1 === page ? "is-active" : ""}">${i + 1}</button>`,
    ).join("");
    saveSession();
  }

  $("#asg-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b) return;
    tab = b.dataset.tab;
    page = 1;
    root
      .querySelectorAll("#asg-tabs button")
      .forEach((x) => x.classList.toggle("is-active", x === b));
    render();
  });

  [
    "#asg-search",
    "#asg-class",
    "#asg-subject",
    "#asg-kind",
    "#asg-sort",
  ].forEach((s) => {
    $(s).addEventListener("input", () => {
      page = 1;
      render();
    });
  });

  $("#asg-clear-filter").addEventListener("click", () => {
    $("#asg-search").value = "";
    $("#asg-class").value = "";
    $("#asg-subject").value = "";
    $("#asg-kind").value = "";
    page = 1;
    render();
  });

  $("#asg-pages").addEventListener("click", (e) => {
    const b = e.target.closest("[data-p]");
    if (b) {
      page = +b.dataset.p;
      render();
    }
  });

  if (preset?.classId && CLASSES.some((c) => c.id === preset.classId)) {
    $("#asg-class").value = preset.classId;
  }

  classTabs(root, "assignments", () => $("#asg-class").value);
  const cleanup = mountAssignmentFlows(root, render, preset);
  render();
  return cleanup;
}

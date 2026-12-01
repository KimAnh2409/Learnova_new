import {
  ASSIGNMENTS,
  ASSIGNMENT_BY_ID,
  JOINED,
  SUBJECTS,
  CLASSES,
  QUESTIONS,
  DEMO_NOW,
  toISO,
  assignmentStats,
  subjectName,
  phaseOf,
  fmtDate,
  fmtScore,
} from "../../assets/js/data.js";
import {
  esc,
  activeClasses,
  createAssignment,
  saveGrade,
} from "../../assets/js/learning.js";

const ASG_EXT_KEY = "learnova.asg.ext";
const SAMPLE_REFS = [
  {
    id: "ref1",
    title: "Đề cương ôn tập Giữa học kỳ I",
    subject: "math",
    excerpt:
      "Tính giá trị biểu thức và giải bài toán có lời văn về tỉ số phần trăm.",
  },
  {
    id: "ref2",
    title: "Phiếu bài tập Đọc hiểu & Luyện từ và câu",
    subject: "viet",
    excerpt: "Xác định chủ ngữ, vị ngữ và biện pháp nhân hóa trong đoạn văn.",
  },
  {
    id: "ref3",
    title: "Tài liệu từ vựng & ngữ pháp Unit 1–3",
    subject: "eng",
    excerpt: "Chia động từ ở thì hiện tại đơn và hoàn thành hội thoại ngắn.",
  },
];

function toast(msg) {
  if (window.Learnova?.toast) window.Learnova.toast(msg);
  else alert(msg);
}

function injectAsgStyles() {
  if (document.getElementById("asg-ext-styles")) return;
  const st = document.createElement("style");
  st.id = "asg-ext-styles";
  st.textContent = `
    .asg-head-actions { display:flex; gap:8px; align-items:center; }
    .asg-foot { display:flex; justify-content:space-between; align-items:center; padding-top:12px; flex-wrap:wrap; gap:10px; }
    .asg-row-actions { white-space:nowrap; }
    .asg-row-actions .btn { margin-right:4px; }
    .asg-wizard-dialog { max-width:920px; width:95vw; }
    .asg-stepper { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin-bottom:16px; }
    .asg-step { padding:8px 12px; border-radius:8px; background:var(--surface-2,#f1f5f9); font-size:13px; font-weight:600; color:#64748b; text-align:center; border:1px solid var(--border,#e2e8f0); }
    .asg-step.is-active { background:var(--primary,#2563eb); color:#fff; border-color:var(--primary,#2563eb); }
    .asg-step.is-done { background:#ecfdf5; color:#047857; border-color:#a7f3d0; }
    .asg-grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
    @media (max-width:720px) { .asg-grid-2 { grid-template-columns:1fr; } }
    .asg-err-box { background:#fef2f2; color:#b91c1c; border:1px solid #fecaca; padding:10px 12px; border-radius:8px; font-size:13px; margin-bottom:12px; }
    .asg-warn-box { background:#fffbeb; color:#b45309; border:1px solid #fde68a; padding:10px 12px; border-radius:8px; font-size:13px; margin-bottom:12px; }
    .asg-q-item { display:flex; justify-content:space-between; align-items:flex-start; gap:10px; padding:10px 12px; border:1px solid var(--border,#e2e8f0); border-radius:10px; background:#fff; margin-bottom:8px; }
    .asg-q-item.is-dragging { opacity:0.5; border-style:dashed; }
    .asg-q-tools { display:flex; gap:4px; flex-shrink:0; flex-wrap:wrap; }
    .asg-picker-list { max-height:280px; overflow:auto; border:1px solid var(--border,#e2e8f0); border-radius:8px; padding:8px; display:flex; flex-direction:column; gap:6px; }
    .asg-picker-row { display:flex; align-items:flex-start; gap:8px; padding:6px 8px; border-radius:6px; background:var(--surface-2,#f8fafc); font-size:13px; }
    .asg-summary-card { background:var(--surface-2,#f8fafc); border:1px solid var(--border,#e2e8f0); border-radius:10px; padding:14px; display:grid; gap:8px; font-size:14px; }
    .badge-danger { background:#fee2e2; color:#b91c1c; }
  `;
  document.head.appendChild(st);
}

export function hydrateAssignmentsExt() {
  try {
    const extMap = JSON.parse(localStorage.getItem(ASG_EXT_KEY) || "{}");
    Object.entries(extMap).forEach(([id, data]) => {
      const existing = ASSIGNMENTS.find((a) => a.id === id);
      if (existing) {
        Object.assign(existing, data);
        ASSIGNMENT_BY_ID[id] = existing;
      } else if (data && data.id) {
        ASSIGNMENTS.unshift(data);
        ASSIGNMENT_BY_ID[id] = data;
      }
    });
  } catch {}
}

export function persistAssignmentExt(asg) {
  try {
    const extMap = JSON.parse(localStorage.getItem(ASG_EXT_KEY) || "{}");
    extMap[asg.id] = asg;
    localStorage.setItem(ASG_EXT_KEY, JSON.stringify(extMap));
  } catch {}
}

export function removeAssignmentExt(id) {
  try {
    const extMap = JSON.parse(localStorage.getItem(ASG_EXT_KEY) || "{}");
    delete extMap[id];
    localStorage.setItem(ASG_EXT_KEY, JSON.stringify(extMap));
  } catch {}
}

export function getAssignmentPhase(a) {
  if (a.archived) return "Đã lưu trữ";
  if (a.draft) return "Bản nháp";
  const nowStr = `${toISO(DEMO_NOW)}T00:00`;
  if (a.start && a.start > nowStr) return "Sắp giao";
  return phaseOf(a);
}

function toLocalDT(val, timeSuffix = "23:59") {
  if (!val) return `${toISO(DEMO_NOW)}T${timeSuffix}`;
  if (val.includes("T")) return val.slice(0, 16);
  return `${val}T${timeSuffix}`;
}

function getAllKnownStudents() {
  const map = new Map();
  JOINED.forEach((r) => {
    if (r.s && !map.has(r.studentId)) {
      map.set(r.studentId, {
        id: r.studentId,
        name: r.s.name,
        classId: r.s.classId,
      });
    }
  });
  return [...map.values()];
}

export function mountAssignmentFlows(root, refresh, preset) {
  injectAsgStyles();

  const dlg = document.createElement("dialog");
  dlg.className = "dialog asg-dialog asg-wizard-dialog";
  dlg.setAttribute("aria-labelledby", "asg-dialog-title");
  root.append(dlg);

  const subDlg = document.createElement("dialog");
  subDlg.className = "dialog";
  root.append(subDlg);

  let current = null;

  const shell = (title, body, foot = "") => {
    dlg.innerHTML = `<div class="dialog-head"><h2 id="asg-dialog-title">${esc(title)}</h2><button class="dialog-x" data-close aria-label="Đóng">×</button></div><div class="dialog-body">${body}</div><div class="dialog-foot">${foot}<button class="btn" data-close>Đóng</button></div>`;
    if (!dlg.open) dlg.showModal();
  };

  // =========================================================================
  // DB02, DB03, DB04: FORM TẠO / CHỈNH SỬA ĐỀ NHIỀU BƯỚC
  // =========================================================================
  function openWizard(editAsg = null, preselectedQuestionIds = []) {
    const isEdit = Boolean(editAsg);
    const stStats = editAsg ? assignmentStats(editAsg) : { submitted: 0 };
    const isLocked = isEdit && stStats.submitted > 0;

    let initialQuestions = [];
    if (editAsg?.questions?.length) {
      initialQuestions = editAsg.questions.map((q) => ({ ...q }));
    } else if (editAsg?.questionIds?.length) {
      initialQuestions = editAsg.questionIds
        .map((id) => QUESTIONS.find((q) => q.id === id))
        .filter(Boolean)
        .map((q) => ({ ...q }));
    } else if (preselectedQuestionIds.length) {
      initialQuestions = preselectedQuestionIds
        .map((id) => QUESTIONS.find((q) => q.id === id))
        .filter(Boolean)
        .map((q) => ({ ...q }));
    }

    const firstQ = initialQuestions[0];
    const defaultClass = root.querySelector("#asg-class")?.value;

    const wState = {
      step: 1,
      id: editAsg?.id || "",
      title: editAsg?.title || "",
      kind: editAsg?.kind || "Bài kiểm tra",
      subject: editAsg?.subject || firstQ?.subject || SUBJECTS[0]?.id || "math",
      grade: String(editAsg?.grade || firstQ?.grade || "1"),
      topic: editAsg?.topic || firstQ?.topic || "",
      description: editAsg?.description || editAsg?.instructions || "",
      questions: initialQuestions,
      questionCount: editAsg?.questionCount || "",
      duration: editAsg?.duration || 45,
      start: toLocalDT(editAsg?.start, "07:00"),
      due: toLocalDT(editAsg?.due, "23:59"),
      allowRetry: Boolean(editAsg?.allowRetry),
      maxAttempts: editAsg?.maxAttempts || 2,
      showAnswers:
        editAsg?.showAnswers !== undefined
          ? Boolean(editAsg.showAnswers)
          : true,
      resultPolicy: editAsg?.resultPolicy || "immediate",
      targetType: editAsg?.targetType || "class",
      classIds: editAsg?.classIds
        ? [...editAsg.classIds]
        : defaultClass
          ? [defaultClass]
          : [],
      studentIds: editAsg?.studentIds ? [...editAsg.studentIds] : [],
      shuffle: Boolean(editAsg?.shuffle),
      password: editAsg?.password || "",
    };

    const validateStep = (stepNum) => {
      const errs = [];
      if (stepNum === 1) {
        if (!wState.title.trim()) errs.push("Thiếu Tên bài.");
        if (!wState.subject) errs.push("Chưa chọn Môn học.");
        if (!wState.kind) errs.push("Chưa chọn Loại bài.");
      }
      if (stepNum === 2) {
        if (!wState.questions.length && !wState.description.trim()) {
          errs.push(
            "Đề bài cần có ít nhất 1 câu hỏi (hoặc nội dung mô tả đề).",
          );
        }
      }
      if (stepNum === 3) {
        if (!wState.duration || Number(wState.duration) <= 0)
          errs.push("Thời gian làm bài phải lớn hơn 0 phút.");
        if (!wState.start) errs.push("Chưa chọn Thời gian bắt đầu.");
        if (!wState.due) errs.push("Chưa chọn Hạn nộp bài.");
        if (wState.start && wState.due && wState.due <= wState.start) {
          errs.push(
            "Thời gian không hợp lệ: Hạn nộp phải diễn ra sau Thời gian bắt đầu.",
          );
        }
        if (
          wState.questionCount &&
          Number(wState.questionCount) > wState.questions.length &&
          wState.questions.length > 0
        ) {
          errs.push(
            `Số lượng câu hiển thị (${wState.questionCount}) không được lớn hơn tổng số câu đã chọn (${wState.questions.length}).`,
          );
        }
        if (wState.targetType === "class" && !wState.classIds.length) {
          errs.push("Chưa chọn Lớp nhận bài.");
        }
        if (wState.targetType === "student" && !wState.studentIds.length) {
          errs.push("Chưa chọn Học sinh nhận bài.");
        }
      }
      return errs;
    };

    const renderWizard = (errors = []) => {
      const stepsLabel = [
        "1. Thông tin",
        "2. Câu hỏi",
        "3. Thiết lập",
        "4. Tóm tắt",
      ];
      const errHtml = errors.length
        ? `<div class="asg-err-box"><b>Vui lòng kiểm tra các thông tin còn thiếu/chưa hợp lệ:</b>${errors.map((m) => `<div>• ${esc(m)}</div>`).join("")}</div>`
        : "";

      let paneHtml = "";

      if (wState.step === 1) {
        paneHtml = `
          <div class="asg-grid-2">
            <label style="grid-column:1/-1;">Tên bài *
              <input class="input" id="w-title" value="${esc(wState.title)}" placeholder="VD: Kiểm tra 15 phút Chương 1">
            </label>
            <label>Loại bài *
              <select class="select" id="w-kind">
                <option value="Bài tập" ${wState.kind === "Bài tập" ? "selected" : ""}>Bài tập</option>
                <option value="Bài kiểm tra" ${wState.kind === "Bài kiểm tra" ? "selected" : ""}>Bài kiểm tra</option>
              </select>
            </label>
            <label>Môn học *
              <select class="select" id="w-subject">
                ${SUBJECTS.map((s) => `<option value="${s.id}" ${s.id === wState.subject ? "selected" : ""}>${esc(s.name)}</option>`).join("")}
              </select>
            </label>
            <label>Khối lớp *
              <select class="select" id="w-grade">
                ${[1, 2, 3, 4, 5].map((g) => `<option value="${g}" ${String(g) === wState.grade ? "selected" : ""}>Lớp ${g}</option>`).join("")}
              </select>
            </label>
            <label>Chủ đề
              <input class="input" id="w-topic" value="${esc(wState.topic)}" placeholder="Nhập chủ đề trọng tâm...">
            </label>
            <label style="grid-column:1/-1;">Mô tả / Hướng dẫn làm bài
              <textarea class="input" id="w-desc" rows="3" placeholder="Nhập yêu cầu hoặc hướng dẫn cho học sinh...">${esc(wState.description)}</textarea>
            </label>
          </div>`;
      }

      if (wState.step === 2) {
        paneHtml = `
          ${isLocked ? `<div class="asg-warn-box">🔒 Bài này đã có <b>${stStats.submitted} học sinh</b> nộp bài nên chức năng thêm, sửa, xóa và đổi thứ tự câu hỏi đã bị khóa.</div>` : ""}
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn" id="w-btn-qb" type="button" ${isLocked ? "disabled" : ""}>+ Thêm từ Ngân hàng</button>
              <button class="btn" id="w-btn-ref" type="button" ${isLocked ? "disabled" : ""}>+ Tài liệu tham khảo</button>
              <button class="btn" id="w-btn-manual" type="button" ${isLocked ? "disabled" : ""}>+ Nhập thủ công</button>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <span>Tổng số câu: <b>${wState.questions.length}</b></span>
              <button class="btn" id="w-btn-preview-all" type="button">Xem trước toàn đề</button>
            </div>
          </div>

          <div id="w-q-list">
            ${
              wState.questions
                .map(
                  (q, idx) => `
              <div class="asg-q-item" draggable="${!isLocked}" data-q-idx="${idx}">
                <div style="flex:1;">
                  <div style="font-size:12px;color:#64748b;margin-bottom:2px;">
                    <b>Câu ${idx + 1}</b> · ${esc(q.type || "Trắc nghiệm")} · ${esc(q.level || "Nhận biết")} ${q.topic ? `· ${esc(q.topic)}` : ""}
                  </div>
                  <div style="font-weight:600;">${esc(q.q)}</div>
                  ${q.options ? `<div style="font-size:12px;color:#475569;margin-top:4px;">${q.options.map((o, oi) => `<span style="margin-right:10px;${oi === q.correct ? "color:#059669;font-weight:700;" : ""}">${String.fromCharCode(65 + oi)}. ${esc(o)}</span>`).join("")}</div>` : ""}
                </div>
                <div class="asg-q-tools">
                  <button class="btn btn-sm" data-q-up="${idx}" type="button" ${isLocked || idx === 0 ? "disabled" : ""} title="Chuyển lên">↑</button>
                  <button class="btn btn-sm" data-q-down="${idx}" type="button" ${isLocked || idx === wState.questions.length - 1 ? "disabled" : ""} title="Chuyển xuống">↓</button>
                  <button class="btn btn-sm" data-q-edit="${idx}" type="button" ${isLocked ? "disabled" : ""}>Sửa</button>
                  <button class="btn btn-sm" data-q-del="${idx}" type="button" ${isLocked ? "disabled" : ""} style="color:#dc2626;">Xóa</button>
                </div>
              </div>
            `,
                )
                .join("") ||
              `<p class="muted" style="text-align:center;padding:24px;border:1px dashed var(--border,#cbd5e1);border-radius:10px;">Chưa có câu hỏi nào trong đề. Hãy thêm từ Ngân hàng câu hỏi, Tài liệu tham khảo hoặc Nhập thủ công.</p>`
            }
          </div>`;
      }

      if (wState.step === 3) {
        const clsList = activeClasses();
        const stuList = getAllKnownStudents();
        paneHtml = `
          <div class="asg-grid-2">
            <label>Số lượng câu hỏi hiển thị (tổng đang có: ${wState.questions.length})
              <input class="input" id="w-qcount" type="number" min="1" max="${Math.max(1, wState.questions.length)}" value="${esc(wState.questionCount)}" placeholder="Mặc định lấy tất cả (${wState.questions.length} câu)">
            </label>
            <label>Thời gian làm bài (phút) *
              <input class="input" id="w-duration" type="number" min="1" value="${esc(wState.duration)}">
            </label>
            <label>Thời gian bắt đầu *
              <input class="input" id="w-start" type="datetime-local" value="${esc(wState.start)}">
            </label>
            <label>Hạn nộp bài *
              <input class="input" id="w-due" type="datetime-local" value="${esc(wState.due)}">
            </label>
            <label>Cho phép làm lại
              <select class="select" id="w-retry">
                <option value="no" ${!wState.allowRetry ? "selected" : ""}>Không cho làm lại (1 lần)</option>
                <option value="yes" ${wState.allowRetry ? "selected" : ""}>Cho phép làm lại</option>
              </select>
            </label>
            <label>Số lần làm lại tối đa
              <input class="input" id="w-max-attempts" type="number" min="2" value="${esc(wState.maxAttempts)}" ${wState.allowRetry ? "" : "disabled"}>
            </label>
            <label>Quyền xem kết quả
              <select class="select" id="w-result-policy">
                <option value="immediate" ${wState.resultPolicy === "immediate" ? "selected" : ""}>Xem ngay sau khi nộp</option>
                <option value="after_due" ${wState.resultPolicy === "after_due" ? "selected" : ""}>Xem sau hạn nộp</option>
                <option value="none" ${wState.resultPolicy === "none" ? "selected" : ""}>Không cho xem kết quả</option>
              </select>
            </label>
            <div style="display:flex;flex-direction:column;justify-content:center;gap:8px;padding-top:14px;">
              <label class="check"><input type="checkbox" id="w-show-ans" ${wState.showAnswers ? "checked" : ""}> Cho phép xem đáp án và lời giải</label>
              <label class="check"><input type="checkbox" id="w-shuffle" ${wState.shuffle ? "checked" : ""}> Trộn thứ tự câu hỏi &amp; đáp án (P3)</label>
            </div>
            <label style="grid-column:1/-1;">Mật khẩu truy cập bài (tùy chọn - P3)
              <input class="input" id="w-password" value="${esc(wState.password)}" placeholder="Để trống nếu không yêu cầu mật khẩu">
            </label>

            <div style="grid-column:1/-1;border-top:1px solid var(--border,#e2e8f0);padding-top:10px;">
              <div style="font-weight:600;margin-bottom:6px;">Đối tượng giao bài *</div>
              <div style="display:flex;gap:16px;margin-bottom:8px;">
                <label><input type="radio" name="w-target-type" value="class" ${wState.targetType === "class" ? "checked" : ""}> Giao theo lớp</label>
                <label><input type="radio" name="w-target-type" value="student" ${wState.targetType === "student" ? "checked" : ""}> Chọn học sinh cụ thể</label>
              </div>
              ${
                wState.targetType === "class"
                  ? `<div style="display:flex;gap:12px;flex-wrap:wrap;">${clsList.map((c) => `<label class="check"><input type="checkbox" name="w-classes" value="${esc(c.id)}" ${wState.classIds.includes(c.id) ? "checked" : ""}> ${esc(c.name)}</label>`).join("")}</div>`
                  : `<div class="asg-picker-list" style="max-height:150px;">${stuList.map((s) => `<label class="check"><input type="checkbox" name="w-students" value="${esc(s.id)}" ${wState.studentIds.includes(s.id) ? "checked" : ""}> ${esc(s.name)} (${esc(s.classId)})</label>`).join("") || `<span class="muted">Chưa có danh sách học sinh.</span>`}</div>`
              }
            </div>
          </div>`;
      }

      if (wState.step === 4) {
        const policyMap = {
          immediate: "Xem ngay sau khi nộp",
          after_due: "Xem sau hạn nộp",
          none: "Không cho xem",
        };
        const targetLabel =
          wState.targetType === "class"
            ? `Lớp: ${wState.classIds.map((id) => CLASSES.find((c) => c.id === id)?.name || id).join(", ") || "Chưa chọn"}`
            : `Học sinh cụ thể (${wState.studentIds.length} học sinh)`;

        paneHtml = `
          <div class="asg-summary-card">
            <h3 style="margin:0 0 4px;">Tóm tắt thông tin đề bài</h3>
            <div><b>Tên bài:</b> ${esc(wState.title)}</div>
            <div><b>Phân loại:</b> ${esc(wState.kind)} · ${esc(subjectName(wState.subject))} · Lớp ${esc(wState.grade)} ${wState.topic ? `· Chủ đề: ${esc(wState.topic)}` : ""}</div>
            <div><b>Số lượng câu hỏi:</b> ${wState.questions.length} câu ${wState.questionCount ? `(hiển thị ${wState.questionCount} câu)` : ""}</div>
            <div><b>Thời gian làm bài:</b> ${wState.duration} phút</div>
            <div><b>Thời gian mở &amp; Hạn nộp:</b> Từ ${esc(wState.start.replace("T", " "))} đến ${esc(wState.due.replace("T", " "))}</div>
            <div><b>Làm lại:</b> ${wState.allowRetry ? `Cho phép (tối đa ${wState.maxAttempts} lần)` : "Không cho làm lại"}</div>
            <div><b>Xem đáp án &amp; kết quả:</b> ${wState.showAnswers ? "Cho xem đáp án/lời giải" : "Ẩn đáp án"} · ${policyMap[wState.resultPolicy]}</div>
            <div><b>Đối tượng nhận bài:</b> ${esc(targetLabel)}</div>
            ${wState.shuffle ? `<div><b>Tùy chọn nâng cao:</b> Có trộn thứ tự câu hỏi</div>` : ""}
            ${wState.password ? `<div><b>Mật khẩu truy cập:</b> ${esc(wState.password)}</div>` : ""}
          </div>`;
      }

      dlg.innerHTML = `
        <div class="dialog-head">
          <h2 id="asg-dialog-title">${isEdit ? "Chỉnh sửa bài" : "Tạo bài mới"}</h2>
          <button class="dialog-x" data-close type="button" aria-label="Đóng">×</button>
        </div>
        <div class="dialog-body">
          <div class="asg-stepper">
            ${stepsLabel.map((lb, i) => `<div class="asg-step ${wState.step === i + 1 ? "is-active" : wState.step > i + 1 ? "is-done" : ""}">${lb}</div>`).join("")}
          </div>
          ${errHtml}
          ${paneHtml}
        </div>
        <div class="dialog-foot" style="justify-content:space-between;">
          <div>
            ${wState.step > 1 ? `<button class="btn" id="w-prev" type="button">← Quay lại</button>` : ""}
          </div>
          <div style="display:flex;gap:8px;">
            ${wState.step < 4 ? `<button class="btn btn-primary" id="w-next" type="button">Tiếp tục →</button>` : ""}
            ${
              wState.step === 4
                ? `
              <button class="btn" id="w-save-draft" type="button">Lưu nháp</button>
              <button class="btn btn-primary" id="w-save-publish" type="button">Lưu và giao</button>
            `
                : ""
            }
            <button class="btn" data-close type="button">Đóng</button>
          </div>
        </div>
      `;

      bindWizardEvents();
      if (!dlg.open) dlg.showModal();
    };

    const bindWizardEvents = () => {
      if (wState.step === 1) {
        dlg.querySelector("#w-title").addEventListener("input", (e) => {
          wState.title = e.target.value;
        });
        dlg.querySelector("#w-kind").addEventListener("change", (e) => {
          wState.kind = e.target.value;
        });
        dlg.querySelector("#w-subject").addEventListener("change", (e) => {
          wState.subject = e.target.value;
        });
        dlg.querySelector("#w-grade").addEventListener("change", (e) => {
          wState.grade = e.target.value;
        });
        dlg.querySelector("#w-topic").addEventListener("input", (e) => {
          wState.topic = e.target.value;
        });
        dlg.querySelector("#w-desc").addEventListener("input", (e) => {
          wState.description = e.target.value;
        });
      }

      if (wState.step === 2) {
        dlg.querySelector("#w-btn-qb")?.addEventListener("click", () => {
          const existingIds = new Set(wState.questions.map((q) => q.id));
          const pool = QUESTIONS.filter(
            (q) => !q.deleted && q.subject === wState.subject,
          );
          subDlg.innerHTML = `
            <div class="dialog-head">
              <h2>Chọn câu hỏi từ Ngân hàng (${esc(subjectName(wState.subject))})</h2>
              <button class="dialog-x" data-sub-close type="button">×</button>
            </div>
            <div class="dialog-body">
              <input class="input" id="pick-qb-search" placeholder="Lọc nhanh câu hỏi..." style="margin-bottom:10px;width:100%;">
              <div class="asg-picker-list" id="pick-qb-list">
                ${
                  pool
                    .map(
                      (q) => `
                  <label class="asg-picker-row" data-pick-text="${esc((q.q + " " + (q.topic || "")).toLowerCase())}">
                    <input type="checkbox" value="${esc(q.id)}" ${existingIds.has(q.id) ? "checked" : ""}>
                    <div>
                      <div><b>${esc(q.q)}</b></div>
                      <div class="muted" style="font-size:12px;">Lớp ${q.grade} · ${esc(q.topic || "")} · ${esc(q.level)}</div>
                    </div>
                  </label>`,
                    )
                    .join("") ||
                  `<p class="muted">Không có câu hỏi nào thuộc môn này.</p>`
                }
              </div>
            </div>
            <div class="dialog-foot">
              <button class="btn btn-primary" id="pick-qb-apply" type="button">Cập nhật vào đề</button>
              <button class="btn" data-sub-close type="button">Hủy</button>
            </div>`;
          subDlg
            .querySelector("#pick-qb-search")
            .addEventListener("input", (e) => {
              const kw = e.target.value.trim().toLowerCase();
              subDlg.querySelectorAll("[data-pick-text]").forEach((row) => {
                row.hidden = kw && !row.dataset.pickText.includes(kw);
              });
            });
          subDlg
            .querySelector("#pick-qb-apply")
            .addEventListener("click", () => {
              const picked = [
                ...subDlg.querySelectorAll("#pick-qb-list input:checked"),
              ].map((i) => i.value);
              const keptCustom = wState.questions.filter(
                (q) => !pool.some((p) => p.id === q.id),
              );
              const fromBank = picked
                .map((id) => QUESTIONS.find((q) => q.id === id))
                .filter(Boolean)
                .map((q) => ({ ...q }));
              wState.questions = [...keptCustom, ...fromBank];
              subDlg.close();
              renderWizard();
            });
          subDlg.showModal();
        });

        dlg.querySelector("#w-btn-ref")?.addEventListener("click", () => {
          subDlg.innerHTML = `
            <div class="dialog-head">
              <h2>Thêm câu hỏi từ Tài liệu tham khảo</h2>
              <button class="dialog-x" data-sub-close type="button">×</button>
            </div>
            <div class="dialog-body" style="display:grid;gap:10px;">
              ${SAMPLE_REFS.map(
                (r) => `
                <div style="border:1px solid var(--border,#e2e8f0);padding:10px;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
                  <div>
                    <div><b>${esc(r.title)}</b> (${esc(subjectName(r.subject))})</div>
                    <div class="muted" style="font-size:12px;">${esc(r.excerpt)}</div>
                  </div>
                  <button class="btn btn-sm btn-primary" data-use-ref="${r.id}" type="button">Chèn câu hỏi</button>
                </div>`,
              ).join("")}
            </div>
            <div class="dialog-foot"><button class="btn" data-sub-close type="button">Đóng</button></div>`;
          subDlg.querySelectorAll("[data-use-ref]").forEach((b) => {
            b.addEventListener("click", () => {
              const ref = SAMPLE_REFS.find((r) => r.id === b.dataset.useRef);
              if (!ref) return;
              wState.questions.push({
                id: `q_ref_${Date.now()}`,
                q: `[Theo ${ref.title}] ${ref.excerpt}`,
                type: "Tự luận",
                level: "Thông hiểu",
                topic: wState.topic || ref.title,
                answer:
                  "Học sinh trình bày đầy đủ các ý chính theo tài liệu tham khảo.",
              });
              subDlg.close();
              renderWizard();
              toast("Đã thêm câu hỏi từ tài liệu tham khảo.");
            });
          });
          subDlg.showModal();
        });

        dlg.querySelector("#w-btn-manual")?.addEventListener("click", () => {
          subDlg.innerHTML = `
            <div class="dialog-head">
              <h2>Nhập câu hỏi thủ công vào đề</h2>
              <button class="dialog-x" data-sub-close type="button">×</button>
            </div>
            <div class="dialog-body" style="display:grid;gap:10px;">
              <label>Nội dung câu hỏi *<textarea class="input" id="mq-text" rows="2"></textarea></label>
              <label>Dạng câu
                <select class="select" id="mq-type">
                  <option value="Trắc nghiệm">Trắc nghiệm</option>
                  <option value="Tự luận">Tự luận</option>
                </select>
              </label>
              <div id="mq-opts">
                ${[0, 1, 2, 3].map((i) => `<div style="display:flex;gap:6px;margin-bottom:6px;"><input type="radio" name="mq-cor" value="${i}" ${i === 0 ? "checked" : ""}><input class="input grow" data-mq-opt="${i}" placeholder="Phương án ${String.fromCharCode(65 + i)}"></div>`).join("")}
              </div>
            </div>
            <div class="dialog-foot">
              <button class="btn btn-primary" id="mq-save" type="button">Thêm vào đề</button>
              <button class="btn" data-sub-close type="button">Hủy</button>
            </div>`;
          subDlg.querySelector("#mq-type").addEventListener("change", (e) => {
            subDlg.querySelector("#mq-opts").hidden =
              e.target.value !== "Trắc nghiệm";
          });
          subDlg.querySelector("#mq-save").addEventListener("click", () => {
            const text = subDlg.querySelector("#mq-text").value.trim();
            if (!text) return toast("Vui lòng nhập nội dung câu hỏi.");
            const tp = subDlg.querySelector("#mq-type").value;
            const opts = [...subDlg.querySelectorAll("[data-mq-opt]")].map(
              (i) => i.value.trim(),
            );
            const cor = +(
              subDlg.querySelector("input[name='mq-cor']:checked")?.value || 0
            );
            wState.questions.push({
              id: `q_man_${Date.now()}`,
              q: text,
              type: tp,
              level: "Thông hiểu",
              topic: wState.topic || "Tổng hợp",
              options: tp === "Trắc nghiệm" ? opts : undefined,
              correct: tp === "Trắc nghiệm" ? cor : undefined,
              answer:
                tp === "Tự luận" ? "Giáo viên chấm trực tiếp." : undefined,
            });
            subDlg.close();
            renderWizard();
          });
          subDlg.showModal();
        });

        dlg
          .querySelector("#w-btn-preview-all")
          ?.addEventListener("click", () => {
            subDlg.innerHTML = `
            <div class="dialog-head">
              <h2>Xem trước toàn đề: ${esc(wState.title || "Đề chưa đặt tên")}</h2>
              <button class="dialog-x" data-sub-close type="button">×</button>
            </div>
            <div class="dialog-body">
              <p class="muted">${esc(subjectName(wState.subject))} · Lớp ${esc(wState.grade)} · Thời gian: ${wState.duration} phút · Tổng số: ${wState.questions.length} câu</p>
              ${wState.description ? `<p><i>${esc(wState.description)}</i></p>` : ""}
              <hr>
              ${
                wState.questions
                  .map(
                    (q, i) => `
                <div style="margin-bottom:14px;">
                  <div><b>Câu ${i + 1}:</b> ${esc(q.q)}</div>
                  ${q.options ? `<ul style="margin:6px 0 0 18px;">${q.options.map((o, oi) => `<li style="${oi === q.correct ? "color:#059669;font-weight:600;" : ""}">${String.fromCharCode(65 + oi)}. ${esc(o)}</li>`).join("")}</ul>` : `<div class="muted" style="font-size:13px;margin-top:4px;">Đáp án: ${esc(q.answer || "")}</div>`}
                </div>`,
                  )
                  .join("") ||
                `<p class="muted">Đề hiện chưa có câu hỏi nào.</p>`
              }
            </div>
            <div class="dialog-foot"><button class="btn" data-sub-close type="button">Đóng xem trước</button></div>`;
            subDlg.showModal();
          });

        dlg.querySelectorAll("[data-q-up]").forEach((b) => {
          b.addEventListener("click", () => {
            const idx = +b.dataset.qUp;
            if (idx <= 0) return;
            [wState.questions[idx - 1], wState.questions[idx]] = [
              wState.questions[idx],
              wState.questions[idx - 1],
            ];
            renderWizard();
          });
        });
        dlg.querySelectorAll("[data-q-down]").forEach((b) => {
          b.addEventListener("click", () => {
            const idx = +b.dataset.qDown;
            if (idx >= wState.questions.length - 1) return;
            [wState.questions[idx + 1], wState.questions[idx]] = [
              wState.questions[idx],
              wState.questions[idx + 1],
            ];
            renderWizard();
          });
        });
        dlg.querySelectorAll("[data-q-del]").forEach((b) => {
          b.addEventListener("click", () => {
            wState.questions.splice(+b.dataset.qDel, 1);
            renderWizard();
          });
        });
        dlg.querySelectorAll("[data-q-edit]").forEach((b) => {
          b.addEventListener("click", () => {
            const idx = +b.dataset.qEdit;
            const item = wState.questions[idx];
            const newText = prompt("Chỉnh sửa nội dung câu hỏi:", item.q);
            if (newText !== null && newText.trim()) {
              item.q = newText.trim();
              renderWizard();
            }
          });
        });

        let dragIdx = null;
        dlg.querySelectorAll(".asg-q-item[draggable='true']").forEach((el) => {
          el.addEventListener("dragstart", () => {
            dragIdx = +el.dataset.qIdx;
            el.classList.add("is-dragging");
          });
          el.addEventListener("dragend", () => {
            el.classList.remove("is-dragging");
          });
          el.addEventListener("dragover", (e) => e.preventDefault());
          el.addEventListener("drop", (e) => {
            e.preventDefault();
            const dropIdx = +el.dataset.qIdx;
            if (dragIdx === null || dragIdx === dropIdx) return;
            const [moved] = wState.questions.splice(dragIdx, 1);
            wState.questions.splice(dropIdx, 0, moved);
            renderWizard();
          });
        });
      }

      if (wState.step === 3) {
        dlg.querySelector("#w-qcount").addEventListener("input", (e) => {
          wState.questionCount = e.target.value;
        });
        dlg.querySelector("#w-duration").addEventListener("input", (e) => {
          wState.duration = +e.target.value;
        });
        dlg.querySelector("#w-start").addEventListener("change", (e) => {
          wState.start = e.target.value;
        });
        dlg.querySelector("#w-due").addEventListener("change", (e) => {
          wState.due = e.target.value;
        });
        dlg.querySelector("#w-retry").addEventListener("change", (e) => {
          wState.allowRetry = e.target.value === "yes";
          dlg.querySelector("#w-max-attempts").disabled = !wState.allowRetry;
        });
        dlg.querySelector("#w-max-attempts").addEventListener("input", (e) => {
          wState.maxAttempts = +e.target.value;
        });
        dlg
          .querySelector("#w-result-policy")
          .addEventListener("change", (e) => {
            wState.resultPolicy = e.target.value;
          });
        dlg.querySelector("#w-show-ans").addEventListener("change", (e) => {
          wState.showAnswers = e.target.checked;
        });
        dlg.querySelector("#w-shuffle").addEventListener("change", (e) => {
          wState.shuffle = e.target.checked;
        });
        dlg.querySelector("#w-password").addEventListener("input", (e) => {
          wState.password = e.target.value;
        });

        dlg.querySelectorAll("input[name='w-target-type']").forEach((r) => {
          r.addEventListener("change", (e) => {
            wState.targetType = e.target.value;
            renderWizard();
          });
        });
        dlg.querySelectorAll("input[name='w-classes']").forEach((c) => {
          c.addEventListener("change", () => {
            wState.classIds = [
              ...dlg.querySelectorAll("input[name='w-classes']:checked"),
            ].map((i) => i.value);
          });
        });
        dlg.querySelectorAll("input[name='w-students']").forEach((s) => {
          s.addEventListener("change", () => {
            wState.studentIds = [
              ...dlg.querySelectorAll("input[name='w-students']:checked"),
            ].map((i) => i.value);
          });
        });
      }

      dlg.querySelector("#w-prev")?.addEventListener("click", () => {
        wState.step = Math.max(1, wState.step - 1);
        renderWizard();
      });

      dlg.querySelector("#w-next")?.addEventListener("click", () => {
        const errs = validateStep(wState.step);
        if (errs.length) return renderWizard(errs);
        wState.step = Math.min(4, wState.step + 1);
        renderWizard();
      });

      const finalizeWizard = (asDraft) => {
        const allErrs = [
          ...validateStep(1),
          ...validateStep(2),
          ...(asDraft ? [] : validateStep(3)),
        ];
        if (allErrs.length) return renderWizard(allErrs);

        const resolvedClassIds =
          wState.targetType === "class"
            ? wState.classIds
            : [
                ...new Set(
                  wState.studentIds
                    .map(
                      (sid) =>
                        JOINED.find((j) => j.studentId === sid)?.s.classId,
                    )
                    .filter(Boolean),
                ),
              ];

        const instructionsText =
          wState.description.trim() ||
          wState.questions.map((q, i) => `Câu ${i + 1}: ${q.q}`).join("\n");

        let targetAsg = editAsg;
        if (!targetAsg) {
          targetAsg = createAssignment({
            title: wState.title.trim(),
            instructions: instructionsText,
            classIds: resolvedClassIds.length
              ? resolvedClassIds
              : CLASSES[0]?.id
                ? [CLASSES[0].id]
                : ["10A1"],
            subject: wState.subject,
            kind: wState.kind,
            due: wState.due,
          });
        }

        if (targetAsg) {
          Object.assign(targetAsg, {
            title: wState.title.trim(),
            kind: wState.kind,
            subject: wState.subject,
            grade: Number(wState.grade),
            topic: wState.topic.trim(),
            description: wState.description.trim(),
            instructions: instructionsText,
            questions: wState.questions,
            questionIds: wState.questions.map((q) => q.id),
            questionCount: wState.questionCount
              ? Number(wState.questionCount)
              : wState.questions.length,
            duration: Number(wState.duration),
            start: wState.start,
            due: wState.due,
            allowRetry: wState.allowRetry,
            maxAttempts: Number(wState.maxAttempts),
            showAnswers: wState.showAnswers,
            resultPolicy: wState.resultPolicy,
            targetType: wState.targetType,
            classIds: resolvedClassIds,
            studentIds: wState.studentIds,
            shuffle: wState.shuffle,
            password: wState.password.trim(),
            draft: asDraft,
            archived: false,
          });
          ASSIGNMENT_BY_ID[targetAsg.id] = targetAsg;
          persistAssignmentExt(targetAsg);
          refresh();
          dlg.close();
          toast(
            asDraft
              ? "Đã lưu bản nháp bài thành công."
              : `Đã lưu và giao bài (${getAssignmentPhase(targetAsg)}).`,
          );
        }
      };

      dlg
        .querySelector("#w-save-draft")
        ?.addEventListener("click", () => finalizeWizard(true));
      dlg
        .querySelector("#w-save-publish")
        ?.addEventListener("click", () => finalizeWizard(false));
    };

    renderWizard();
  }

  // =========================================================================
  // DB05: GIAO BÀI (CHO BÀI NHÁP HOẶC CHỌN BÀI CÓ SẴN — LỚP HOẶC HỌC SINH)
  // =========================================================================
  function openAssignModal(preselectedId = null) {
    const candidates = ASSIGNMENTS.filter((a) => !a.deleted && !a.archived);
    if (!candidates.length) return toast("Hiện chưa có bài nào để giao.");

    let selectedId =
      preselectedId || candidates.find((a) => a.draft)?.id || candidates[0].id;
    let targetMode = "class";
    let selectedClasses = new Set();
    let selectedStudents = new Set();
    let dueVal = toLocalDT(ASSIGNMENT_BY_ID[selectedId]?.due, "23:59");
    let startVal = toLocalDT(ASSIGNMENT_BY_ID[selectedId]?.start, "07:00");

    const renderAssignBody = (errMsg = "") => {
      const target = ASSIGNMENT_BY_ID[selectedId];
      const alreadyClasses = new Set(
        target && !target.draft ? target.classIds || [] : [],
      );
      const alreadyStudents = new Set(
        target && !target.draft ? target.studentIds || [] : [],
      );
      const qCount =
        target?.questions?.length || target?.questionIds?.length || 0;
      const hasContent = qCount > 0 || Boolean(target?.instructions?.trim());
      const stuList = getAllKnownStudents();

      const recipientSummary =
        targetMode === "class"
          ? selectedClasses.size
            ? `Lớp: ${[...selectedClasses].join(", ")}`
            : "Chưa chọn lớp"
          : selectedStudents.size
            ? `${selectedStudents.size} học sinh cụ thể`
            : "Chưa chọn học sinh";

      shell(
        "Giao bài cho lớp / học sinh",
        `
        ${errMsg ? `<div class="asg-err-box">${esc(errMsg)}</div>` : ""}
        <div style="display:grid;gap:12px;">
          <label>Chọn bài có sẵn / bản nháp để giao *
            <select class="select" id="ag-select">
              ${candidates.map((a) => `<option value="${esc(a.id)}" ${a.id === selectedId ? "selected" : ""}>${esc(a.title)} [${esc(getAssignmentPhase(a))}]</option>`).join("")}
            </select>
          </label>
          <div class="muted" style="font-size:13px;">
            Môn: <b>${esc(subjectName(target.subject))}</b> · Số câu hỏi: <b>${qCount}</b> · Đã giao trước đó: <b>${alreadyClasses.size ? [...alreadyClasses].join(", ") : "Chưa giao"}</b>
          </div>
          <div>
            <div style="display:flex;gap:16px;margin-bottom:8px;">
              <label><input type="radio" name="ag-mode" value="class" ${targetMode === "class" ? "checked" : ""}> Chọn theo lớp</label>
              <label><input type="radio" name="ag-mode" value="student" ${targetMode === "student" ? "checked" : ""}> Chọn học sinh cụ thể</label>
            </div>
            ${
              targetMode === "class"
                ? `<div style="display:flex;gap:12px;flex-wrap:wrap;">
                  ${activeClasses()
                    .map((c) => {
                      const dup = alreadyClasses.has(c.id);
                      return `<label class="check" style="${dup ? "opacity:0.55;" : ""}">
                      <input type="checkbox" name="ag-cls" value="${esc(c.id)}" ${selectedClasses.has(c.id) ? "checked" : ""} ${dup ? "disabled" : ""}>
                      ${esc(c.name)} ${dup ? "(Đã giao)" : ""}
                    </label>`;
                    })
                    .join("")}
                </div>`
                : `<div class="asg-picker-list" style="max-height:150px;">
                  ${
                    stuList
                      .map((s) => {
                        const dup =
                          alreadyStudents.has(s.id) ||
                          alreadyClasses.has(s.classId);
                        return `<label class="check" style="${dup ? "opacity:0.55;" : ""}">
                      <input type="checkbox" name="ag-stu" value="${esc(s.id)}" ${selectedStudents.has(s.id) ? "checked" : ""} ${dup ? "disabled" : ""}>
                      ${esc(s.name)} (${esc(s.classId)}) ${dup ? "(Đã giao)" : ""}
                    </label>`;
                      })
                      .join("") ||
                    `<span class="muted">Chưa có danh sách học sinh.</span>`
                  }
                </div>`
            }
          </div>
          <div class="asg-grid-2">
            <label>Thời gian bắt đầu *<input class="input" type="datetime-local" id="ag-start" value="${esc(startVal)}"></label>
            <label>Hạn nộp bài *<input class="input" type="datetime-local" id="ag-due" value="${esc(dueVal)}"></label>
          </div>
          <div class="asg-summary-card">
            <b>Xác nhận giao bài:</b>
            <div>• Bài giao: <b>${esc(target.title)}</b> (${hasContent ? "Đủ điều kiện nội dung" : "Thiếu câu hỏi/nội dung"})</div>
            <div>• Người nhận mới: <b>${esc(recipientSummary)}</b></div>
            <div>• Hạn nộp: <b>${esc(dueVal.replace("T", " "))}</b></div>
          </div>
        </div>
      `,
        `<button class="btn btn-primary" id="ag-confirm" type="button">Xác nhận giao bài</button>`,
      );

      dlg.querySelector("#ag-select").addEventListener("change", (e) => {
        selectedId = e.target.value;
        selectedClasses.clear();
        selectedStudents.clear();
        dueVal = toLocalDT(ASSIGNMENT_BY_ID[selectedId]?.due, "23:59");
        startVal = toLocalDT(ASSIGNMENT_BY_ID[selectedId]?.start, "07:00");
        renderAssignBody();
      });
      dlg.querySelectorAll("input[name='ag-mode']").forEach((r) => {
        r.addEventListener("change", (e) => {
          targetMode = e.target.value;
          renderAssignBody();
        });
      });
      dlg.querySelectorAll("input[name='ag-cls']").forEach((chk) => {
        chk.addEventListener("change", () => {
          chk.checked
            ? selectedClasses.add(chk.value)
            : selectedClasses.delete(chk.value);
          renderAssignBody();
        });
      });
      dlg.querySelectorAll("input[name='ag-stu']").forEach((chk) => {
        chk.addEventListener("change", () => {
          chk.checked
            ? selectedStudents.add(chk.value)
            : selectedStudents.delete(chk.value);
          renderAssignBody();
        });
      });
      dlg.querySelector("#ag-start").addEventListener("change", (e) => {
        startVal = e.target.value;
        renderAssignBody();
      });
      dlg.querySelector("#ag-due").addEventListener("change", (e) => {
        dueVal = e.target.value;
        renderAssignBody();
      });

      dlg.querySelector("#ag-confirm").addEventListener("click", () => {
        if (!hasContent)
          return renderAssignBody(
            "Điều kiện không đạt: Bài chưa có câu hỏi hoặc nội dung đề bài.",
          );
        if (targetMode === "class" && !selectedClasses.size)
          return renderAssignBody(
            "Vui lòng chọn ít nhất một lớp chưa được giao.",
          );
        if (targetMode === "student" && !selectedStudents.size)
          return renderAssignBody(
            "Vui lòng chọn ít nhất một học sinh chưa được giao.",
          );
        if (!dueVal || dueVal <= startVal)
          return renderAssignBody(
            "Hạn nộp không hợp lệ (phải sau thời gian bắt đầu).",
          );

        const newClasses =
          targetMode === "class"
            ? [...selectedClasses]
            : [
                ...new Set(
                  [...selectedStudents]
                    .map(
                      (sid) =>
                        JOINED.find((j) => j.studentId === sid)?.s.classId,
                    )
                    .filter(Boolean),
                ),
              ];

        const mergedClasses = target.draft
          ? newClasses
          : [...new Set([...(target.classIds || []), ...newClasses])];

        const mergedStudents = target.draft
          ? [...selectedStudents]
          : [...new Set([...(target.studentIds || []), ...selectedStudents])];

        Object.assign(target, {
          classIds: mergedClasses,
          studentIds: mergedStudents,
          start: startVal,
          due: dueVal,
          draft: false,
          archived: false,
        });
        persistAssignmentExt(target);
        refresh();
        const newPhase = getAssignmentPhase(target);
        dlg.close();
        toast(`Đã giao bài thành công! Trạng thái cập nhật: ${newPhase}.`);
      });
    };

    renderAssignBody();
  }

  // =========================================================================
  // DB01: XEM CHI TIẾT BÀI GIAO & DANH SÁCH HỌC SINH ĐÃ NỘP / CHƯA NỘP / QUÁ HẠN
  // =========================================================================
  function detail(id) {
    current = ASSIGNMENT_BY_ID[id];
    if (!current) return;

    const isPastDue = current.due && new Date(current.due) < new Date(DEMO_NOW);
    let rawRows = JOINED.filter((r) => r.assignmentId === id);

    // Nếu bài mới tạo chưa có bản ghi trong JOINED, hiển thị danh sách học sinh thuộc lớp được giao
    if (
      !rawRows.length &&
      (current.classIds?.length || current.studentIds?.length)
    ) {
      const targetStuSet = current.studentIds?.length
        ? new Set(current.studentIds)
        : null;
      const targetClsSet = new Set(current.classIds || []);
      rawRows = getAllKnownStudents()
        .filter((s) =>
          targetStuSet ? targetStuSet.has(s.id) : targetClsSet.has(s.classId),
        )
        .map((s) => ({
          assignmentId: id,
          studentId: s.id,
          s: { name: s.name, classId: s.classId },
          submitted: false,
          graded: false,
          score: null,
        }));
    }

    const rows = rawRows.map((r) => {
      let statusKey = "submitted";
      let statusLabel = r.graded ? "Đã chấm" : "Đã nộp";
      let badgeCls = "";
      if (!r.submitted) {
        if (isPastDue) {
          statusKey = "overdue";
          statusLabel = "Quá hạn";
          badgeCls = "badge-danger";
        } else {
          statusKey = "pending";
          statusLabel = "Chưa nộp";
          badgeCls = "badge-warning";
        }
      }
      return { ...r, statusKey, statusLabel, badgeCls };
    });

    const st = assignmentStats(current);
    const totalExpected = rows.length || st.expected;
    const totalSubmitted = rows.filter((r) => r.submitted).length;
    const pct = totalExpected
      ? Math.round((totalSubmitted / totalExpected) * 100)
      : 0;
    const unsubmittedList = rows.filter((r) => !r.submitted);

    shell(
      current.title,
      `<p>${esc(subjectName(current.subject))} · ${esc(current.kind)} · Lớp <b>${esc((current.classIds || []).join(", "))}</b> · Hạn ${current.due ? fmtDate(current.due) : "Chưa đặt"}</p>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;background:var(--surface-2,#f8fafc);padding:10px 12px;border-radius:8px;margin-bottom:12px;">
        <div>Hoàn thành: <b>${totalSubmitted}/${totalExpected} học sinh (${pct}%)</b> · Chờ chấm: <b>${st.pending}</b></div>
        ${unsubmittedList.length ? `<button class="btn btn-sm" id="asg-remind-btn" type="button">🔔 Nhắc học sinh chưa nộp (${unsubmittedList.length})</button>` : `<span class="muted">Tất cả học sinh đã nộp bài</span>`}
      </div>
      <div class="asg-work">${esc(current.instructions || "Chưa có dữ liệu nội dung đề bài.").replace(/\n/g, "<br>")}</div>
      <div class="tabs" style="margin-top:12px;">
        <button class="is-active" data-roster="all" type="button">Tất cả (${rows.length})</button>
        <button data-roster="submitted" type="button">Đã nộp (${rows.filter((r) => r.statusKey === "submitted").length})</button>
        <button data-roster="pending" type="button">Chưa nộp (${rows.filter((r) => r.statusKey === "pending").length})</button>
        <button data-roster="overdue" type="button">Quá hạn (${rows.filter((r) => r.statusKey === "overdue").length})</button>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Học sinh</th><th>Lớp</th><th>Trạng thái</th><th>Điểm</th><th></th></tr></thead>
          <tbody>
            ${
              rows
                .map(
                  (r) => `
              <tr data-status-key="${r.statusKey}">
                <td>${esc(r.s.name)}</td>
                <td>${esc(r.s.classId)}</td>
                <td><span class="badge ${r.badgeCls}">${esc(r.statusLabel)}</span></td>
                <td>${fmtScore(r.score)}</td>
                <td>${r.submitted ? `<button class="btn btn-sm" data-work="${esc(r.studentId)}">Mở bài</button>` : ""}</td>
              </tr>`,
                )
                .join("") ||
              `<tr><td colspan="5">Chưa có lượt giao bài.</td></tr>`
            }
          </tbody>
        </table>
      </div>`,
      st.pending
        ? `<button class="btn btn-primary" data-grade="${esc(id)}">Chấm bài chờ (${st.pending})</button>`
        : "",
    );

    dlg.querySelector("#asg-remind-btn")?.addEventListener("click", () => {
      const names = unsubmittedList.map((r) => r.s.name).join(", ");
      toast(
        `Đã gửi thông báo nhắc nộp bài tới ${unsubmittedList.length} học sinh: ${names}`,
      );
    });
  }

  function work(id, studentId) {
    current = ASSIGNMENT_BY_ID[id];
    const row = JOINED.find(
      (r) => r.assignmentId === id && r.studentId === studentId && r.submitted,
    );
    if (!row) return;
    const answers = row.answers ?? [];
    let content = row.response ? esc(row.response).replace(/\n/g, "<br>") : "";
    if (answers.length) {
      content += answers
        .map((a) => {
          const q = QUESTIONS.find((q) => q.id === a.questionId);
          return `<p><b>${esc(q?.q || a.questionId)}</b><br>Trả lời: ${esc(a.response ?? "Chưa có dữ liệu")}</p>`;
        })
        .join("");
    }
    shell(
      `Bài làm: ${row.s.name}`,
      `<p>${esc(current.title)} · Lớp ${esc(row.s.classId)}</p><div class="asg-work">${content || "Chưa có dữ liệu nội dung bài làm. Dữ liệu mẫu chỉ lưu trạng thái nộp và điểm tổng."}</div>
      <form id="asg-grade" data-student="${esc(studentId)}" class="asg-form">
      <label>Điểm (0–10)<input class="input" name="score" type="number" min="0" max="10" step="0.1" required value="${row.score ?? ""}"></label>
      <label>Nhận xét bài làm<textarea class="input" name="comment" rows="3" maxlength="2000">${esc(row.comment ?? "")}</textarea></label>
      ${content ? "" : '<p class="muted">Chỉ lưu điểm khi giáo viên đã đối chiếu bài làm ngoài hệ thống.</p>'}</form>`,
      `<button class="btn" data-detail="${esc(id)}">Danh sách nộp bài</button><button class="btn btn-primary" type="submit" form="asg-grade">Lưu điểm và tiếp tục</button>`,
    );
  }

  function grade(id) {
    const next = JOINED.find(
      (r) => r.assignmentId === id && r.submitted && !r.graded,
    );
    if (next) work(id, next.studentId);
    else {
      detail(id);
      toast("Đã chấm hết bài chờ.");
    }
  }

  root.addEventListener("click", (e) => {
    if (e.target.closest("[data-sub-close]")) {
      subDlg.close();
      return;
    }

    const b = e.target.closest("button");
    if (b) {
      if (b.id === "asg-add") {
        openWizard(null, []);
        return;
      }
      if (b.id === "asg-assign") {
        openAssignModal(null);
        return;
      }
      if (b.hasAttribute("data-close")) {
        dlg.close();
        return;
      }
      if (b.dataset.detail) {
        detail(b.dataset.detail);
        return;
      }
      if (b.dataset.grade) {
        grade(b.dataset.grade);
        return;
      }
      if (b.dataset.work) {
        work(current.id, b.dataset.work);
        return;
      }
      if (b.dataset.assignId) {
        openAssignModal(b.dataset.assignId);
        return;
      }
      if (b.dataset.editAsg) {
        const asg = ASSIGNMENT_BY_ID[b.dataset.editAsg];
        if (asg) openWizard(asg, []);
        return;
      }
      if (b.dataset.cloneAsg) {
        const orig = ASSIGNMENT_BY_ID[b.dataset.cloneAsg];
        if (!orig) return;
        const copy = createAssignment({
          title: `${orig.title} (Bản sao)`,
          instructions: orig.instructions || "",
          classIds: orig.classIds ? [...orig.classIds] : ["10A1"],
          subject: orig.subject,
          kind: orig.kind,
          due: orig.due || toISO(DEMO_NOW),
        });
        if (copy) {
          Object.assign(copy, {
            ...orig,
            id: copy.id,
            title: `${orig.title} (Bản sao)`,
            questions: orig.questions
              ? orig.questions.map((q) => ({ ...q }))
              : [],
            questionIds: orig.questionIds ? [...orig.questionIds] : [],
            draft: true,
            archived: false,
          });
          ASSIGNMENT_BY_ID[copy.id] = copy;
          persistAssignmentExt(copy);
          refresh();
          toast("Đã nhân bản đề sang mục Bản nháp.");
        }
        return;
      }
      if (b.dataset.delAsg) {
        const asg = ASSIGNMENT_BY_ID[b.dataset.delAsg];
        if (!asg) return;
        const st = assignmentStats(asg);
        if (st.submitted > 0) {
          if (
            !confirm(
              `Cảnh báo: Bài "${asg.title}" đã có ${st.submitted} học sinh nộp bài nên không thể xóa vĩnh viễn.\nBạn có muốn chuyển bài sang trạng thái LƯU TRỮ không?`,
            )
          )
            return;
          asg.archived = true;
          persistAssignmentExt(asg);
          refresh();
          toast("Đã chuyển bài sang mục Đã lưu trữ.");
        } else {
          if (!confirm(`Bạn có chắc chắn muốn xóa bài "${asg.title}" không?`))
            return;
          asg.deleted = true;
          const idx = ASSIGNMENTS.findIndex((x) => x.id === asg.id);
          if (idx >= 0) ASSIGNMENTS.splice(idx, 1);
          delete ASSIGNMENT_BY_ID[asg.id];
          removeAssignmentExt(asg.id);
          refresh();
          toast("Đã xóa bài.");
        }
        return;
      }
      if (b.dataset.roster) {
        const filterKey = b.dataset.roster;
        dlg.querySelectorAll("[data-status-key]").forEach((tr) => {
          tr.hidden = filterKey !== "all" && tr.dataset.statusKey !== filterKey;
        });
        dlg
          .querySelectorAll("[data-roster]")
          .forEach((x) => x.classList.toggle("is-active", x === b));
        return;
      }
      return;
    }

    const row = e.target.closest("tr[data-row-detail]");
    if (row) detail(row.dataset.rowDetail);
  });

  dlg.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.reportValidity()) return;
    const values = new FormData(f);
    if (f.id === "asg-grade") {
      const row = JOINED.find(
        (r) =>
          r.assignmentId === current.id && r.studentId === f.dataset.student,
      );
      if (
        saveGrade(
          row,
          Number(values.get("score")),
          values.get("comment").trim(),
        )
      ) {
        refresh();
        grade(current.id);
      }
    }
  });

  if (preset?.open === "create") {
    openWizard(null, preset.questionIds || []);
  } else if (preset?.assignmentId) {
    if (preset.open === "grade") grade(preset.assignmentId);
    else if (preset.open === "submission")
      work(preset.assignmentId, preset.studentId);
    else detail(preset.assignmentId);
  }

  return () => {
    if (subDlg.open) subDlg.close();
    subDlg.remove();
    if (dlg.open) dlg.close();
    dlg.remove();
  };
}

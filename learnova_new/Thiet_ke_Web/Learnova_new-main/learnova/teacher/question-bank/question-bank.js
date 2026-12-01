import {
  QUESTIONS,
  SUBJECTS,
  ASSIGNMENTS,
  JOINED,
  subjectName,
  phaseOf,
} from "../../assets/js/data.js";
import { esc } from "../../assets/js/learning.js";

const PER_PAGE = 8;
const LV = {
  "Nhận biết": "lv-nhan",
  "Thông hiểu": "lv-thong",
  "Vận dụng": "lv-van",
};
const LV_ORDER = { "Nhận biết": 1, "Thông hiểu": 2, "Vận dụng": 3 };
const FAV_KEY = "learnova.favQuestions";
const QB_STORE_KEY = "learnova.qb.questions";
const TAX_STORE_KEY = "learnova.qb.taxonomy";
const FILTER_SESSION_KEY = "learnova.qb.filters";
const SAVED_FILTERS_KEY = "learnova.qb.savedFilters";
const ASG_PRESET_KEY = "learnova.asg.preset";
const ASG_EXT_KEY = "learnova.asg.ext";

const DEFAULT_TAG_COLORS = [
  "#2563eb",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#dc2626",
  "#0891b2",
];

function toast(msg) {
  if (window.Learnova?.toast) window.Learnova.toast(msg);
  else alert(msg);
}

function injectStyles() {
  if (document.getElementById("qb-ext-styles")) return;
  const st = document.createElement("style");
  st.id = "qb-ext-styles";
  st.textContent = `
    .qb-bar { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:12px; }
    .qb-bar .qb-tabs { margin-bottom:0; }
    .qb-actions { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
    .qb-saved-filters { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px; font-size:13px; }
    .qb-filter-chip { display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:999px; background:var(--surface-2, #f1f5f9); border:1px solid var(--border, #e2e8f0); cursor:pointer; }
    .qb-filter-chip button { border:none; background:none; cursor:pointer; color:#64748b; font-weight:700; padding:0 2px; }
    .qb-tag { display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:600; color:#fff; margin:2px 4px 0 0; }
    .qb-tag button { border:none; background:none; color:#fff; cursor:pointer; font-weight:700; padding:0 2px; }
    .qb-preview-actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:16px; padding-top:12px; border-top:1px solid var(--border, #e2e8f0); }
    .qb-dialog { max-width:920px; width:95vw; }
    .qb-form-grid { display:grid; grid-template-columns:1.25fr 1fr; gap:20px; align-items:start; }
    @media (max-width: 820px) { .qb-form-grid { grid-template-columns:1fr; } }
    .qb-form-col { display:flex; flex-direction:column; gap:10px; }
    .qb-row-2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
    .qb-live-card { background:var(--surface-2, #f8fafc); border:1px solid var(--border, #e2e8f0); border-radius:12px; padding:16px; position:sticky; top:0; }
    .qb-opt-row { display:flex; align-items:center; gap:8px; margin-bottom:6px; }
    .qb-err-box { background:#fef2f2; color:#b91c1c; border:1px solid #fecaca; padding:10px 12px; border-radius:8px; font-size:13px; }
    .qb-tax-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
    @media (max-width: 680px) { .qb-tax-grid { grid-template-columns:1fr; } }
    .qb-tax-list { list-style:none; padding:0; margin:10px 0 0; display:flex; flex-direction:column; gap:6px; max-height:280px; overflow:auto; }
    .qb-tax-list li { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 10px; border:1px solid var(--border, #e2e8f0); border-radius:8px; font-size:13px; }
    .qb-q-img { max-width:100%; max-height:160px; border-radius:8px; margin-top:8px; border:1px solid var(--border, #e2e8f0); display:block; }
  `;
  document.head.appendChild(st);
}

function hydrateQuestions() {
  QUESTIONS.forEach((q, idx) => {
    if (!q.owner) q.owner = "Thư viện chung";
    if (!Array.isArray(q.tags)) q.tags = [];
    if (typeof q.createdAt !== "number") q.createdAt = idx + 1;
  });
  try {
    const saved = JSON.parse(localStorage.getItem(QB_STORE_KEY) || "[]");
    saved.forEach((item) => {
      const idx = QUESTIONS.findIndex((q) => q.id === item.id);
      if (idx >= 0) Object.assign(QUESTIONS[idx], item);
      else QUESTIONS.push(item);
    });
  } catch {}
}

function persistQuestionChange(qObj) {
  try {
    const saved = JSON.parse(localStorage.getItem(QB_STORE_KEY) || "[]");
    const idx = saved.findIndex((x) => x.id === qObj.id);
    if (idx >= 0) saved[idx] = qObj;
    else saved.push(qObj);
    localStorage.setItem(QB_STORE_KEY, JSON.stringify(saved));
  } catch {}
}

function removePersistedQuestion(id) {
  try {
    const saved = JSON.parse(localStorage.getItem(QB_STORE_KEY) || "[]");
    localStorage.setItem(
      QB_STORE_KEY,
      JSON.stringify(saved.filter((x) => x.id !== id)),
    );
  } catch {}
}

// Kiểm tra câu hỏi có nằm trong bài đã giao hay không (kể cả dữ liệu mẫu & bài mới tạo)
function isQuestionUsedInAssignedWork(qId) {
  let extMap = {};
  try {
    extMap = JSON.parse(localStorage.getItem(ASG_EXT_KEY) || "{}");
  } catch {}
  return ASSIGNMENTS.some((a) => {
    const ext = extMap[a.id] || {};
    if (ext.draft === true || a.draft === true) return false;
    const ph = phaseOf(a);
    if (ph === "Bản nháp") return false;
    const ids = new Set([
      ...(ext.questionIds || []),
      ...(a.questionIds || []),
      ...(ext.questions || a.questions || []).map((x) => x.id),
    ]);
    if (ids.has(qId)) return true;
    return JOINED.some(
      (r) =>
        r.assignmentId === a.id &&
        (r.answers || []).some((ans) => ans.questionId === qId),
    );
  });
}

export function init(root) {
  injectStyles();
  hydrateQuestions();

  const $ = (s) => root.querySelector(s);

  let sessionState = {};
  try {
    sessionState = JSON.parse(
      sessionStorage.getItem(FILTER_SESSION_KEY) || "{}",
    );
  } catch {}

  let page = sessionState.page || 1;
  let selected = sessionState.selected || null;
  let tab = sessionState.tab || "all";
  const checkedIds = new Set();

  // Đồng bộ giao diện Tab theo phiên đã lưu (NH03)
  root
    .querySelectorAll("#qb-tabs button")
    .forEach((x) => x.classList.toggle("is-active", x.dataset.tab === tab));

  let favs = new Set();
  try {
    favs = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]"));
  } catch {}
  const saveFavs = () => {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify([...favs]));
    } catch {}
  };

  let taxonomy = { topics: [], tagColors: {} };
  try {
    const rawTax = JSON.parse(localStorage.getItem(TAX_STORE_KEY) || "null");
    if (rawTax)
      taxonomy = {
        topics: rawTax.topics || [],
        tagColors: rawTax.tagColors || {},
      };
  } catch {}
  const saveTaxonomy = () => {
    try {
      localStorage.setItem(TAX_STORE_KEY, JSON.stringify(taxonomy));
    } catch {}
  };

  const getTagColor = (tag) => {
    if (taxonomy.tagColors[tag]) return taxonomy.tagColors[tag];
    let hash = 0;
    for (let i = 0; i < tag.length; i++)
      hash = tag.charCodeAt(i) + ((hash << 5) - hash);
    return DEFAULT_TAG_COLORS[Math.abs(hash) % DEFAULT_TAG_COLORS.length];
  };

  let savedFilters = [];
  try {
    savedFilters = JSON.parse(localStorage.getItem(SAVED_FILTERS_KEY) || "[]");
  } catch {}
  const persistSavedFilters = () => {
    try {
      localStorage.setItem(SAVED_FILTERS_KEY, JSON.stringify(savedFilters));
    } catch {}
  };

  $("#qb-subject").insertAdjacentHTML(
    "beforeend",
    SUBJECTS.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join(
      "",
    ),
  );
  $("#qb-grade").insertAdjacentHTML(
    "beforeend",
    [1, 2, 3, 4, 5]
      .map((g) => `<option value="${g}">Lớp ${g}</option>`)
      .join(""),
  );

  if (sessionState.search) $("#qb-search").value = sessionState.search;
  if (sessionState.subject) $("#qb-subject").value = sessionState.subject;
  if (sessionState.grade) $("#qb-grade").value = sessionState.grade;
  if (sessionState.level) $("#qb-level").value = sessionState.level;
  if (sessionState.sort) $("#qb-sort").value = sessionState.sort;

  function syncTopicDropdown(preserveValue = true) {
    const sub = $("#qb-subject").value;
    const grd = $("#qb-grade").value;
    const prev = preserveValue
      ? $("#qb-topic").value || sessionState.topic || ""
      : "";
    const activeQs = QUESTIONS.filter((x) => !x.deleted);
    const topicSet = new Set();

    activeQs.forEach((x) => {
      if (
        (!sub || x.subject === sub) &&
        (!grd || String(x.grade) === grd) &&
        x.topic
      ) {
        topicSet.add(x.topic);
      }
    });
    taxonomy.topics.forEach((t) => {
      if (
        (!t.subject || !sub || t.subject === sub) &&
        (!t.grade || !grd || String(t.grade) === String(grd))
      ) {
        topicSet.add(t.name);
      }
    });

    const topics = [...topicSet].sort((a, b) => a.localeCompare(b, "vi"));
    $("#qb-topic").innerHTML =
      `<option value="">Chủ đề: Tất cả</option>` +
      topics
        .map((t) => `<option value="${esc(t)}">${esc(t)}</option>`)
        .join("");
    if (prev && topics.includes(prev)) $("#qb-topic").value = prev;
    sessionState.topic = "";
  }
  syncTopicDropdown(true);

  function saveSession() {
    try {
      sessionStorage.setItem(
        FILTER_SESSION_KEY,
        JSON.stringify({
          tab,
          page,
          selected,
          search: $("#qb-search").value,
          subject: $("#qb-subject").value,
          grade: $("#qb-grade").value,
          topic: $("#qb-topic").value,
          level: $("#qb-level").value,
          sort: $("#qb-sort").value,
        }),
      );
    } catch {}
  }

  function updateTabCounts() {
    const active = QUESTIONS.filter((x) => !x.deleted);
    $("#qb-n-all").textContent = active.length;
    $("#qb-n-mine").textContent = active.filter(
      (x) => x.owner === "Của tôi",
    ).length;
    $("#qb-n-fav").textContent = active.filter((x) => favs.has(x.id)).length;
  }

  function hasActiveFilters() {
    return Boolean(
      $("#qb-search").value.trim() ||
      $("#qb-subject").value ||
      $("#qb-grade").value ||
      $("#qb-topic").value ||
      $("#qb-level").value,
    );
  }

  const list = () => {
    const q = $("#qb-search").value.trim().toLowerCase();
    const sub = $("#qb-subject").value;
    const g = $("#qb-grade").value;
    const top = $("#qb-topic").value;
    const l = $("#qb-level").value;
    const sortBy = $("#qb-sort").value;

    const filtered = QUESTIONS.filter((x) => {
      if (x.deleted) return false;
      if (tab === "mine" && x.owner !== "Của tôi") return false;
      if (tab === "fav" && !favs.has(x.id)) return false;
      if (sub && x.subject !== sub) return false;
      if (g && String(x.grade) !== g) return false;
      if (top && x.topic !== top) return false;
      if (l && x.level !== l) return false;
      if (q) {
        const matchQ = x.q.toLowerCase().includes(q);
        const matchTopic = (x.topic || "").toLowerCase().includes(q);
        const matchTags = (x.tags || []).some((t) =>
          t.toLowerCase().includes(q),
        );
        if (!matchQ && !matchTopic && !matchTags) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "level")
        return (LV_ORDER[a.level] || 9) - (LV_ORDER[b.level] || 9);
      if (sortBy === "topic")
        return (a.topic || "").localeCompare(b.topic || "", "vi");
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  };

  function updateSelectedBadge() {
    $("#qb-selected-count").textContent = checkedIds.size;
    $("#qb-build-exam").disabled = checkedIds.size === 0;
  }

  function renderSavedFilters() {
    const box = $("#qb-saved-filters");
    if (!savedFilters.length) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    box.hidden = false;
    box.innerHTML =
      `<span class="muted">Bộ lọc đã lưu:</span>` +
      savedFilters
        .map(
          (f, idx) => `
      <span class="qb-filter-chip" data-apply-filter="${idx}">
        <span>${esc(f.name)}</span>
        <button type="button" data-del-filter="${idx}" title="Xóa bộ lọc này">&times;</button>
      </span>
    `,
        )
        .join("");
  }

  function render() {
    updateTabCounts();
    $("#qb-clear-filter").hidden = !hasActiveFilters();

    const data = list();
    $("#qb-found").textContent = `Tìm thấy ${data.length} câu`;

    const pages = Math.max(1, Math.ceil(data.length / PER_PAGE));
    page = Math.min(page, pages);
    const start = (page - 1) * PER_PAGE;
    const slice = data.slice(start, start + PER_PAGE);

    $("#qb-body").innerHTML =
      slice
        .map((x) => {
          const tagsHtml = (x.tags || [])
            .map(
              (t) =>
                `<span class="qb-tag" style="background:${getTagColor(t)}">${esc(t)}</span>`,
            )
            .join("");
          const isMine = x.owner === "Của tôi";
          return `
        <tr data-q="${esc(x.id)}" class="${selected === x.id ? "is-selected" : ""}">
          <td><input type="checkbox" class="qb-row-check" data-check="${esc(x.id)}" ${checkedIds.has(x.id) ? "checked" : ""}></td>
          <td><div>${esc(x.q)}${x.image ? ' <span title="Có hình ảnh đính kèm">🖼️</span>' : ""}</div></td>
          <td>${esc(subjectName(x.subject))}</td>
          <td>Lớp ${esc(x.grade)}</td>
          <td><div>${esc(x.topic || "Chưa phân loại")}</div>${tagsHtml ? `<div>${tagsHtml}</div>` : ""}</td>
          <td><span class="badge ${LV[x.level] || ""}">${esc(x.level)}</span></td>
          <td><span class="badge badge-neutral">${esc(x.type)}</span></td>
          <td><span class="badge ${isMine ? "" : "badge-neutral"}">${esc(x.owner)}</span></td>
        </tr>`;
        })
        .join("") ||
      `<tr><td colspan="8" class="muted" style="text-align:center;padding:32px">Không tìm thấy kết quả</td></tr>`;

    const checkAll = $("#qb-check-all");
    if (checkAll) {
      checkAll.checked =
        slice.length > 0 && slice.every((x) => checkedIds.has(x.id));
    }

    $("#qb-range").textContent = data.length
      ? `Hiển thị ${start + 1}–${start + slice.length} / ${data.length} câu hỏi`
      : "";
    $("#qb-pages").innerHTML = Array.from(
      { length: pages },
      (_, i) =>
        `<button data-p="${i + 1}" class="${i + 1 === page ? "is-active" : ""}">${i + 1}</button>`,
    ).join("");
    updateSelectedBadge();
    saveSession();
  }

  function renderPreview() {
    const x = QUESTIONS.find((q) => q.id === selected && !q.deleted);
    if (!x) {
      $("#qb-preview").innerHTML =
        `<h2 class="card-title">Xem trước câu hỏi</h2><p class="card-sub">Chọn một câu hỏi trong bảng để xem chi tiết, chỉnh sửa hoặc xóa.</p>`;
      return;
    }
    const tagsHtml = (x.tags || [])
      .map(
        (t) =>
          `<span class="qb-tag" style="background:${getTagColor(t)}">${esc(t)}</span>`,
      )
      .join("");
    let answerBlock = "";
    if (x.options && x.options.length) {
      answerBlock = `<ul class="qb-opts">${x.options.map((o, i) => `<li class="${i === x.correct ? "is-correct" : ""}">${esc(o)}</li>`).join("")}</ul>`;
    } else {
      answerBlock = `<p class="card-sub" style="margin-top:12px"><b>Đáp án / tiêu chí:</b> ${esc(x.answer || "Chưa cập nhật")}</p>`;
    }

    $("#qb-preview").innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <h2 class="card-title" style="margin:0;">Xem trước câu hỏi</h2>
        <span class="badge ${x.owner === "Của tôi" ? "" : "badge-neutral"}">${esc(x.owner)}</span>
      </div>
      <p style="margin-top:12px;font-weight:600">${esc(x.q)}</p>
      ${x.image ? `<img class="qb-q-img" src="${esc(x.image)}" alt="Hình minh họa câu hỏi">` : ""}
      ${answerBlock}
      ${x.explanation ? `<div style="margin-top:12px;padding:10px;border-radius:8px;background:var(--surface-2,#f8fafc);font-size:13px;"><b>Lời giải:</b> ${esc(x.explanation)}</div>` : ""}
      <dl style="margin:16px 0 0;display:grid;gap:10px">
        <div><dt class="muted">Môn · Khối</dt><dd style="margin:2px 0 0;font-weight:500">${esc(subjectName(x.subject))} · Lớp ${esc(x.grade)}</dd></div>
        <div><dt class="muted">Chủ đề</dt><dd style="margin:2px 0 0;font-weight:500">${esc(x.topic || "Chưa phân loại")}</dd></div>
        ${tagsHtml ? `<div><dt class="muted">Nhãn phân loại</dt><dd style="margin:4px 0 0">${tagsHtml}</dd></div>` : ""}
        <div><dt class="muted">Mức độ · Dạng</dt><dd style="margin:2px 0 0;font-weight:500">${esc(x.level)} · ${esc(x.type)}</dd></div>
      </dl>
      <div class="qb-preview-actions">
        <button class="btn qb-fav" data-fav="${esc(x.id)}" type="button">${favs.has(x.id) ? "★ Bỏ yêu thích" : "☆ Yêu thích"}</button>
        <button class="btn" data-edit="${esc(x.id)}" type="button">Sửa</button>
        <button class="btn" data-clone="${esc(x.id)}" type="button" title="Nhân bản câu hỏi">Nhân bản</button>
        <button class="btn" data-delete="${esc(x.id)}" type="button" style="color:#dc2626;">Xóa</button>
      </div>`;
  }

  const dlg = document.createElement("dialog");
  dlg.className = "dialog qb-dialog";
  root.append(dlg);

  function openQuestionModal(editItem = null) {
    const isEdit = Boolean(editItem);
    const state = {
      id: editItem?.id || "",
      q: editItem?.q || "",
      type: editItem?.type || "Trắc nghiệm",
      subject:
        editItem?.subject ||
        $("#qb-subject").value ||
        SUBJECTS[0]?.id ||
        "math",
      grade: String(editItem?.grade || $("#qb-grade").value || "1"),
      topic: editItem?.topic || "",
      level: editItem?.level || "Nhận biết",
      options: editItem?.options ? [...editItem.options] : ["", "", "", ""],
      correct: typeof editItem?.correct === "number" ? editItem.correct : 0,
      answer: editItem?.answer || "",
      explanation: editItem?.explanation || "",
      image: editItem?.image || "",
      tags: editItem?.tags ? [...editItem.tags] : [],
    };

    const getAvailableTopics = (sub, grd) => {
      const set = new Set();
      QUESTIONS.filter(
        (x) =>
          !x.deleted &&
          x.subject === sub &&
          String(x.grade) === String(grd) &&
          x.topic,
      ).forEach((x) => set.add(x.topic));
      taxonomy.topics
        .filter(
          (t) =>
            (!t.subject || t.subject === sub) &&
            (!t.grade || String(t.grade) === String(grd)),
        )
        .forEach((t) => set.add(t.name));
      if (state.topic) set.add(state.topic);
      return [...set];
    };

    dlg.innerHTML = `
      <div class="dialog-head">
        <h2>${isEdit ? "Chỉnh sửa câu hỏi" : "Tạo câu hỏi mới"}</h2>
        <button class="dialog-x" data-close type="button" aria-label="Đóng">×</button>
      </div>
      <div class="dialog-body">
        <div class="qb-form-grid">
          <form id="qb-modal-form" class="qb-form-col" novalidate>
            <div id="qbf-err" class="qb-err-box" hidden></div>
            <div class="qb-row-2">
              <label>Môn học *
                <select class="select" name="subject" id="qbf-sub">
                  ${SUBJECTS.map((s) => `<option value="${s.id}" ${s.id === state.subject ? "selected" : ""}>${esc(s.name)}</option>`).join("")}
                </select>
              </label>
              <label>Khối lớp *
                <select class="select" name="grade" id="qbf-grd">
                  ${[1, 2, 3, 4, 5].map((g) => `<option value="${g}" ${String(g) === state.grade ? "selected" : ""}>Lớp ${g}</option>`).join("")}
                </select>
              </label>
            </div>
            <div class="qb-row-2">
              <label>Chủ đề *
                <input class="input" name="topic" id="qbf-top" list="qbf-topic-datalist" value="${esc(state.topic)}" placeholder="Chọn hoặc nhập chủ đề mới...">
                <datalist id="qbf-topic-datalist"></datalist>
              </label>
              <label>Mức độ *
                <select class="select" name="level" id="qbf-lvl">
                  ${["Nhận biết", "Thông hiểu", "Vận dụng"].map((lv) => `<option value="${lv}" ${lv === state.level ? "selected" : ""}>${lv}</option>`).join("")}
                </select>
              </label>
            </div>
            <div>
              <label style="display:block;margin-bottom:4px;">Nhãn phân loại (gắn / đổi / xóa)</label>
              <div style="display:flex;gap:8px;">
                <input class="input grow" id="qbf-tag-in" type="text" placeholder="Nhập nhãn (VD: Ôn tập HK1) rồi bấm Gắn...">
                <button class="btn" id="qbf-tag-btn" type="button">Gắn nhãn</button>
              </div>
              <div id="qbf-tags-box" style="margin-top:6px;"></div>
            </div>
            <label>Dạng câu hỏi *
              <select class="select" name="type" id="qbf-type">
                ${["Trắc nghiệm", "Đúng - Sai", "Điền đáp án", "Tự luận"].map((tp) => `<option value="${tp}" ${tp === state.type ? "selected" : ""}>${tp}</option>`).join("")}
              </select>
            </label>
            <label>Nội dung câu hỏi *
              <textarea class="input" name="q" id="qbf-q" rows="3" placeholder="Nhập nội dung câu hỏi...">${esc(state.q)}</textarea>
            </label>
            <label>Đính kèm hình ảnh (tùy chọn)
              <div style="display:flex;gap:8px;align-items:center;">
                <input class="input grow" id="qbf-img-file" type="file" accept="image/*">
                <button class="btn" id="qbf-img-clear" type="button" ${state.image ? "" : "hidden"}>Xóa ảnh</button>
              </div>
            </label>
            <div id="qbf-ans-area"></div>
            <label>Lời giải chi tiết (tùy chọn)
              <textarea class="input" name="explanation" id="qbf-exp" rows="2" placeholder="Nhập lời giải hoặc hướng dẫn chấm...">${esc(state.explanation)}</textarea>
            </label>
          </form>

          <div class="qb-live-card">
            <h3 style="margin:0 0 8px;font-size:15px;">Thẻ xem trước trước khi lưu</h3>
            <div id="qbf-live-box"></div>
          </div>
        </div>
      </div>
      <div class="dialog-foot">
        <button class="btn btn-primary" type="submit" form="qb-modal-form">${isEdit ? "Cập nhật câu hỏi" : "Lưu câu hỏi"}</button>
        <button class="btn" data-close type="button">Hủy</button>
      </div>
    `;

    const refreshTopicSuggestions = () => {
      const opts = getAvailableTopics(state.subject, state.grade);
      dlg.querySelector("#qbf-topic-datalist").innerHTML = opts
        .map((t) => `<option value="${esc(t)}">`)
        .join("");
    };

    const renderFormTags = () => {
      dlg.querySelector("#qbf-tags-box").innerHTML =
        state.tags
          .map(
            (t, i) => `
        <span class="qb-tag" style="background:${getTagColor(t)}">${esc(t)} <button type="button" data-rm-tag="${i}">&times;</button></span>
      `,
          )
          .join("") ||
        `<span class="muted" style="font-size:12px;">Chưa gắn nhãn nào.</span>`;
    };

    const renderAnswerInputs = () => {
      const area = dlg.querySelector("#qbf-ans-area");
      if (state.type === "Trắc nghiệm") {
        area.innerHTML =
          `<label style="display:block;margin-bottom:6px;">Các phương án &amp; chọn đáp án đúng *</label>` +
          [0, 1, 2, 3]
            .map(
              (i) => `
            <div class="qb-opt-row">
              <input type="radio" name="qbf-correct" value="${i}" ${state.correct === i ? "checked" : ""} title="Chọn làm đáp án đúng">
              <input class="input grow" data-opt="${i}" value="${esc(state.options[i] || "")}" placeholder="Phương án ${String.fromCharCode(65 + i)}">
            </div>`,
            )
            .join("");
      } else if (state.type === "Đúng - Sai") {
        state.options = ["Đúng", "Sai"];
        if (state.correct !== 0 && state.correct !== 1) state.correct = 0;
        area.innerHTML = `<label style="display:block;margin-bottom:6px;">Chọn đáp án đúng *</label>
          <div style="display:flex;gap:16px;">
            <label><input type="radio" name="qbf-correct" value="0" ${state.correct === 0 ? "checked" : ""}> Đúng</label>
            <label><input type="radio" name="qbf-correct" value="1" ${state.correct === 1 ? "checked" : ""}> Sai</label>
          </div>`;
      } else if (state.type === "Điền đáp án") {
        area.innerHTML = `<label>Đáp án chính xác *
          <input class="input" id="qbf-answer-text" value="${esc(state.answer)}" placeholder="Nhập đáp án ngắn gọn học sinh cần điền...">
        </label>`;
      } else {
        area.innerHTML = `<label>Đáp án mẫu / Tiêu chí chấm tự luận *
          <textarea class="input" id="qbf-answer-text" rows="2" placeholder="Nhập gợi ý chấm điểm...">${esc(state.answer)}</textarea>
        </label>`;
      }
    };

    const renderLivePreview = () => {
      const box = dlg.querySelector("#qbf-live-box");
      const tagsHtml = state.tags
        .map(
          (t) =>
            `<span class="qb-tag" style="background:${getTagColor(t)}">${esc(t)}</span>`,
        )
        .join("");
      let ansHtml = "";
      if (state.type === "Trắc nghiệm" || state.type === "Đúng - Sai") {
        ansHtml = `<ul class="qb-opts">${state.options.map((o, i) => `<li class="${i === state.correct ? "is-correct" : ""}">${esc(o || `(Phương án ${String.fromCharCode(65 + i)})`)}</li>`).join("")}</ul>`;
      } else {
        ansHtml = `<p class="card-sub" style="margin-top:10px;"><b>Đáp án:</b> ${esc(state.answer || "(Chưa nhập đáp án)")}</p>`;
      }
      box.innerHTML = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
          <span class="badge ${LV[state.level] || ""}">${esc(state.level)}</span>
          <span class="badge badge-neutral">${esc(state.type)}</span>
          <span class="badge badge-neutral">${esc(subjectName(state.subject))} · Lớp ${esc(state.grade)}</span>
        </div>
        <p style="font-weight:600;margin:6px 0;">${esc(state.q || "(Nội dung câu hỏi sẽ hiển thị tại đây)")}</p>
        ${state.image ? `<img class="qb-q-img" src="${esc(state.image)}" alt="Xem trước ảnh">` : ""}
        ${ansHtml}
        <p class="muted" style="font-size:12px;margin-top:10px;">Chủ đề: <b>${esc(state.topic || "Chưa chọn")}</b></p>
        ${tagsHtml ? `<div style="margin-top:4px;">${tagsHtml}</div>` : ""}
        ${state.explanation ? `<p style="font-size:12px;margin-top:8px;color:#334155;"><b>Lời giải:</b> ${esc(state.explanation)}</p>` : ""}
      `;
    };

    refreshTopicSuggestions();
    renderFormTags();
    renderAnswerInputs();
    renderLivePreview();

    dlg.querySelector("#qbf-sub").addEventListener("change", (e) => {
      state.subject = e.target.value;
      refreshTopicSuggestions();
      renderLivePreview();
    });
    dlg.querySelector("#qbf-grd").addEventListener("change", (e) => {
      state.grade = e.target.value;
      refreshTopicSuggestions();
      renderLivePreview();
    });
    dlg.querySelector("#qbf-top").addEventListener("input", (e) => {
      state.topic = e.target.value;
      renderLivePreview();
    });
    dlg.querySelector("#qbf-lvl").addEventListener("change", (e) => {
      state.level = e.target.value;
      renderLivePreview();
    });
    dlg.querySelector("#qbf-q").addEventListener("input", (e) => {
      state.q = e.target.value;
      renderLivePreview();
    });
    dlg.querySelector("#qbf-exp").addEventListener("input", (e) => {
      state.explanation = e.target.value;
      renderLivePreview();
    });
    dlg.querySelector("#qbf-type").addEventListener("change", (e) => {
      state.type = e.target.value;
      if (state.type === "Trắc nghiệm" && state.options.length < 4)
        state.options = ["", "", "", ""];
      renderAnswerInputs();
      renderLivePreview();
    });

    dlg.querySelector("#qbf-ans-area").addEventListener("input", (e) => {
      if (e.target.dataset.opt !== undefined)
        state.options[+e.target.dataset.opt] = e.target.value;
      if (e.target.id === "qbf-answer-text") state.answer = e.target.value;
      renderLivePreview();
    });
    dlg.querySelector("#qbf-ans-area").addEventListener("change", (e) => {
      if (e.target.name === "qbf-correct") {
        state.correct = +e.target.value;
        renderLivePreview();
      }
    });

    const addTag = () => {
      const inp = dlg.querySelector("#qbf-tag-in");
      const val = inp.value.trim();
      if (val && !state.tags.includes(val)) {
        state.tags.push(val);
        renderFormTags();
        renderLivePreview();
      }
      inp.value = "";
    };
    dlg.querySelector("#qbf-tag-btn").addEventListener("click", addTag);
    dlg.querySelector("#qbf-tag-in").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        addTag();
      }
    });
    dlg.querySelector("#qbf-tags-box").addEventListener("click", (e) => {
      const idx = e.target.dataset.rmTag;
      if (idx !== undefined) {
        state.tags.splice(+idx, 1);
        renderFormTags();
        renderLivePreview();
      }
    });

    dlg.querySelector("#qbf-img-file").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        state.image = reader.result;
        dlg.querySelector("#qbf-img-clear").hidden = false;
        renderLivePreview();
      };
      reader.readAsDataURL(file);
    });
    dlg.querySelector("#qbf-img-clear").addEventListener("click", () => {
      state.image = "";
      dlg.querySelector("#qbf-img-file").value = "";
      dlg.querySelector("#qbf-img-clear").hidden = true;
      renderLivePreview();
    });

    dlg.querySelector("#qb-modal-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const errBox = dlg.querySelector("#qbf-err");
      const errors = [];
      if (!state.q.trim()) errors.push("Vui lòng nhập nội dung câu hỏi.");
      if (!state.topic.trim()) errors.push("Vui lòng chọn hoặc nhập chủ đề.");
      if (state.type === "Trắc nghiệm") {
        if (state.options.some((o) => !o.trim()))
          errors.push("Vui lòng nhập đầy đủ cả 4 phương án trắc nghiệm.");
      } else if (state.type !== "Đúng - Sai") {
        if (!state.answer.trim())
          errors.push("Vui lòng nhập đáp án / tiêu chí chấm.");
      }

      if (errors.length) {
        errBox.hidden = false;
        errBox.innerHTML = errors.map((m) => `<div>• ${esc(m)}</div>`).join("");
        return;
      }

      try {
        const record = {
          id: isEdit ? state.id : `q_${Date.now()}`,
          q: state.q.trim(),
          type: state.type,
          subject: state.subject,
          grade: Number(state.grade),
          topic: state.topic.trim(),
          level: state.level,
          options:
            state.type === "Trắc nghiệm" || state.type === "Đúng - Sai"
              ? state.options.map((o) => o.trim())
              : undefined,
          correct:
            state.type === "Trắc nghiệm" || state.type === "Đúng - Sai"
              ? state.correct
              : undefined,
          answer:
            state.type === "Điền đáp án" || state.type === "Tự luận"
              ? state.answer.trim()
              : undefined,
          explanation: state.explanation.trim(),
          image: state.image || "",
          tags: state.tags,
          owner: editItem?.owner || "Của tôi",
          deleted: false,
          createdAt: editItem?.createdAt || Date.now(),
        };

        if (isEdit) {
          const idx = QUESTIONS.findIndex((x) => x.id === record.id);
          if (idx >= 0) Object.assign(QUESTIONS[idx], record);
        } else {
          QUESTIONS.unshift(record);
        }

        if (
          !taxonomy.topics.some(
            (t) => t.name === record.topic && t.subject === record.subject,
          )
        ) {
          taxonomy.topics.push({
            name: record.topic,
            subject: record.subject,
            grade: String(record.grade),
          });
          saveTaxonomy();
        }

        persistQuestionChange(record);
        selected = record.id;
        syncTopicDropdown(true);
        render();
        renderPreview();
        dlg.close();
        toast(
          isEdit
            ? "Đã cập nhật câu hỏi thành công!"
            : "Đã lưu câu hỏi mới vào mục Của tôi!",
        );
      } catch {
        toast("Lưu câu hỏi thất bại. Vui lòng thử lại.");
      }
    });

    dlg.showModal();
  }

  function openTaxonomyModal() {
    const renderTaxBody = () => {
      const activeQs = QUESTIONS.filter((x) => !x.deleted);
      const topicCounts = {};
      activeQs.forEach((x) => {
        if (x.topic) topicCounts[x.topic] = (topicCounts[x.topic] || 0) + 1;
      });
      taxonomy.topics.forEach((t) => {
        if (!(t.name in topicCounts)) topicCounts[t.name] = 0;
      });

      const allTags = new Set(Object.keys(taxonomy.tagColors));
      activeQs.forEach((x) => (x.tags || []).forEach((t) => allTags.add(t)));

      dlg.innerHTML = `
        <div class="dialog-head">
          <h2>Quản lý Chủ đề &amp; Nhãn cá nhân</h2>
          <button class="dialog-x" data-close type="button" aria-label="Đóng">×</button>
        </div>
        <div class="dialog-body">
          <div class="qb-tax-grid">
            <div>
              <h3 style="margin:0 0 8px;font-size:15px;">Danh mục Chủ đề (Thống kê số câu)</h3>
              <div style="display:flex;gap:6px;">
                <input class="input grow" id="tax-new-topic" placeholder="Tên chủ đề mới...">
                <button class="btn btn-primary" id="tax-add-topic" type="button">Thêm</button>
              </div>
              <ul class="qb-tax-list">
                ${
                  Object.entries(topicCounts)
                    .map(
                      ([name, count]) => `
                  <li>
                    <span><b>${esc(name)}</b> <span class="muted">(${count} câu)</span></span>
                    <span style="display:flex;gap:4px;">
                      <button class="btn btn-sm" data-rename-topic="${esc(name)}" type="button">Đổi tên</button>
                      <button class="btn btn-sm" data-del-topic="${esc(name)}" type="button" style="color:#dc2626;">Xóa</button>
                    </span>
                  </li>`,
                    )
                    .join("") || `<li class="muted">Chưa có chủ đề nào.</li>`
                }
              </ul>
            </div>

            <div>
              <h3 style="margin:0 0 8px;font-size:15px;">Danh mục Nhãn &amp; Màu nhãn</h3>
              <div style="display:flex;gap:6px;align-items:center;">
                <input class="input grow" id="tax-new-tag" placeholder="Tên nhãn mới...">
                <input type="color" id="tax-new-color" value="#2563eb" title="Chọn màu nhãn" style="height:36px;width:42px;border:none;background:none;cursor:pointer;">
                <button class="btn btn-primary" id="tax-add-tag" type="button">Thêm</button>
              </div>
              <ul class="qb-tax-list">
                ${
                  [...allTags]
                    .map(
                      (tag) => `
                  <li>
                    <span class="qb-tag" style="background:${getTagColor(tag)}">${esc(tag)}</span>
                    <span style="display:flex;gap:6px;align-items:center;">
                      <input type="color" data-color-tag="${esc(tag)}" value="${getTagColor(tag)}" style="height:26px;width:30px;border:none;background:none;cursor:pointer;">
                      <button class="btn btn-sm" data-del-tag="${esc(tag)}" type="button" style="color:#dc2626;">Xóa</button>
                    </span>
                  </li>`,
                    )
                    .join("") || `<li class="muted">Chưa có nhãn nào.</li>`
                }
              </ul>
            </div>
          </div>
        </div>
        <div class="dialog-foot">
          <button class="btn btn-primary" data-close type="button">Hoàn tất</button>
        </div>
      `;

      dlg.querySelector("#tax-add-topic").addEventListener("click", () => {
        const name = dlg.querySelector("#tax-new-topic").value.trim();
        if (!name) return;
        if (!taxonomy.topics.some((t) => t.name === name)) {
          taxonomy.topics.push({
            name,
            subject: $("#qb-subject").value || "",
            grade: $("#qb-grade").value || "",
          });
          saveTaxonomy();
          syncTopicDropdown(true);
          renderTaxBody();
          toast("Đã thêm chủ đề mới.");
        }
      });

      dlg.querySelectorAll("[data-rename-topic]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const oldName = btn.dataset.renameTopic;
          const newName = prompt("Nhập tên chủ đề mới:", oldName)?.trim();
          if (!newName || newName === oldName) return;
          taxonomy.topics.forEach((t) => {
            if (t.name === oldName) t.name = newName;
          });
          QUESTIONS.forEach((q) => {
            if (q.topic === oldName) {
              q.topic = newName;
              persistQuestionChange(q);
            }
          });
          saveTaxonomy();
          syncTopicDropdown(true);
          render();
          renderPreview();
          renderTaxBody();
          toast("Đã đổi tên chủ đề.");
        });
      });

      dlg.querySelectorAll("[data-del-topic]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const name = btn.dataset.delTopic;
          if (!confirm(`Xóa chủ đề "${name}" khỏi danh mục?`)) return;
          taxonomy.topics = taxonomy.topics.filter((t) => t.name !== name);
          saveTaxonomy();
          syncTopicDropdown(true);
          renderTaxBody();
        });
      });

      dlg.querySelector("#tax-add-tag").addEventListener("click", () => {
        const name = dlg.querySelector("#tax-new-tag").value.trim();
        const color = dlg.querySelector("#tax-new-color").value;
        if (!name) return;
        taxonomy.tagColors[name] = color;
        saveTaxonomy();
        render();
        renderPreview();
        renderTaxBody();
        toast("Đã lưu nhãn và màu nhãn.");
      });

      dlg.querySelectorAll("[data-color-tag]").forEach((inp) => {
        inp.addEventListener("change", (e) => {
          taxonomy.tagColors[e.target.dataset.colorTag] = e.target.value;
          saveTaxonomy();
          render();
          renderPreview();
          renderTaxBody();
        });
      });

      dlg.querySelectorAll("[data-del-tag]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tag = btn.dataset.delTag;
          delete taxonomy.tagColors[tag];
          QUESTIONS.forEach((q) => {
            if (q.tags?.includes(tag)) {
              q.tags = q.tags.filter((t) => t !== tag);
              persistQuestionChange(q);
            }
          });
          saveTaxonomy();
          render();
          renderPreview();
          renderTaxBody();
        });
      });
    };

    renderTaxBody();
    dlg.showModal();
  }

  function openBulkImportModal() {
    dlg.innerHTML = `
      <div class="dialog-head">
        <h2>Nhập nhiều câu hỏi cùng lúc</h2>
        <button class="dialog-x" data-close type="button" aria-label="Đóng">×</button>
      </div>
      <div class="dialog-body qb-form-col">
        <p class="muted" style="margin:0;">Mỗi dòng một câu theo định dạng: <code>Nội dung câu | Phương án A | Phương án B | Phương án C | Phương án D | Đáp án đúng (A/B/C/D) | Chủ đề | Mức độ</code></p>
        <div class="qb-row-2">
          <label>Môn mặc định
            <select class="select" id="bulk-sub">${SUBJECTS.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select>
          </label>
          <label>Khối mặc định
            <select class="select" id="bulk-grd">${[1, 2, 3, 4, 5].map((g) => `<option value="${g}">Lớp ${g}</option>`).join("")}</select>
          </label>
        </div>
        <textarea class="input" id="bulk-text" rows="7" placeholder="VD: 15 + 27 bằng bao nhiêu? | 32 | 42 | 52 | 41 | B | Phép cộng | Nhận biết"></textarea>
      </div>
      <div class="dialog-foot">
        <button class="btn btn-primary" id="bulk-submit" type="button">Nhập danh sách câu hỏi</button>
        <button class="btn" data-close type="button">Đóng</button>
      </div>
    `;
    dlg.querySelector("#bulk-submit").addEventListener("click", () => {
      const lines = dlg
        .querySelector("#bulk-text")
        .value.split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      if (!lines.length) return toast("Vui lòng nhập ít nhất 1 dòng câu hỏi.");
      const sub = dlg.querySelector("#bulk-sub").value;
      const grd = Number(dlg.querySelector("#bulk-grd").value);
      const ansMap = { A: 0, B: 1, C: 2, D: 3 };
      let added = 0;

      lines.forEach((line, idx) => {
        const parts = line.split("|").map((p) => p.trim());
        if (parts.length >= 6) {
          const rec = {
            id: `q_${Date.now()}_${idx}`,
            q: parts[0],
            options: [parts[1], parts[2], parts[3], parts[4]],
            correct: ansMap[(parts[5] || "A").toUpperCase()] ?? 0,
            topic: parts[6] || "Tổng hợp",
            level: ["Nhận biết", "Thông hiểu", "Vận dụng"].includes(parts[7])
              ? parts[7]
              : "Nhận biết",
            type: "Trắc nghiệm",
            subject: sub,
            grade: grd,
            owner: "Của tôi",
            tags: [],
            deleted: false,
            createdAt: Date.now() + idx,
          };
          QUESTIONS.unshift(rec);
          persistQuestionChange(rec);
          added++;
        }
      });

      if (!added)
        return toast(
          "Không dòng nào đúng định dạng. Vui lòng kiểm tra lại dấu phân cách '|'.",
        );
      syncTopicDropdown(true);
      render();
      dlg.close();
      toast(`Đã nhập thành công ${added} câu hỏi vào mục Của tôi!`);
    });
    dlg.showModal();
  }

  dlg.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) dlg.close();
  });

  $("#qb-subject").addEventListener("change", () => {
    syncTopicDropdown(false);
    page = 1;
    render();
  });
  $("#qb-grade").addEventListener("change", () => {
    syncTopicDropdown(false);
    page = 1;
    render();
  });
  ["#qb-search", "#qb-topic", "#qb-level", "#qb-sort"].forEach((s) => {
    $(s).addEventListener("input", () => {
      page = 1;
      render();
    });
  });

  $("#qb-clear-filter").addEventListener("click", () => {
    $("#qb-search").value = "";
    $("#qb-subject").value = "";
    $("#qb-grade").value = "";
    syncTopicDropdown(false);
    $("#qb-topic").value = "";
    $("#qb-level").value = "";
    page = 1;
    render();
  });

  $("#qb-save-filter").addEventListener("click", () => {
    const name = prompt(
      "Đặt tên cho bộ lọc thường dùng này (VD: Toán lớp 5 - Vận dụng):",
    )?.trim();
    if (!name) return;
    savedFilters.push({
      name,
      tab,
      search: $("#qb-search").value,
      subject: $("#qb-subject").value,
      grade: $("#qb-grade").value,
      topic: $("#qb-topic").value,
      level: $("#qb-level").value,
      sort: $("#qb-sort").value,
    });
    persistSavedFilters();
    renderSavedFilters();
    toast("Đã lưu bộ lọc thường dùng.");
  });

  $("#qb-saved-filters").addEventListener("click", (e) => {
    const delIdx = e.target.dataset.delFilter;
    if (delIdx !== undefined) {
      savedFilters.splice(+delIdx, 1);
      persistSavedFilters();
      renderSavedFilters();
      return;
    }
    const chip = e.target.closest("[data-apply-filter]");
    if (!chip) return;
    const f = savedFilters[+chip.dataset.applyFilter];
    if (!f) return;
    tab = f.tab || "all";
    root
      .querySelectorAll("#qb-tabs button")
      .forEach((x) => x.classList.toggle("is-active", x.dataset.tab === tab));
    $("#qb-search").value = f.search || "";
    $("#qb-subject").value = f.subject || "";
    $("#qb-grade").value = f.grade || "";
    syncTopicDropdown(false);
    $("#qb-topic").value = f.topic || "";
    $("#qb-level").value = f.level || "";
    $("#qb-sort").value = f.sort || "new";
    page = 1;
    render();
  });

  $("#qb-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b) return;
    tab = b.dataset.tab;
    page = 1;
    root
      .querySelectorAll("#qb-tabs button")
      .forEach((x) => x.classList.toggle("is-active", x === b));
    render();
  });

  $("#qb-body").addEventListener("click", (e) => {
    const chk = e.target.closest("[data-check]");
    if (chk) {
      e.stopPropagation();
      const id = chk.dataset.check;
      chk.checked ? checkedIds.add(id) : checkedIds.delete(id);
      updateSelectedBadge();
      const slice = list().slice((page - 1) * PER_PAGE, page * PER_PAGE);
      $("#qb-check-all").checked =
        slice.length > 0 && slice.every((x) => checkedIds.has(x.id));
      return;
    }
    const tr = e.target.closest("[data-q]");
    if (tr) {
      selected = tr.dataset.q;
      render();
      renderPreview();
    }
  });

  $("#qb-check-all").addEventListener("change", (e) => {
    const slice = list().slice((page - 1) * PER_PAGE, page * PER_PAGE);
    slice.forEach((x) =>
      e.target.checked ? checkedIds.add(x.id) : checkedIds.delete(x.id),
    );
    render();
  });

  // NH04 -> DB02: Đẩy các câu đã chọn sang form tạo đề ở trang Danh sách bài (giữ nguyên khung SPA)
  $("#qb-build-exam").addEventListener("click", (e) => {
    if (!checkedIds.size) return;
    try {
      sessionStorage.setItem(
        ASG_PRESET_KEY,
        JSON.stringify({
          open: "create",
          questionIds: [...checkedIds],
        }),
      );
    } catch {}
    const navLink = document.querySelector(
      'a[href*="assignments"], [data-page*="assignments"], [data-route*="assignments"], [data-nav*="assignments"]',
    );
    if (navLink) {
      navLink.click();
    } else if (window.Learnova?.navigate) {
      window.Learnova.navigate("assignments");
    } else if (window.Learnova?.go) {
      window.Learnova.go("assignments");
    } else if (window.location.hash.includes("question-bank")) {
      window.location.hash = window.location.hash.replace(
        "question-bank",
        "assignments",
      );
    } else {
      window.location.href =
        e.currentTarget.dataset.href || "../assignments/assignments.html";
    }
  });

  $("#qb-preview").addEventListener("click", (e) => {
    const favBtn = e.target.closest("[data-fav]");
    if (favBtn) {
      favs.has(favBtn.dataset.fav)
        ? favs.delete(favBtn.dataset.fav)
        : favs.add(favBtn.dataset.fav);
      saveFavs();
      render();
      renderPreview();
      return;
    }

    const editBtn = e.target.closest("[data-edit]");
    if (editBtn) {
      const item = QUESTIONS.find((q) => q.id === editBtn.dataset.edit);
      if (item) openQuestionModal(item);
      return;
    }

    const cloneBtn = e.target.closest("[data-clone]");
    if (cloneBtn) {
      const orig = QUESTIONS.find((q) => q.id === cloneBtn.dataset.clone);
      if (!orig) return;
      const copy = {
        ...orig,
        id: `q_${Date.now()}`,
        q: `${orig.q} (Bản sao)`,
        options: orig.options ? [...orig.options] : undefined,
        tags: orig.tags ? [...orig.tags] : [],
        owner: "Của tôi",
        deleted: false,
        createdAt: Date.now(),
      };
      QUESTIONS.unshift(copy);
      persistQuestionChange(copy);
      selected = copy.id;
      render();
      renderPreview();
      toast("Đã nhân bản câu hỏi vào mục Của tôi.");
      return;
    }

    const delBtn = e.target.closest("[data-delete]");
    if (delBtn) {
      const id = delBtn.dataset.delete;
      const item = QUESTIONS.find((q) => q.id === id);
      if (!item) return;

      const inAssigned = isQuestionUsedInAssignedWork(id);
      if (inAssigned) {
        if (
          !confirm(
            "Cảnh báo: Câu hỏi này đang nằm trong bài tập/đề kiểm tra đã giao nên hệ thống không cho xóa hẳn.\nBạn có muốn thực hiện XÓA MỀM (ẩn khỏi ngân hàng nhưng vẫn giữ dữ liệu trong bài đã giao) không?",
          )
        )
          return;
        item.deleted = true;
        persistQuestionChange(item);
        checkedIds.delete(id);
        if (selected === id) selected = null;
        render();
        renderPreview();
        toast("Đã xóa mềm câu hỏi (vẫn bảo toàn trong các bài đã giao).");
      } else {
        if (!confirm("Bạn có chắc chắn muốn xóa vĩnh viễn câu hỏi này không?"))
          return;
        const idx = QUESTIONS.findIndex((q) => q.id === id);
        if (idx >= 0) QUESTIONS.splice(idx, 1);
        removePersistedQuestion(id);
        favs.delete(id);
        saveFavs();
        checkedIds.delete(id);
        if (selected === id) selected = null;
        render();
        renderPreview();
        toast("Đã xóa câu hỏi.");
      }
    }
  });

  $("#qb-pages").addEventListener("click", (e) => {
    const b = e.target.closest("[data-p]");
    if (b) {
      page = +b.dataset.p;
      render();
    }
  });

  $("#qb-add").addEventListener("click", () => openQuestionModal(null));
  $("#qb-manage-tax").addEventListener("click", () => openTaxonomyModal());
  $("#qb-bulk-import").addEventListener("click", () => openBulkImportModal());

  renderSavedFilters();
  render();
  renderPreview();

  return () => {
    if (dlg.open) dlg.close();
    dlg.remove();
  };
}

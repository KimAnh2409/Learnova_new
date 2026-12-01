/* =========================================================
   Learnova – Tùy chọn cá nhân (lưu bằng localStorage)
   Đặt tại: assets/js/prefs.js
   - Import 1 lần ở file khởi động ứng dụng:  import "./prefs.js";
     (tự áp dụng cỡ chữ ngay khi tải trang, không cần mở trang Cài đặt)
   - Các trang khác đọc ngưỡng / bộ lọc mặc định bằng các hàm export bên dưới.
   ========================================================= */

export const SETTINGS_KEY = "learnova.settings";

export const NOTIFY_TYPES = [
  {
    key: "dueSoon",
    label: "Bài sắp đến hạn",
    desc: "Nhắc trước khi bài đã giao cho lớp đến hạn nộp.",
  },
  {
    key: "submitted",
    label: "Học sinh nộp bài",
    desc: "Báo khi có bài nộp mới cần xem hoặc chấm.",
  },
  {
    key: "overdue",
    label: "Bài quá hạn",
    desc: "Báo khi học sinh chưa nộp bài sau thời hạn.",
  },
  {
    key: "attention",
    label: "Học sinh cần quan tâm",
    desc: "Báo khi học sinh rơi vào tiêu chí thiết lập bên dưới.",
  },
  {
    key: "parentSent",
    label: "Kết quả gửi phụ huynh",
    desc: "Xác nhận sau mỗi lần gửi kết quả học tập cho phụ huynh.",
  },
  {
    key: "product",
    label: "Tin cập nhật Learnova",
    desc: "Tính năng mới và thông báo bảo trì hệ thống.",
  },
];

export const FONT_SIZES = [
  { value: "sm", label: "Nhỏ", base: 13.5 },
  { value: "md", label: "Vừa (mặc định)", base: 14.5 },
  { value: "lg", label: "Lớn", base: 16.5 },
  { value: "xl", label: "Rất lớn", base: 18 },
];

export const RANGE_OPTIONS = [
  { value: "all", label: "Tất cả thời gian" },
  { value: "7d", label: "7 ngày gần đây" },
  { value: "30d", label: "30 ngày gần đây" },
  { value: "term", label: "Học kỳ hiện tại" },
];

export const SORT_OPTIONS = [
  { value: "name", label: "Tên A → Z" },
  { value: "avg-asc", label: "Điểm trung bình thấp nhất trước" },
  { value: "overdue-desc", label: "Nhiều bài quá hạn nhất trước" },
];

export const ATTENTION_MODES = [
  { value: "any", label: "Thỏa một trong hai tiêu chí" },
  { value: "all", label: "Thỏa cả hai tiêu chí" },
];

export const DEFAULT_SETTINGS = Object.freeze({
  notifications: {
    dueSoon: true,
    submitted: true,
    overdue: true,
    attention: true,
    parentSent: true,
    product: false,
  },
  appearance: { fontSize: "md" },
  // Giá trị cố định trước đây: dưới 5 điểm và 2 bài quá hạn
  attention: { avgBelow: 5, overdueAtLeast: 2, mode: "any" },
  filters: { subject: "all", range: "all", sort: "name" },
});

const clone = (o) => JSON.parse(JSON.stringify(o));
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const oneOf = (v, list, fallback) =>
  list.some((o) => o.value === v) ? v : fallback;

/** Gộp dữ liệu đã lưu với mặc định và chuẩn hóa giá trị (chống dữ liệu hỏng). */
function normalize(saved) {
  const d = clone(DEFAULT_SETTINGS);
  const s = saved && typeof saved === "object" ? saved : {};
  for (const t of NOTIFY_TYPES) {
    if (typeof s.notifications?.[t.key] === "boolean")
      d.notifications[t.key] = s.notifications[t.key];
  }
  d.appearance.fontSize = oneOf(
    s.appearance?.fontSize,
    FONT_SIZES,
    d.appearance.fontSize,
  );
  const avg = Number(s.attention?.avgBelow);
  if (Number.isFinite(avg))
    d.attention.avgBelow = clamp(Math.round(avg * 10) / 10, 0, 10);
  const od = Number(s.attention?.overdueAtLeast);
  if (Number.isFinite(od))
    d.attention.overdueAtLeast = clamp(Math.round(od), 1, 20);
  d.attention.mode = oneOf(
    s.attention?.mode,
    ATTENTION_MODES,
    d.attention.mode,
  );
  if (typeof s.filters?.subject === "string" && s.filters.subject)
    d.filters.subject = s.filters.subject;
  d.filters.range = oneOf(s.filters?.range, RANGE_OPTIONS, d.filters.range);
  d.filters.sort = oneOf(s.filters?.sort, SORT_OPTIONS, d.filters.sort);
  return d;
}

export function getSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return normalize(raw ? JSON.parse(raw) : null);
  } catch {
    return normalize(null);
  }
}

/** Lưu + áp dụng ngay. Trả về true/false. Phát sự kiện "learnova:settings-changed". */
export function saveSettings(next) {
  const clean = normalize(next);
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(clean));
  } catch {
    return false;
  }
  applyAppearance(clean);
  document.dispatchEvent(
    new CustomEvent("learnova:settings-changed", { detail: clean }),
  );
  return true;
}

export function resetSettings() {
  try {
    localStorage.removeItem(SETTINGS_KEY);
  } catch {
    /* bỏ qua */
  }
  const d = clone(DEFAULT_SETTINGS);
  applyAppearance(d);
  document.dispatchEvent(
    new CustomEvent("learnova:settings-changed", { detail: d }),
  );
  return d;
}

export function applyAppearance(settings = getSettings()) {
  const size = settings.appearance.fontSize;
  const root = document.documentElement;
  if (size === "md") root.removeAttribute("data-font");
  else root.setAttribute("data-font", size);
}

/* ---------- API cho các trang khác (Tổng quan, Danh sách học sinh, Phân tích…) ---------- */

export const getAttentionCriteria = () => getSettings().attention;
export const getDefaultFilters = () => getSettings().filters;
export const isNotificationEnabled = (type) =>
  getSettings().notifications[type] !== false;

/**
 * Học sinh có thuộc diện "cần quan tâm" không?
 * @param {number} avg      điểm trung bình (thang 10)
 * @param {number} overdue  số bài quá hạn
 */
export function needsAttention(
  avg,
  overdue,
  criteria = getAttentionCriteria(),
) {
  const lowAvg = avg < criteria.avgBelow;
  const manyOverdue = overdue >= criteria.overdueAtLeast;
  return criteria.mode === "all"
    ? lowAvg && manyOverdue
    : lowAvg || manyOverdue;
}

// Áp dụng cỡ chữ ngay khi module được nạp
if (typeof document !== "undefined") applyAppearance();

/* Cùng một kết quả lọc cho bảng, thẻ thống kê và phân trang. */
export function classView(classes, students, { search = "", grade = "", status = "Đang hoạt động", page = 1, perPage = 8 } = {}) {
  const q = search.trim().toLocaleLowerCase("vi");
  const rows = classes.filter((c) => `${c.name} ${c.code}`.toLocaleLowerCase("vi").includes(q)
    && (!grade || String(c.grade) === String(grade)) && (status === "all" || c.status === status));
  const ids = new Set(rows.map((c) => c.id));
  const pupils = students.filter((s) => ids.has(s.classId));
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  page = Math.min(Math.max(1, page), pages);
  const start = (page - 1) * perPage;
  return { rows, items: rows.slice(start, start + perPage), page, pages, start,
    students: pupils.length, linked: pupils.filter((s) => s.link === "linked").length,
    active: rows.filter((c) => c.status === "Đang hoạt động").length };
}

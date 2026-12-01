import { ASSIGNMENTS, ASSIGNMENT_BY_ID, STUDENTS, SUBMISSIONS, JOINED, DEMO_NOW,
  toISO, toDate, endOfDay, summarize, query, QUESTIONS } from './data.js';

export const esc = (text) => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function readStore(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
export function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { window.Learnova?.toast('Không thể lưu trong trình duyệt. Vui lòng kiểm tra dung lượng lưu trữ.'); return false; }
}
export { activeClasses } from './data.js';
export function goAssignments(preset) {
  sessionStorage.setItem('learnova.asg.preset', JSON.stringify(preset)); location.hash = '#/assignments';
}
export function classTabs(root, page, getClass) {
  const nav = document.createElement('nav'); nav.className = 'tabs class-context-tabs'; nav.setAttribute('aria-label', 'Nội dung lớp học');
  nav.innerHTML = `<button class="${page === 'students' ? 'is-active' : ''}" data-context="students">Học sinh</button><button class="${page === 'assignments' ? 'is-active' : ''}" data-context="assignments">Bài đã giao</button>`;
  root.querySelector('section').prepend(nav);
  nav.addEventListener('click', e => {
    const target = e.target.closest('[data-context]')?.dataset.context;
    if (!target || target === page) return;
    if (target === 'students') { sessionStorage.setItem('learnova.st.class', getClass()); location.hash = '#/students'; }
    else goAssignments({ classId: getClass(), assigned: true });
  });
}

// Nạp sau khi dữ liệu mẫu đã sinh để không làm thay đổi các kết quả mẫu.
const savedAssignments = readStore('learnova.assignments', []);
if (Array.isArray(savedAssignments)) for (const a of savedAssignments) {
  if (!a.id || ASSIGNMENT_BY_ID[a.id] || !Array.isArray(a.classIds)) continue;
  ASSIGNMENTS.push(a); ASSIGNMENT_BY_ID[a.id] = a;
  if (a.status === 'Bản nháp' || toDate(a.created) > DEMO_NOW) continue;
  for (const s of STUDENTS.filter(s => a.classIds.includes(s.classId))) {
    const r = {assignmentId:a.id, studentId:s.id, submitted:false, graded:false, score:null, at:null};
    SUBMISSIONS.push(r); JOINED.push({...r, a, s});
  }
}
const savedGrades = readStore('learnova.grades', {});
for (const r of JOINED) {
  const g = savedGrades[`${r.assignmentId}:${r.studentId}`];
  if (r.submitted && g && Number.isFinite(g.score) && g.score >= 0 && g.score <= 10) {
    Object.assign(r, g, {graded:true});
    Object.assign(SUBMISSIONS.find(x => x.assignmentId === r.assignmentId && x.studentId === r.studentId), g, {graded:true});
  }
}
export function saveGrade(row, score, comment) {
  const grades = readStore('learnova.grades', {}), value = {score, comment, graded:true};
  grades[`${row.assignmentId}:${row.studentId}`] = value;
  if (!writeStore('learnova.grades', grades)) return false;
  Object.assign(row, value);
  Object.assign(SUBMISSIONS.find(r => r.assignmentId === row.assignmentId && r.studentId === row.studentId), value);
  document.dispatchEvent(new CustomEvent('learnova:data'));
  return true;
}
export function createAssignment(values) {
  const a = { ...values, id: `custom-${Date.now()}`, created:toISO(DEMO_NOW), grading:'manual', status:'Đã giao' };
  const saved = readStore('learnova.assignments', []);
  if (!writeStore('learnova.assignments', [...saved, a])) return null;
  ASSIGNMENTS.push(a); ASSIGNMENT_BY_ID[a.id] = a;
  for (const s of STUDENTS.filter(s => a.classIds.includes(s.classId))) {
    const r = {assignmentId:a.id, studentId:s.id, submitted:false, graded:false, score:null, at:null};
    SUBMISSIONS.push(r); JOINED.push({...r, a, s});
  }
  return a;
}
const commentKey = id => `learnova.comment.${id}`;
export function approvedComment(id) { return readStore(commentKey(id), null); }
export function approveComment(id, text) { return writeStore(commentKey(id), {text, at:Date.now(), approved:true}); }

export function buckets(from, to, grain = 'week') {
  const list = [], end = toDate(to), date = toDate(from);
  if (grain === 'month') date.setDate(1);
  if (grain === 'week') date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  while (date <= end) {
    const start = toISO(date), next = new Date(date);
    if (grain === 'month') next.setMonth(next.getMonth() + 1);
    else next.setDate(next.getDate() + (grain === 'day' ? 1 : 7));
    const finish = new Date(next); finish.setDate(finish.getDate() - 1);
    list.push({from:start, to:toISO(finish), label:grain === 'month' ? `${date.getMonth()+1}/${date.getFullYear()}` : `${date.getDate()}/${date.getMonth()+1}`});
    date.setTime(next.getTime());
  }
  return list;
}
export function submissionSeries({classId = '', grain = 'week'} = {}) {
  const start = new Date(DEMO_NOW);
  if (grain === 'month') { start.setMonth(start.getMonth()-5); start.setDate(1); }
  else { start.setDate(start.getDate()-21); start.setDate(start.getDate()-(start.getDay()+6)%7); }
  return buckets(toISO(start), toISO(DEMO_NOW), grain).map(b => {
    const sum = summarize(query({classId, from:b.from, to:b.to}));
    return {...b, value:sum.rate == null ? null : Math.round(sum.rate*100), count:sum.dueTotal};
  });
}
export function chartHTML(points, {type = 'bar', max = 100, unit = '%', label = 'Biểu đồ'} = {}) {
  if (!points.some(p => p.value != null)) return '<p class="muted chart-empty">Chưa có dữ liệu trong phạm vi đã chọn.</p>';
  const W = 640, H = 240, L = 38, B = 42, T = 24, width = W-L-16, height = H-T-B;
  const x = i => L + width*(i+.5)/points.length, y = v => T+height*(1-v/max);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">`;
  [0, .5, 1].forEach(t => { const v = max*t; svg += `<line x1="${L}" x2="${W-12}" y1="${y(v)}" y2="${y(v)}" stroke="var(--color-border)"/><text x="${L-5}" y="${y(v)+4}" text-anchor="end">${v}</text>`; });
  if (type === 'line') {
    // Giữ khoảng trống nếu một khoảng thời gian không có dữ liệu.
    let segment = [];
    const flush = () => { if (segment.length > 1) svg += `<polyline points="${segment.join(' ')}" fill="none" stroke="var(--color-primary)" stroke-width="3"/>`; segment = []; };
    points.forEach((p,i) => { if (p.value == null) flush(); else segment.push(`${x(i)},${y(p.value)}`); }); flush();
  }
  points.forEach((p,i) => {
    const full = `${p.label}: ${p.value == null ? 'Chưa có dữ liệu' : p.value+unit}`;
    if (p.value != null) {
      svg += type === 'line' ? `<circle cx="${x(i)}" cy="${y(p.value)}" r="4" fill="var(--color-primary)"><title>${esc(full)}</title></circle>` : `<rect x="${x(i)-Math.min(26,width/points.length*.3)}" y="${y(p.value)}" width="${Math.min(52,width/points.length*.6)}" height="${height*p.value/max}" rx="4" fill="var(--color-chart-strong)"><title>${esc(full)}</title></rect>`;
      svg += `<text x="${x(i)}" y="${y(p.value)-8}" text-anchor="middle">${p.value}${unit}</text>`;
    }
    svg += `<text x="${x(i)}" y="${H-14}" text-anchor="middle"><title>${esc(p.label)}</title>${esc(p.label.length > 17 ? p.label.slice(0,15)+'…' : p.label)}</text>`;
  });
  return svg+'</svg>';
}

// Chỉ dùng đáp án chi tiết thực có trên lượt nộp; không suy ra câu sai từ điểm tổng.
export function questionAnalysis(rows) {
  const topics = new Map(), types = new Map(), questions = new Map(); let attempts = 0;
  for (const row of rows.filter(r => r.submitted)) for (const answer of row.answers ?? []) {
    const q = QUESTIONS.find(q => q.id === answer.questionId);
    if (!q || typeof answer.correct !== 'boolean') continue;
    attempts++;
    for (const [map,key] of [[topics,q.topic],[types,q.type],[questions,q.id]]) {
      if (!map.has(key)) map.set(key, {label:key, total:0, wrong:0, q});
      const item = map.get(key); item.total++; item.wrong += answer.correct ? 0 : 1;
    }
  }
  const ranked = map => [...map.values()].filter(x => x.total >= 5).sort((a,b) => b.wrong/b.total-a.wrong/a.total);
  return {attempts, topics:ranked(topics), types:ranked(types), questions:ranked(questions)};
}

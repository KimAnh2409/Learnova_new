import { activeClasses, goAssignments, readStore, writeStore, submissionSeries, chartHTML, esc } from "../../assets/js/learning.js";
import { HEALTHY_THRESHOLD, BLOOM_THRESHOLD, STUDENTS, ASSIGNMENTS, REPORT_SCHEDULE, DEMO_NOW,
  parentLinkStats, watchList, periodFrom, pendingGradingList, totalPendingGrading, dueSoonList, dueBadge,
  latestSubmission, assignmentStats, classSubmitRate, phaseOf, classLabel, subjectName, ago, toDate, toISO } from "../../assets/js/data.js";

/* Cây SVG đơn giản: héo (cần nhắc) → đang lớn → nở hoa, tùy theo % nộp bài */
const LEAF_PATH = "M0 0C6-13 22-13 30 0 22 13 6 13 0 0Z";
function leaf(x, y, rot, scale, fill) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})">
    <path d="${LEAF_PATH}" fill="${fill}"/>
    <path d="M3 0H24" stroke="#fff" stroke-opacity=".4" stroke-width="1.4" stroke-linecap="round"/></g>`;
}
function flower(cx, cy) {
  const petals = [0, 72, 144, 216, 288].map((a) =>
    `<ellipse cx="${cx}" cy="${cy - 7}" rx="4.6" ry="7" fill="#f8e6c0" stroke="#d9ae6b" stroke-width="1.2" transform="rotate(${a} ${cx} ${cy})"/>`).join("");
  return `${petals}<circle cx="${cx}" cy="${cy}" r="4.2" fill="#c9822b"/>`;
}
function plantSvg(pct) {
  const stage = pct >= BLOOM_THRESHOLD ? 3 : pct >= HEALTHY_THRESHOLD ? 2 : 1;
  const G = "#2d6a4a", G2 = "#3f8460", WILT = "#8fa56e";
  let plant = "";
  if (stage === 1) {            // héo: thân cong, lá rũ xuống
    plant = `<path d="M50 74C50 64 52 56 59 52" stroke="${WILT}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      ${leaf(50, 68, 150, .8, WILT)}${leaf(52, 62, 28, .8, WILT)}${leaf(59, 52, 120, .65, WILT)}`;
  } else if (stage === 2) {     // đang lớn
    plant = `<path d="M50 74C49 64 51 54 50 40" stroke="${G}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      ${leaf(50, 64, -35, .95, G)}${leaf(50, 58, -145, .95, G2)}
      ${leaf(50, 48, -32, .75, G2)}${leaf(50, 44, -148, .75, G)}${leaf(50, 40, -90, .55, G)}`;
  } else {                      // nở hoa
    plant = `<path d="M50 74C49 62 51 44 50 26" stroke="${G}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      ${leaf(50, 66, -30, 1, G)}${leaf(50, 60, -150, 1, G2)}
      ${leaf(50, 50, -34, .85, G2)}${leaf(50, 44, -146, .85, G)}
      ${leaf(50, 36, -38, .65, G)}${leaf(50, 32, -142, .65, G2)}${flower(50, 20)}`;
  }
  const pot = `<path d="M33 76H67L63.5 94Q63 97 60 97H40Q37 97 36.5 94Z" fill="#e8c48a"/>
    <rect x="30" y="71" width="40" height="8" rx="3" fill="#d9ae6b"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="60" r="36" fill="#fff" fill-opacity=".45"/>${plant}${pot}</svg>`;
}

export function init(root) {
  const $ = s => root.querySelector(s), classes = activeClasses();
  $('#ov-pending').textContent = `${totalPendingGrading()} bài chờ chấm`;
  const days = Math.round((toDate(REPORT_SCHEDULE.nextDue) - toDate(toISO(DEMO_NOW))) / 86400e3);
  $('#ov-report').textContent = `Còn ${days} ngày trước kỳ gửi ${REPORT_SCHEDULE.label.toLowerCase()}.`;
  const enrolled = STUDENTS.filter(s => classes.some(c => c.id === s.classId));
  const links = parentLinkStats(enrolled), watch = watchList({from:periodFrom('30')}).length;
  $('#ov-stats').innerHTML = [
    ['Lớp đang dạy', classes.length, '3 môn: Toán, Tiếng Việt, Tiếng Anh'],
    ['Học sinh', enrolled.length, `Trung bình ${Math.round(enrolled.length/(classes.length || 1))} học sinh/lớp`],
    ['Phụ huynh đã liên kết', `${Math.round(links.linked/(links.total || 1)*100)}%`, `${links.linked}/${links.total} · ${links.pending} chờ xác nhận`],
    ['Học sinh cần theo dõi', watch, 'Điểm TB dưới 5 hoặc quá hạn từ 2 bài'],
  ].map(([l,v,n],i) => `<${i === 3 ? 'button type="button" data-watch' : 'div'} class="card stat-card"><div class="stat-label">${l}</div><div class="stat-value">${v}</div><div class="stat-note">${n}</div></${i === 3 ? 'button' : 'div'}>`).join('');
  $('#ov-stats').style.gridTemplateColumns = 'repeat(auto-fit, minmax(200px, 1fr))';
  const garden = classes.map(c => ({...c, pct:Math.round(classSubmitRate(c.id)*100)}));
  const today = toISO(new Date()), reminders = readStore('learnova.classReminders', []);
  const reminded = id => reminders.some(r => r.classId === id && r.date === today);
  $('#ov-garden-count').textContent = `${garden.filter(c => c.pct >= HEALTHY_THRESHOLD).length}/${garden.length} cây khỏe`;
  $('#ov-garden-grid').innerHTML = garden.map(c => `<div class="ov-tree" data-class="${esc(c.id)}">
    <button class="ov-tree-open" data-open-class="${esc(c.id)}" aria-label="Xem học sinh và bài đã giao của ${esc(c.name)}">${plantSvg(c.pct)}<strong>${esc(c.name)}</strong><small>${c.pct}% đã nộp</small></button>
    ${c.pct >= HEALTHY_THRESHOLD ? '<span class="badge">Cây khỏe</span>' : `<button class="btn" data-water ${reminded(c.id) ? 'disabled' : ''}>${reminded(c.id) ? 'Đã nhắc lớp' : 'Tưới nước'}</button>`}
    </div>`).join('') || '<p class="muted">Chưa có lớp đang hoạt động.</p>';
  $('#ov-garden-grid').addEventListener('click', e => {
    const open = e.target.closest('[data-open-class]');
    if (open) { sessionStorage.setItem('learnova.st.class', open.dataset.openClass); location.hash = '#/students'; return; }
    const btn = e.target.closest('[data-water]'); if (!btn) return;
    const tree = btn.closest('.ov-tree'), id = tree.dataset.class;
    if (reminded(id)) return;
    const entry = {classId:id, date:today, at:Date.now(), audience:'Học sinh chưa nộp bài', status:'Đã ghi nhận (bản minh họa)'};
    if (!writeStore('learnova.classReminders', [...reminders, entry])) return;
    reminders.push(entry); tree.classList.add('is-watered'); btn.textContent = 'Đã nhắc lớp'; btn.disabled = true;
    window.Learnova.toast(`Đã ghi nhận nhắc học sinh chưa nộp bài của lớp ${id} (bản minh họa)`);
  });
  const pending = pendingGradingList().slice(0,2), due = dueSoonList(pending.map(x => x.a.id))[0];
  const todo = pending.map((x,i) => `<li><div><strong>${esc(x.a.title)}</strong><small>${classLabel(x.a)} · ${subjectName(x.a.subject)} · ${x.count} bài chờ chấm</small></div><button class="btn btn-sm ${i === 0 ? 'btn-primary' : ''}" data-assignment="${x.a.id}" data-mode="${i === 0 ? 'grade' : 'detail'}">${i === 0 ? 'Chấm' : 'Xem'}</button></li>`);
  if (due) todo.push(`<li><div><strong>${esc(due.a.title)}</strong><small>${classLabel(due.a)} · còn ${due.missing} học sinh chưa nộp</small></div><div><span class="badge badge-warning">${dueBadge(due.a)}</span> <button class="btn btn-sm" data-assignment="${due.a.id}" data-mode="detail">Xem</button></div></li>`);
  $('#ov-todo').innerHTML = todo.join('') || '<li class="muted">Không có việc cần xử lý.</li>';
  $('#ov-chart-class').innerHTML = '<option value="">Tất cả lớp</option>' + classes.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  function renderChart() {
    const points = submissionSeries({classId:$('#ov-chart-class').value, grain:$('#ov-chart-period').value});
    $('#ov-chart').innerHTML = `<div class="ov-bars">${chartHTML(points, {type:$('#ov-chart-type').value, label:'Tỷ lệ nộp bài theo thời gian'})}</div>`;
    $('#ov-chart-note').textContent = 'Tỷ lệ chỉ tính các lượt giao bài đã hết hạn. Khoảng chưa có bài đến hạn được để trống.';
  }
  ['#ov-chart-class', '#ov-chart-period', '#ov-chart-type'].forEach(id => $(id).addEventListener('change', renderChart)); renderChart();
  const test = ASSIGNMENTS.filter(a => a.kind === 'Bài kiểm tra' && phaseOf(a) === 'Đã kết thúc').sort((a,b) => b.due.localeCompare(a.due))[0];
  const last = latestSubmission(), recent = [];
  if (test) { const st = assignmentStats(test); recent.push(`<li><div><strong>${esc(test.title)} · ${classLabel(test)}</strong><span class="badge">${st.submitted}/${st.expected} đã nộp</span></div><button class="btn btn-sm" data-assignment="${test.id}" data-mode="detail">Chi tiết</button></li>`); }
  if (last) recent.push(`<li><div><strong>${esc(last.s.name)} vừa nộp bài</strong><small>${ago(last.at)} · ${esc(last.a.title)}</small></div><button class="btn btn-sm" data-assignment="${last.assignmentId}" data-student="${last.studentId}" data-mode="submission">Mở bài</button></li>`);
  $('#ov-recent').innerHTML = recent.join('');
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-create')) return goAssignments({open:'create'});
    if (b.hasAttribute('data-grade-next')) {
      const next = pendingGradingList()[0];
      if (next) goAssignments({assignmentId:next.a.id, open:'grade'});
      else window.Learnova.toast('Không còn bài chờ chấm.'); return;
    }
    if (b.hasAttribute('data-watch')) { sessionStorage.setItem('learnova.an.preset', JSON.stringify({focus:'watch'})); location.hash = '#/analytics'; return; }
    if (b.dataset.assignment) return goAssignments({assignmentId:b.dataset.assignment, studentId:b.dataset.student, open:b.dataset.mode});
    if (b.dataset.go) location.hash = b.dataset.go;
  });
}

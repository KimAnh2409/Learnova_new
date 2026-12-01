import { CLASSES, SUBJECTS, PERIODS, STUDENTS, DEMO_NOW, toISO, query, summarize, levelOf, periodFrom, fmtScore, pct } from '../../assets/js/data.js';
import { esc, chartHTML, buckets, questionAnalysis } from '../../assets/js/learning.js';

export function initCharts(root, globalState) {
  const local = new Map();
  root.querySelectorAll('[data-chart]').forEach(card => {
    const id = card.dataset.chart;
    const controls = document.createElement('div'); controls.className = 'an-chart-controls';
    controls.innerHTML = `<label>Lớp<select class="select" data-filter="classId"><option value="">Tất cả lớp</option>${CLASSES.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>
      <label>Môn<select class="select" data-filter="subject"><option value="">Tất cả môn</option>${SUBJECTS.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}</select></label>
      <label>Thời gian<select class="select" data-filter="period">${PERIODS.map(p => `<option value="${p.id}">${p.label}</option>`).join('')}</select></label>
      <label>Loại bài<select class="select" data-filter="kind"><option value="">Tất cả</option><option>Bài tập</option><option>Bài kiểm tra</option></select></label>
      ${id === 'trend' ? '<label>Độ chi tiết<select class="select" data-filter="grain"><option value="week">Tuần</option><option value="day">Ngày</option><option value="month">Tháng</option></select></label>' : ''}
      <button class="btn btn-sm" data-follow>Theo bộ lọc chung</button><small class="muted" data-filter-note></small>`;
    card.querySelector('.card-title').parentElement === card ? card.querySelector('.card-title').after(controls) : card.querySelector('.an-card-head').after(controls);
    card.addEventListener('change', e => {
      if (!e.target.dataset.filter) return;
      const f = {...(local.get(id) || globalState()), [e.target.dataset.filter]:e.target.value};
      if (e.target.dataset.filter === 'classId' && f.classId !== globalState().classId) f.studentId = '';
      local.set(id,f); renderCard(card);
    });
    controls.querySelector('[data-follow]').addEventListener('click', () => {local.delete(id); renderCard(card);});
  });
  function renderCard(card) {
    const id = card.dataset.chart, f = {...globalState(), ...local.get(id)}, grain = f.grain || 'week';
    card.querySelectorAll('[data-filter]').forEach(c => c.value = c.dataset.filter === 'grain' ? grain : f[c.dataset.filter] || '');
    card.querySelector('[data-filter-note]').textContent = `${local.has(id) ? 'Bộ lọc riêng' : 'Theo bộ lọc chung'}${f.studentId ? ' · Học sinh đang chọn' : ''}`;
    const rows = query({...f, from:periodFrom(f.period)}), sum = summarize(rows);
    const target = card.querySelector('[data-chart-output]');
    if (id === 'subjects') {
      target.innerHTML = chartHTML(SUBJECTS.filter(s => !f.subject || s.id === f.subject).map(s => ({label:s.name, value:sum.bySubject[s.id].avg == null ? null : +sum.bySubject[s.id].avg.toFixed(1)})), {max:10, unit:'', label:'Điểm trung bình theo môn'});
    } else if (id === 'levels') {
      const scope = STUDENTS.filter(s => (!f.classId || s.classId === f.classId) && (!f.studentId || s.id === f.studentId));
      const levels = scope.map(s => levelOf(summarize(rows.filter(r => r.studentId === s.id)).avg)).filter(Boolean);
      const labels = ['Hoàn thành tốt','Hoàn thành','Chưa hoàn thành'];
      target.innerHTML = levels.length ? chartHTML(labels.map(label => ({label, value:Math.round(levels.filter(l => l.label === label).length/levels.length*100)})), {label:'Phân bố mức đánh giá'}) : '<p class="muted chart-empty">Chưa có dữ liệu điểm.</p>';
    } else if (id === 'trend') {
      const periods = buckets(periodFrom(f.period), toISO(DEMO_NOW), grain);
      const points = periods.map(b => ({label:b.label, value:summarize(rows.filter(r => r.a.due >= b.from && r.a.due <= b.to && r.a.due <= toISO(DEMO_NOW))).avg}));
      const valid = points.filter(p => p.value != null);
      target.innerHTML = valid.length < 2 ? '<p class="muted chart-empty">Chưa đủ dữ liệu để đánh giá xu hướng</p>' : chartHTML(points.map(p => ({...p,value:p.value == null ? null : +p.value.toFixed(1)})), {type:'line',max:10,unit:'',label:'Xu hướng điểm'});
      root.querySelector('#an-trend-legend').textContent = valid.length >= 2 ? 'Điểm trung bình · thang 0–10' : '';
    } else if (id === 'rates') {
      target.innerHTML = chartHTML(CLASSES.filter(c => !f.classId || c.id === f.classId).map(c => {const s = summarize(rows.filter(r => r.s.classId === c.id)); return {label:c.name, value:s.rate == null ? null : Math.round(s.rate*100)};}), {label:'Tỷ lệ nộp bài theo lớp'}) + '<p class="card-sub">Đã nộp / lượt giao bài đã hết hạn; loại bài đang mở khỏi mẫu số.</p>';
    } else if (id === 'comparison') {
      const assignments = [...new Map(rows.map(r => [r.a.id,r.a])).values()].sort((a,b) => a.due.localeCompare(b.due));
      const entries = assignments.map(a => ({a, sum:summarize(rows.filter(r => r.a.id === a.id))}));
      target.innerHTML = entries.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Bài</th><th>Loại</th><th>Điểm TB</th><th>Số bài chấm</th><th>Tỷ lệ nộp</th></tr></thead><tbody>${entries.map(({a,sum:s}) => `<tr><td>${esc(a.title)}</td><td>${esc(a.kind)}</td><td>${fmtScore(s.avg)}</td><td>${s.scoredCount}</td><td>${pct(s.rate)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted chart-empty">Chưa có dữ liệu.</p>';
    } else if (id === 'weakness') {
      const a = questionAnalysis(rows);
      const table = (items, question = false) => !items.length ? '<p class="muted">Chưa đủ dữ liệu</p>' : `<div class="table-wrap"><table class="table"><thead><tr><th>${question ? 'Câu hỏi' : 'Nội dung'}</th><th>Lượt trả lời</th><th>Đúng</th><th>Sai</th></tr></thead><tbody>${items.map(i => `<tr><td>${esc(question ? i.q.q : i.label)}</td><td>${i.total}</td><td>${pct(1-i.wrong/i.total)}</td><td>${pct(i.wrong/i.total)}</td></tr>`).join('')}</tbody></table></div>`;
      target.innerHTML = `<p class="card-sub">Chỉ xếp hạng khi có ít nhất 5 lượt trả lời có đáp án đúng/sai cho từng nội dung. Hiện có ${a.attempts} lượt có dữ liệu chi tiết.</p><h3>Chủ đề yếu · tỷ lệ đúng, sai</h3>${table(a.topics)}<h3>Dạng bài yếu</h3>${table(a.types)}<h3>Câu sai nhiều nhất</h3>${table(a.questions.slice(0,10),true)}`;
    }
  }
  return () => root.querySelectorAll('[data-chart]').forEach(renderCard);
}

import { ACCOUNT, SUBJECTS, DEMO_NOW, toISO, fmtScore, pct } from '../../assets/js/data.js';
import { esc, approvedComment, questionAnalysis } from '../../assets/js/learning.js';

export function reportPreview({rows, sums, all}, label) {
  document.querySelector('#an-export-dialog')?.remove();
  const dialog = document.createElement('dialog'); dialog.id = 'an-export-dialog'; dialog.className = 'dialog an-export-dialog'; dialog.setAttribute('aria-labelledby','an-export-title');
  const weak = questionAnalysis(rows);
  const progress = list => {
    const byDate = new Map();
    list.filter(r => r.score != null && r.a.due <= toISO(DEMO_NOW)).forEach(r => { const v = byDate.get(r.a.due) || []; v.push(r.score); byDate.set(r.a.due,v); });
    const dates = [...byDate.keys()].sort();
    if (dates.length < 2) return 'Chưa đủ dữ liệu để đánh giá xu hướng';
    const avg = a => a.reduce((t,n) => t+n,0)/a.length;
    const diff = avg(byDate.get(dates.at(-1)))-avg(byDate.get(dates[0]));
    return `${diff >= 0 ? 'Tăng' : 'Giảm'} ${fmtScore(Math.abs(diff))} điểm giữa mốc ${dates[0]} và ${dates.at(-1)}.`;
  };
  dialog.innerHTML = `<div class="dialog-head"><h2 id="an-export-title">Xem trước báo cáo</h2><button class="dialog-x" data-close aria-label="Đóng">×</button></div>
    <div class="dialog-body"><article class="an-report"><h1>Báo cáo kết quả học tập</h1><p>${esc(label)}</p><p>${esc(ACCOUNT.school)} · Giáo viên ${esc(ACCOUNT.name)}</p>
    <h2>Kết quả</h2><p>Điểm trung bình: ${all.avg == null ? 'Chưa có dữ liệu' : fmtScore(all.avg)} · Tỷ lệ nộp bài đã hết hạn: ${all.rate == null ? 'Chưa có dữ liệu' : pct(all.rate)} (${all.dueSubmitted}/${all.dueTotal}). Các bài có trọng số bằng nhau.</p>
    <h2>Tiến bộ</h2><p>${progress(rows)}</p><h2>Nội dung còn yếu</h2><p>${weak.topics.length ? weak.topics.map(t => `${esc(t.label)}: ${pct(t.wrong/t.total)} sai`).join('; ') : 'Chưa có dữ liệu đáp án từng câu đủ để kết luận.'}</p>
    ${sums.map(s => {
      const comment = approvedComment(s.student.id);
      return `<section><h2>${esc(s.student.name)} · Lớp ${esc(s.student.classId)}</h2><p>${SUBJECTS.map(sub => `${sub.name}: ${s.bySubject[sub.id].avg == null ? 'Chưa có dữ liệu' : fmtScore(s.bySubject[sub.id].avg)}`).join(' · ')}</p><p>Trung bình: ${s.avg == null ? 'Chưa có dữ liệu' : fmtScore(s.avg)} · ${s.level?.label || 'Chưa có dữ liệu mức đánh giá'} · Quá hạn chưa nộp: ${s.missing}</p><p>Tiến bộ: ${progress(rows.filter(r => r.studentId === s.student.id))}</p><p>Nhận xét của giáo viên: ${comment?.approved ? esc(comment.text) : 'Chưa có dữ liệu nhận xét đã duyệt'}</p></section>`;
    }).join('') || '<p>Chưa có dữ liệu học sinh.</p>'}</article></div>
    <div class="dialog-foot"><button class="btn" data-close>Đóng</button><button class="btn btn-primary" data-print>In / Lưu PDF</button></div>`;
  document.body.append(dialog);
  dialog.addEventListener('click', e => {if (e.target.closest('[data-close]')) dialog.close(); if (e.target.closest('[data-print]')) window.print();});
  dialog.addEventListener('close', () => dialog.remove(), {once:true}); dialog.showModal();
}

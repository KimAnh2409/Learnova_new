/* Learnova – Landing page
   Chỉ gồm các phần có tương tác: menu điện thoại, tab vai trò, câu hỏi thử, hỏi đáp. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- 1. Menu trên màn hình nhỏ ---------- */
  const menuBtn = $(".menu-btn");
  const menu = $("#menu");
  function setMenu(open) {
    menu.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Đóng menu" : "Mở menu");
  }
  menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.classList.contains("open")) { setMenu(false); menuBtn.focus(); }
  });
  // Quay lại màn hình rộng thì đóng menu để không bị kẹt trạng thái
  window.matchMedia("(min-width: 901px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });

  /* ---------- 2. Tab vai trò: Học sinh / Giáo viên / Phụ huynh ---------- */
  const ROLES = {
    student: {
      card: "Học sinh chủ động",
      title: "Chủ động học, tự tin tiến bộ",
      text: "Xem bài được giao, luyện tập và theo dõi kết quả.",
      cta: "Bắt đầu học tập",
      items: ["Khám phá lớp học", "Tập trung luyện tập", "Nhìn lại kết quả"]
    },
    teacher: {
      card: "Giáo viên đồng hành",
      title: "Quản lý lớp học gọn gàng hơn",
      text: "Tạo bài, giao bài và theo dõi kết quả của cả lớp ở cùng một nơi.",
      cta: "Bắt đầu giảng dạy",
      items: ["Quản lý lớp và học sinh", "Tạo và giao bài tập", "Theo dõi kết quả cả lớp"]
    },
    parent: {
      card: "Phụ huynh đồng hành",
      title: "Cùng con theo dõi tiến bộ",
      text: "Xem kết quả, nội dung con còn yếu và nhận xét của giáo viên.",
      cta: "Bắt đầu theo dõi",
      items: ["Xem bài được giao cho con", "Hiểu tình hình học tập", "Đọc báo cáo từ giáo viên"]
    }
  };

  const tabs = $$('[role="tab"]');
  const panel = $("#role-info");
  function selectRole(key, focus) {
    const d = ROLES[key];
    if (!d) return;
    tabs.forEach((t) => {
      const on = t.dataset.role === key;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      if (on) {
        panel.setAttribute("aria-labelledby", t.id);
        if (focus) t.focus();
      }
    });
    $("#role-title").textContent = d.title;
    $("#role-text").textContent = d.text;
    $(".lbl", $("#role-cta")).textContent = d.cta;
    $("#role-card-title").textContent = d.card;
    $("#role-list").replaceChildren(...d.items.map((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      return li;
    }));
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectRole(tab.dataset.role));
    // Điều hướng bàn phím theo chuẩn tab: ← → Home End
    tab.addEventListener("keydown", (e) => {
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      selectRole(tabs[(next + tabs.length) % tabs.length].dataset.role, true);
    });
  });

  /* ---------- 3. Câu hỏi thử (không lưu kết quả) ---------- */
  const quiz = $("#quiz");
  if (quiz) {
    const CORRECT = "B"; // 2x + 6 = 14 ⇒ x = 4
    const msg = $("#quiz-msg");
    const label = $(".lbl", quiz);
    const options = $$(".opt", quiz);
    const group = $("fieldset", quiz);
    let finished = false;

    const clearMarks = () => options.forEach((o) => o.classList.remove("is-correct", "is-wrong"));
    const say = (text, kind) => { msg.textContent = text; msg.className = "quiz-msg" + (kind ? " " + kind : ""); };

    // Đổi lựa chọn thì xóa phản hồi cũ
    quiz.addEventListener("change", () => { if (!finished) { clearMarks(); say(""); } });

    quiz.addEventListener("submit", (e) => {
      e.preventDefault();

      if (finished) { // nút đang là "Làm lại"
        quiz.reset();
        group.disabled = false;
        clearMarks();
        say("");
        label.textContent = "Kiểm tra đáp án";
        finished = false;
        return;
      }

      const picked = quiz.elements.a.value; // "" nếu chưa chọn
      if (!picked) return say("Hãy chọn một đáp án trước khi kiểm tra.", "bad");

      const chosen = options.find((o) => $("input", o).value === picked);
      clearMarks();
      if (picked === CORRECT) {
        chosen.classList.add("is-correct");
        say("Chính xác! 2x + 6 = 14 nên 2x = 8, suy ra x = 4.", "ok");
        group.disabled = true;
        label.textContent = "Làm lại";
        finished = true;
      } else {
        chosen.classList.add("is-wrong");
        say("Chưa đúng. Thử chuyển 6 sang vế phải rồi chia cho 2 nhé.", "bad");
      }
    });
  }

  /* ---------- 4. Hỏi đáp: chỉ mở một mục tại một thời điểm ---------- */
  const faq = $$(".faq details");
  faq.forEach((d) => d.addEventListener("toggle", () => {
    if (d.open) faq.forEach((o) => { if (o !== d) o.open = false; });
  }));
})();
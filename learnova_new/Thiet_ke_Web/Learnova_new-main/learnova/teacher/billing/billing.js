import { ACCOUNT, PLANS, TRANSACTIONS, fmtMoney, fmtDate } from "../../assets/js/data.js";

export function init(root) {
  const $ = (s) => root.querySelector(s);
  let cycle = "month";
  const current = PLANS.find((p) => p.id === ACCOUNT.plan);
  $("#bl-name").textContent = current.name;
  $("#bl-renew").textContent = current.priceMonth ? `Gia hạn tiếp theo: ${fmtDate(ACCOUNT.planRenewal)}` : "Gói miễn phí, không cần thanh toán.";

  function renderPlans() {
    $("#bl-plans").innerHTML = PLANS.map((p) => {
      const isCur = p.id === current.id, price = cycle === "year" ? p.priceYear : p.priceMonth;
      const btn = isCur ? `<button class="btn" disabled>Gói hiện tại</button>`
        : p.priceMonth > current.priceMonth ? `<button class="btn btn-primary" data-plan="${p.id}">Nâng cấp lên ${p.name}</button>`
        : `<button class="btn" data-plan="${p.id}">Chuyển về ${p.name}</button>`;
      return `<div class="card bl-plan ${p.badge ? "bl-plan--pro" : ""}">
        <div class="bl-plan-head"><h3>${p.name}</h3>${p.badge ? `<span class="badge badge-warning">${p.badge}</span>` : ""}</div>
        <p class="muted">${p.tagline}</p>
        <p class="bl-price">${fmtMoney(price)}<small>${cycle === "year" && price ? "/tháng, thanh toán theo năm" : "/tháng"}</small></p>
        <ul class="bl-list">${p.features.map(([t, on]) => `<li class="${on ? "on" : ""}">${t}</li>`).join("")}</ul>${btn}</div>`;
    }).join("");
  }
  $("#bl-toggle").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cycle]"); if (!b) return;
    cycle = b.dataset.cycle;
    root.querySelectorAll("#bl-toggle button").forEach((x) => x.classList.toggle("is-active", x === b));
    renderPlans();
  });
  $("#bl-plans").addEventListener("click", (e) => {
    const b = e.target.closest("[data-plan]"); if (b) window.Learnova.toast(`Chuyển tới thanh toán gói ${b.dataset.plan === "pro" ? "Pro" : "Free"} (minh họa)`);
  });

  $("#bl-table").innerHTML = TRANSACTIONS.length
    ? `<thead><tr><th>Ngày</th><th>Nội dung</th><th>Số tiền</th><th>Trạng thái</th></tr></thead><tbody>${TRANSACTIONS.map((t) =>
        `<tr><td>${fmtDate(t.date)}</td><td>${t.desc}</td><td>${fmtMoney(t.amount)}</td><td><span class="badge">${t.status}</span></td></tr>`).join("")}</tbody>` : "";
  $("#bl-empty").hidden = TRANSACTIONS.length > 0;
  renderPlans();
}

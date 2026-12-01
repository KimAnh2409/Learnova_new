/* Popover ở lớp trên cùng để menu không bị cắt bởi vùng cuộn của bảng. */
export function wirePopover(trigger, popover) {
  const items = () => [...popover.querySelectorAll('[role="menuitem"], [role="option"]')].filter((item) => !item.disabled);
  function open(last = false) {
    popover.showPopover();
    const rect = trigger.getBoundingClientRect(), box = popover.getBoundingClientRect();
    popover.style.left = `${Math.max(8, Math.min(rect.right - box.width, window.innerWidth - box.width - 8))}px`;
    popover.style.top = `${rect.bottom + box.height + 8 <= window.innerHeight ? rect.bottom + 6 : Math.max(8, rect.top - box.height - 6)}px`;
    trigger.setAttribute("aria-expanded", "true");
    const choices = items();
    (last ? choices.at(-1) : choices.find((item) => item.getAttribute("aria-selected") === "true") ?? choices[0])?.focus();
  }
  trigger.addEventListener("click", () => {
    if (popover.matches(":popover-open")) popover.hidePopover(); else open();
  });
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); open(e.key === "ArrowUp"); }
  });
  popover.addEventListener("toggle", () => trigger.setAttribute("aria-expanded", String(popover.matches(":popover-open"))));
  popover.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); popover.hidePopover(); trigger.focus(); return; }
    const choices = items(), index = choices.indexOf(document.activeElement);
    let next;
    if (e.key === "ArrowDown") next = (index + 1) % choices.length;
    if (e.key === "ArrowUp") next = (index - 1 + choices.length) % choices.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = choices.length - 1;
    if (next !== undefined) { e.preventDefault(); choices[next]?.focus(); }
  });
}

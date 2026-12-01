import { wirePopover } from "./list-popover.js";

/* Giữ select làm nguồn giá trị để bộ lọc cũ và thao tác bàn phím cùng hoạt động. */
export function enhanceFilter(select) {
  const wrapper = document.createElement("div");
  wrapper.className = "list-filter";
  const trigger = document.createElement("button");
  trigger.type = "button"; trigger.className = "list-filter-trigger";
  const selectedLabel = document.createElement("span");
  selectedLabel.className = "list-filter-label"; trigger.append(selectedLabel);
  trigger.setAttribute("role", "combobox");
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  const label = select.getAttribute("aria-label") || "Bộ lọc";
  const menu = document.createElement("div");
  menu.id = `${select.id}-options`; menu.className = "list-filter-menu";
  menu.setAttribute("popover", "auto"); menu.setAttribute("role", "listbox"); menu.setAttribute("aria-label", label);
  trigger.setAttribute("aria-controls", menu.id);
  select.before(wrapper); wrapper.append(select, trigger, menu); select.hidden = true;
  function sync() {
    const text = select.selectedOptions[0]?.textContent || "Chọn bộ lọc";
    selectedLabel.textContent = text; trigger.title = text; trigger.disabled = select.disabled;
    trigger.setAttribute("aria-label", `${label}: ${text}`);
    menu.replaceChildren(...[...select.options].map((option) => {
      const button = document.createElement("button");
      button.type = "button"; button.textContent = option.textContent; button.dataset.value = option.value;
      button.disabled = option.disabled; button.setAttribute("role", "option");
      button.setAttribute("aria-selected", String(option.selected));
      return button;
    }));
  }
  menu.addEventListener("click", (e) => {
    const option = e.target.closest('[role="option"]');
    if (!option || option.disabled) return;
    select.value = option.dataset.value;
    menu.hidePopover(); trigger.focus();
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  select.addEventListener("change", sync);
  wirePopover(trigger, menu); sync();
  return sync;
}

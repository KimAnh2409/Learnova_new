import test from "node:test";
import assert from "node:assert/strict";
import { enhanceFilter } from "../assets/js/list-filter.js";
import { wirePopover } from "../assets/js/list-popover.js";

// Mô phỏng phần DOM cần cho sự kiện; kiểm thử này không đo bố cục trình duyệt.
class Element extends EventTarget {
  constructor() { super(); this.children = []; this.attributes = new Map(); this.dataset = {}; this.style = {}; this.disabled = false; }
  append(...elements) { this.children.push(...elements); }
  replaceChildren(...elements) { this.children = elements; }
  before(wrapper) { this.wrapper = wrapper; }
  setAttribute(key, value) { this.attributes.set(key, value); }
  getAttribute(key) { return this.attributes.get(key) ?? null; }
  querySelectorAll() { return this.children; }
  closest() { return this; }
  matches() { return !!this.open; }
  focus() { document.activeElement = this; }
  getBoundingClientRect() { return { top: 50, bottom: 94, right: 260, width: 220, height: 200 }; }
  showPopover() { this.open = true; this.dispatchEvent(new Event("toggle")); }
  hidePopover() { this.open = false; this.dispatchEvent(new Event("toggle")); }
}
function environment() {
  globalThis.document = { createElement: () => new Element(), activeElement: null };
  globalThis.window = { innerWidth: 1280, innerHeight: 800 };
}
function send(element, type, properties = {}) {
  const event = new Event(type, { cancelable: true });
  for (const [key, value] of Object.entries(properties)) Object.defineProperty(event, key, { value });
  element.dispatchEvent(event);
}
function selectFixture(options) {
  const select = new Element(); select.id = "test-filter"; select.value = options[0][0];
  select.setAttribute("aria-label", "Bộ lọc");
  select.options = options.map(([value, textContent]) => ({ value, textContent, get selected() { return value === select.value; } }));
  Object.defineProperty(select, "selectedOptions", { get: () => select.options.filter((option) => option.selected) });
  return select;
}

test("Hai bộ lọc đổi giá trị thật, phát change và cập nhật lựa chọn hiển thị", () => {
  environment();
  for (const options of [
    [["", "Phụ huynh: Tất cả"], ["pending", "Chờ xác nhận"], ["none", "Chưa liên kết"]],
    [["Đang hoạt động", "Đang hoạt động"], ["all", "Tất cả trạng thái"], ["Lưu trữ", "Lưu trữ"]],
  ]) {
    const select = selectFixture(options); let changes = 0;
    select.addEventListener("change", () => changes++);
    const sync = enhanceFilter(select);
    const [, trigger, menu] = select.wrapper.children;
    assert.equal(select.hidden, true);
    send(trigger, "click");
    assert.equal(trigger.getAttribute("aria-expanded"), "true");
    assert.equal(document.activeElement, menu.children[0]);
    send(menu, "click", { target: menu.children[1] });
    assert.equal(select.value, options[1][0]);
    assert.equal(changes, 1);
    assert.equal(trigger.children[0].textContent, options[1][1]);
    assert.equal(menu.children[1].getAttribute("aria-selected"), "true");
    assert.equal(menu.open, false);
    select.value = options[2][0]; sync();
    assert.equal(trigger.children[0].textContent, options[2][1]);
  }
});

test("Menu ba chấm và bộ lọc hỗ trợ phím mũi tên, Home, End và Escape", () => {
  environment();
  const trigger = new Element(), menu = new Element();
  menu.append(new Element(), new Element(), new Element());
  wirePopover(trigger, menu);
  send(trigger, "keydown", { key: "ArrowDown" });
  assert.equal(document.activeElement, menu.children[0]);
  send(menu, "keydown", { key: "ArrowDown" });
  assert.equal(document.activeElement, menu.children[1]);
  send(menu, "keydown", { key: "End" });
  assert.equal(document.activeElement, menu.children[2]);
  send(menu, "keydown", { key: "Home" });
  assert.equal(document.activeElement, menu.children[0]);
  send(menu, "keydown", { key: "Escape" });
  assert.equal(menu.open, false);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(document.activeElement, trigger);
});

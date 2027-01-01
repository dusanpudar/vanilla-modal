import test from "node:test";
import assert from "node:assert/strict";
import { createModalManager } from "../src/index.mjs";

function createMockDocument() {
  class MockElement {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.attrs = {};
      this.listeners = {};
      this.parentNode = null;
      this._text = "";
      this.classList = {
        set: new Set(),
        add: (...c) => c.forEach((x) => this.classList.set.add(x)),
        remove: (...c) => c.forEach((x) => this.classList.set.delete(x)),
        contains: (c) => this.classList.set.has(c),
      };
    }
    set className(v) { this.classList.set = new Set(String(v).split(/\s+/).filter(Boolean)); }
    get className() { return [...this.classList.set].join(" "); }
    set textContent(v) { this._text = String(v); }
    get textContent() { return this._text + this.children.map((c) => c.textContent).join(""); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
    removeChild(child) {
      const i = this.children.indexOf(child);
      if (i !== -1) { this.children.splice(i, 1); child.parentNode = null; }
      return child;
    }
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
    click() { (this.listeners.click || []).forEach((fn) => fn()); }
    dispatchMousedown(target = this) { (this.listeners.mousedown || []).forEach((fn) => fn({ target })); }
    focus() { doc.activeElement = this; }
    querySelectorAll() {
      const buttons = [];
      const walk = (n) => {
        if (n.tagName === "BUTTON") buttons.push(n);
        for (const c of n.children) walk(c);
      };
      walk(this);
      return buttons;
    }
    querySelector() { return this.querySelectorAll()[0] || null; }
  }

  const body = new MockElement("body");
  const trigger = new MockElement("button");
  const docListeners = {};
  const doc = {
    body,
    documentElement: body,
    activeElement: trigger,
    createElement: (tag) => new MockElement(tag),
    createElementNS: (_ns, tag) => new MockElement(tag),
    addEventListener: (t, fn) => { (docListeners[t] ||= []).push(fn); },
    removeEventListener: (t, fn) => {
      if (docListeners[t]) docListeners[t] = docListeners[t].filter((f) => f !== fn);
    },
    dispatchKeydown: (key, extra = {}) => {
      let prevented = false;
      const evt = { key, stopPropagation: () => {}, preventDefault: () => { prevented = true; }, ...extra };
      (docListeners.keydown || []).forEach((fn) => fn(evt));
      return { prevented };
    },
  };
  return { doc, trigger };
}

test("opens accessible dialog, escapes XSS via textContent, and restores focus on close", () => {
  const { doc, trigger } = createMockDocument();
  const modal = createModalManager({ document: doc });

  modal.open({ title: "<script>alert(1)</script>", message: "Hello world", size: "lg" });
  assert.equal(modal.isOpen, true);

  const overlay = doc.body.children[0];
  const dialog = overlay.children[0];
  assert.equal(dialog.getAttribute("role"), "dialog");
  assert.equal(dialog.getAttribute("aria-modal"), "true");
  assert.equal(dialog.getAttribute("data-vm-size"), "lg");
  assert.ok(dialog.textContent.includes("<script>alert(1)</script>"));

  doc.dispatchKeydown("Escape");
  assert.equal(modal.isOpen, false);
  assert.equal(doc.activeElement, trigger);
});

test("confirm() resolves true on confirm click and false on cancel click", async () => {
  const { doc } = createMockDocument();
  const modal = createModalManager({ document: doc });

  const p1 = modal.confirm({ title: "Delete item?", danger: true, confirmLabel: "Delete" });
  const overlay1 = doc.body.children[0];
  const foot1 = overlay1.children[0].children[2];
  foot1.children[1].click();
  assert.equal(await p1, true);

  const p2 = modal.confirm({ title: "Discard?" });
  const overlay2 = doc.body.children[doc.body.children.length - 1];
  const foot2 = overlay2.children[0].children[2];
  foot2.children[0].click();
  assert.equal(await p2, false);
});

test("supports 6 themes, size updates, and Web Audio sound toggle", () => {
  const { doc } = createMockDocument();
  const modal = createModalManager({ document: doc, theme: "sunset", size: "sm", sound: true });
  modal.open({ title: "Tone test", tone: "success" });
  const overlay = doc.body.children[0];
  const dialog = overlay.children[0];
  assert.equal(overlay.getAttribute("data-vm-theme"), "sunset");
  assert.equal(dialog.getAttribute("data-vm-size"), "sm");
  assert.equal(dialog.getAttribute("data-vm-tone"), "success");
  assert.equal(modal.setTheme("ocean"), "ocean");
  assert.equal(modal.setSize("lg"), "lg");
  assert.equal(modal.setSound(false), false);
  modal.destroy();
});

test("traps Tab/Shift+Tab inside dialog and pulls escaped focus back in", () => {
  const { doc, trigger } = createMockDocument();
  const modal = createModalManager({ document: doc });

  modal.open({
    title: "Focus trap",
    actions: [{ label: "Cancel" }, { label: "Save", kind: "primary" }],
  });

  const dialog = doc.body.children[0].children[0];
  const buttons = dialog.querySelectorAll();
  assert.equal(buttons.length, 3);
  const [closeBtn, , saveBtn] = buttons;
  assert.equal(doc.activeElement, closeBtn);

  // Shift+Tab from first button wraps to last button
  const r1 = doc.dispatchKeydown("Tab", { shiftKey: true });
  assert.equal(r1.prevented, true);
  assert.equal(doc.activeElement, saveBtn);

  // Tab from last button wraps to first button
  const r2 = doc.dispatchKeydown("Tab");
  assert.equal(r2.prevented, true);
  assert.equal(doc.activeElement, closeBtn);

  // If focus escaped outside the dialog, Tab/Shift+Tab returns focus inside
  doc.activeElement = trigger;
  doc.dispatchKeydown("Tab");
  assert.equal(doc.activeElement, closeBtn);

  doc.activeElement = trigger;
  doc.dispatchKeydown("Tab", { shiftKey: true });
  assert.equal(doc.activeElement, saveBtn);

  modal.destroy();
});

test("respects closeOnBackdrop, closeOnEscape, dismissible, and confirm() Escape", async () => {
  const { doc } = createMockDocument();
  const modal = createModalManager({ document: doc });

  modal.open({ title: "Locked", dismissible: false, closeOnEscape: false });
  const overlay = doc.body.children[0];
  const dialog = overlay.children[0];
  assert.equal(dialog.querySelectorAll().length, 0);

  doc.dispatchKeydown("Escape");
  assert.equal(modal.isOpen, true);

  // Clicking inside dialog does not close; clicking backdrop closes
  overlay.dispatchMousedown(dialog);
  assert.equal(modal.isOpen, true);
  overlay.dispatchMousedown(overlay);
  assert.equal(modal.isOpen, false);

  const confirmed = modal.confirm({ title: "Proceed?" });
  doc.dispatchKeydown("Escape");
  assert.equal(await confirmed, false);
});

test("forwards confirm() onClose, honors closeOnClick: false, and clears leave timers on destroy()", async () => {
  const { doc } = createMockDocument();
  const origSetTimeout = globalThis.setTimeout;
  const origClearTimeout = globalThis.clearTimeout;
  const activeTimers = new Set();
  let nextTimerId = 1;

  globalThis.setTimeout = (fn) => {
    const id = nextTimerId++;
    activeTimers.add({ id, fn });
    return id;
  };
  globalThis.clearTimeout = (id) => {
    for (const entry of activeTimers) {
      if (entry.id === id) activeTimers.delete(entry);
    }
  };

  try {
    const modal = createModalManager({ document: doc });

    const confirmCallbacks = [];
    const p1 = modal.confirm({
      title: "Publish?",
      onClose: (res) => confirmCallbacks.push(res),
    });
    const foot1 = doc.body.children[0].children[0].children[2];
    foot1.children[1].click();
    assert.equal(await p1, true);

    const p2 = modal.confirm({
      title: "Dismiss test",
      onClose: (res) => confirmCallbacks.push(res),
    });
    doc.dispatchKeydown("Escape");
    assert.equal(await p2, false);
    assert.deepEqual(confirmCallbacks, [true, false]);

    const actionResults = [];
    modal.open({
      title: "Custom action",
      actions: [
        { label: "Stay", closeOnClick: false, onClick: () => actionResults.push("stayed") },
        { label: "Save", kind: "primary", value: "saved" },
      ],
      onClose: (res) => actionResults.push(res),
    });
    const foot3 = doc.body.children[doc.body.children.length - 1].children[0].children[2];
    foot3.children[0].click();
    assert.equal(modal.isOpen, true);
    foot3.children[1].click();
    assert.equal(modal.isOpen, false);
    assert.deepEqual(actionResults, ["stayed", "saved"]);

    assert.ok(activeTimers.size > 0);
    modal.destroy();
    assert.equal(activeTimers.size, 0);
  } finally {
    globalThis.setTimeout = origSetTimeout;
    globalThis.clearTimeout = origClearTimeout;
  }
});

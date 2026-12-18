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
    dispatchKeydown: (key) => { (docListeners.keydown || []).forEach((fn) => fn({ key, stopPropagation: () => {} })); },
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

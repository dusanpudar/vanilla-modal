const VALID_THEMES = new Set(["graphite", "midnight", "light"]);
const VALID_SIZES = new Set(["sm", "md", "lg"]);
const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

export function createModalManager(initialOptions = {}) {
  const doc = initialOptions.document || (typeof document !== "undefined" ? document : null);
  const config = {
    theme: VALID_THEMES.has(initialOptions.theme) ? initialOptions.theme : "graphite",
    closeOnEscape: initialOptions.closeOnEscape !== false,
    closeOnBackdrop: initialOptions.closeOnBackdrop !== false,
  };

  let seq = 0;
  let current = null;

  function setTheme(theme) {
    if (!VALID_THEMES.has(theme)) return config.theme;
    config.theme = theme;
    if (current) current.overlay.setAttribute("data-vm-theme", theme);
    return theme;
  }

  function close(result) {
    if (!current) return false;
    const entry = current;
    current = null;
    if (doc && typeof doc.removeEventListener === "function") {
      doc.removeEventListener("keydown", entry.onKey, true);
    }
    entry.overlay.classList.remove("is-open");
    entry.overlay.classList.add("is-leaving");
    setTimeout(() => {
      if (entry.overlay.parentNode) entry.overlay.parentNode.removeChild(entry.overlay);
    }, 190);
    if (entry.prevFocus && typeof entry.prevFocus.focus === "function") {
      entry.prevFocus.focus();
    }
    if (typeof entry.onClose === "function") entry.onClose(result);
    return true;
  }

  function open(options = {}) {
    if (!doc) throw new Error("vanilla-modal requires a DOM document");
    if (current) close();

    const id = ++seq;
    const titleId = `vm-title-${id}`;
    const descId = `vm-desc-${id}`;
    const size = VALID_SIZES.has(options.size) ? options.size : "md";
    const closeOnEscape = options.closeOnEscape !== undefined ? Boolean(options.closeOnEscape) : config.closeOnEscape;
    const closeOnBackdrop = options.closeOnBackdrop !== undefined ? Boolean(options.closeOnBackdrop) : config.closeOnBackdrop;
    const prevFocus = doc.activeElement || null;

    const overlay = doc.createElement("div");
    overlay.className = "vm-overlay";
    overlay.setAttribute("data-vm-theme", VALID_THEMES.has(options.theme) ? options.theme : config.theme);

    const dialog = doc.createElement("div");
    dialog.className = "vm-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", titleId);
    dialog.setAttribute("data-vm-size", size);

    const head = doc.createElement("header");
    head.className = "vm-head";
    const h2 = doc.createElement("h2");
    h2.className = "vm-title";
    h2.id = titleId;
    h2.textContent = String(options.title || "Dialog");
    head.appendChild(h2);

    if (options.dismissible !== false) {
      const xBtn = doc.createElement("button");
      xBtn.type = "button";
      xBtn.className = "vm-close";
      xBtn.setAttribute("aria-label", "Close dialog");
      xBtn.textContent = "×";
      xBtn.addEventListener("click", () => close(false));
      head.appendChild(xBtn);
    }

    const body = doc.createElement("div");
    body.className = "vm-body";
    body.id = descId;
    if (options.content && typeof options.content === "object" && options.content.tagName) {
      dialog.setAttribute("aria-describedby", descId);
      body.appendChild(options.content);
    } else if (options.message) {
      dialog.setAttribute("aria-describedby", descId);
      const p = doc.createElement("p");
      p.textContent = String(options.message);
      body.appendChild(p);
    }

    dialog.appendChild(head);
    dialog.appendChild(body);

    const actions = Array.isArray(options.actions) ? options.actions : [];
    if (actions.length) {
      const foot = doc.createElement("footer");
      foot.className = "vm-foot";
      for (const act of actions) {
        const btn = doc.createElement("button");
        btn.type = "button";
        btn.className = "vm-btn" + (act.kind === "primary" ? " vm-btn-primary" : act.kind === "danger" ? " vm-btn-danger" : "");
        btn.textContent = String(act.label || "OK");
        btn.addEventListener("click", () => {
          if (typeof act.onClick === "function") act.onClick();
          if (act.closeOnClick !== false) close(act.value !== undefined ? act.value : true);
        });
        foot.appendChild(btn);
      }
      dialog.appendChild(foot);
    }

    overlay.appendChild(dialog);
    (doc.body || doc.documentElement).appendChild(overlay);

    const onKey = (e) => {
      if (e.key === "Escape" && closeOnEscape) {
        if (typeof e.stopPropagation === "function") e.stopPropagation();
        close(false);
        return;
      }
      if (e.key === "Tab" && typeof dialog.querySelectorAll === "function") {
        const list = [...dialog.querySelectorAll(FOCUSABLE)];
        if (!list.length) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && doc.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && doc.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    if (closeOnBackdrop) {
      overlay.addEventListener("mousedown", (e) => {
        if (e.target === overlay) close(false);
      });
    }
    if (typeof doc.addEventListener === "function") {
      doc.addEventListener("keydown", onKey, true);
    }

    current = { overlay, dialog, onKey, prevFocus, onClose: options.onClose };

    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => overlay.classList.add("is-open"));
    } else {
      overlay.classList.add("is-open");
    }

    if (typeof dialog.querySelector === "function") {
      const firstFocus = dialog.querySelector(FOCUSABLE);
      if (firstFocus && typeof firstFocus.focus === "function") firstFocus.focus();
    }

    return { close };
  }

  function confirm(options = {}) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        resolve(Boolean(val));
      };
      open({
        ...options,
        actions: [
          { label: options.cancelLabel || "Cancel", value: false, onClick: () => done(false) },
          { label: options.confirmLabel || "Confirm", kind: options.danger ? "danger" : "primary", value: true, onClick: () => done(true) },
        ],
        onClose: (res) => done(res),
      });
    });
  }

  function destroy() {
    close(false);
  }

  return {
    open,
    confirm,
    close,
    setTheme,
    destroy,
    get isOpen() {
      return current !== null;
    },
  };
}

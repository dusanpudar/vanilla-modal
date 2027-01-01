const SVG_NS = "http://www.w3.org/2000/svg";
const VALID_THEMES = new Set(["graphite", "midnight", "light", "sunset", "ocean", "minimal"]);
const VALID_SIZES = new Set(["sm", "md", "lg"]);
const VALID_TONES = new Set(["info", "success", "warning", "error"]);
const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

const ICON_PATHS = {
  info: ["M12 16v-4", "M12 8h.01", "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0 -18"],
  success: ["M5 12l5 5l10 -10"],
  warning: ["M12 9v4", "M12 17h.01", "M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0z"],
  error: ["M18 6l-12 12", "M6 6l12 12"],
};

const CHIMES = {
  info: [[523.25, 0, 0.11]],
  success: [[523.25, 0, 0.09], [659.25, 0.07, 0.14]],
  warning: [[440, 0, 0.09], [392, 0.08, 0.14]],
  error: [[329.63, 0, 0.1], [246.94, 0.09, 0.16]],
};

let sharedAudioCtx = null;

function playChime(tone) {
  try {
    const AudioCtx = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === "suspended" && typeof sharedAudioCtx.resume === "function") {
      sharedAudioCtx.resume().catch(() => {});
    }
    const notes = CHIMES[tone] || CHIMES.info;
    const now = sharedAudioCtx.currentTime;
    for (const [freq, offset, dur] of notes) {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.04, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    }
  } catch (e) { /* audio blocked or unsupported */ }
}

function createIcon(doc, tone) {
  const badge = doc.createElement("span");
  badge.className = "vm-icon-badge";
  badge.setAttribute("aria-hidden", "true");
  if (typeof doc.createElementNS !== "function") return badge;

  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "vm-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");

  for (const d of ICON_PATHS[tone] || ICON_PATHS.info) {
    const path = doc.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  badge.appendChild(svg);
  return badge;
}

export function createModalManager(initialOptions = {}) {
  const doc = initialOptions.document || (typeof document !== "undefined" ? document : null);
  const config = {
    theme: VALID_THEMES.has(initialOptions.theme) ? initialOptions.theme : "graphite",
    size: VALID_SIZES.has(initialOptions.size) ? initialOptions.size : "md",
    closeOnEscape: initialOptions.closeOnEscape !== false,
    closeOnBackdrop: initialOptions.closeOnBackdrop !== false,
    sound: Boolean(initialOptions.sound),
  };

  let seq = 0;
  let current = null;
  const leaveTimers = new Set();

  function setTheme(theme) {
    if (!VALID_THEMES.has(theme)) return config.theme;
    config.theme = theme;
    if (current) current.overlay.setAttribute("data-vm-theme", theme);
    return theme;
  }

  function setSize(size) {
    if (!VALID_SIZES.has(size)) return config.size;
    config.size = size;
    if (current) current.dialog.setAttribute("data-vm-size", size);
    return size;
  }

  function setSound(enabled) {
    config.sound = Boolean(enabled);
    return config.sound;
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
    const leaveTimer = setTimeout(() => {
      leaveTimers.delete(leaveTimer);
      if (entry.overlay.parentNode) entry.overlay.parentNode.removeChild(entry.overlay);
    }, 200);
    leaveTimers.add(leaveTimer);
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
    const size = VALID_SIZES.has(options.size) ? options.size : config.size;
    const tone = VALID_TONES.has(options.tone) ? options.tone : "info";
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
    dialog.setAttribute("data-vm-tone", tone);

    const head = doc.createElement("header");
    head.className = "vm-head";
    const headMain = doc.createElement("div");
    headMain.className = "vm-head-main";
    headMain.appendChild(createIcon(doc, tone));

    const h2 = doc.createElement("h2");
    h2.className = "vm-title";
    h2.id = titleId;
    h2.textContent = String(options.title || "Dialog");
    headMain.appendChild(h2);
    head.appendChild(headMain);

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
        const idx = list.indexOf(doc.activeElement);
        if (e.shiftKey && (idx === 0 || idx === -1)) {
          if (typeof e.preventDefault === "function") e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (idx === list.length - 1 || idx === -1)) {
          if (typeof e.preventDefault === "function") e.preventDefault();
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

    if (options.sound !== undefined ? Boolean(options.sound) : config.sound) {
      playChime(tone);
    }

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
        tone: options.danger ? "error" : "warning",
        ...options,
        actions: [
          { label: options.cancelLabel || "Cancel", value: false, onClick: () => done(false) },
          { label: options.confirmLabel || "Confirm", kind: options.danger ? "danger" : "primary", value: true, onClick: () => done(true) },
        ],
        onClose: (res) => {
          const confirmed = Boolean(res);
          done(confirmed);
          if (typeof options.onClose === "function") options.onClose(confirmed);
        },
      });
    });
  }

  function destroy() {
    close(false);
    for (const timer of leaveTimers) clearTimeout(timer);
    leaveTimers.clear();
  }

  return {
    open,
    confirm,
    close,
    setTheme,
    setSize,
    setSound,
    destroy,
    get isOpen() {
      return current !== null;
    },
  };
}

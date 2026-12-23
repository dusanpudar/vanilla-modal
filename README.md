<div align="center">

<img src=".github/assets/preview.jpg" width="880" alt="vanilla-modal interactive confirmation dialog preview">

# vanilla-modal

**Zero-dependency, accessible, CSP-safe modal and confirm dialog library in pure Vanilla JS.**

A lightweight dialog manager featuring frosted-glass surfaces, SVG status icons, circular `Tab` focus trapping, Promise-based `confirm()` dialogs, optional Web Audio chimes, and six built-in CSS themes.

[![CI](https://github.com/dusanpudar/vanilla-modal/actions/workflows/ci.yml/badge.svg?style=flat-square)](https://github.com/dusanpudar/vanilla-modal/actions/workflows/ci.yml)
![Runtime dependencies: 0](https://img.shields.io/badge/runtime%20dependencies-0-c5f467?labelColor=17191c&style=flat-square)
![Accessibility: Focus Trap + ARIA](https://img.shields.io/badge/a11y-focus%20trap%20%2B%20ARIA-c5f467?labelColor=17191c&style=flat-square)
![License: MIT](https://img.shields.io/badge/license-MIT-f3f4f2?labelColor=17191c&style=flat-square)

[Live Playground](https://pudar.me/vanilla-modal/) · [Security Policy](./SECURITY.md) · [Portfolio](https://pudar.me)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Previews](#previews)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [License & Credits](#license--credits)

## Overview

`vanilla-modal` provides accessible `<dialog>`-style overlays and async `confirm()` prompts without framework runtimes or `innerHTML`. It traps keyboard focus inside the active dialog and restores focus to the trigger element when dismissed.

## Features

- **CSP and XSS safe:** Writes titles, messages, and button labels exclusively via `textContent` and `createElement()`.
- **Accessible focus management:** Sets `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, circular `Tab` / `Shift+Tab` focus trapping, `Escape` dismissal, and focus restoration.
- **Promise-based `confirm()`:** Clean async confirmation flow with `confirmLabel`, `cancelLabel`, and `danger` variants.
- **Six themes and three sizes:** Supports `graphite`, `midnight`, `light`, `sunset`, `ocean`, and `minimal` themes, `info`/`success`/`warning`/`error` tones with SVG icons, and `sm`, `md`, and `lg` widths.
- **Optional Web Audio chimes:** Synthesizes subtle dialog tones via `AudioContext` when `sound: true` is enabled, requiring zero audio files.
- **Triple module packaging:** Builds `ESM`, `CommonJS`, `IIFE`, CSS, and TypeScript `.d.ts` declarations.

## Tech Stack

- **Library:** Vanilla JavaScript (`ES2022`), CSS3 Custom Properties
- **Build & Testing:** Node.js (`>=20`), `node:test`, custom build script (`scripts/build.mjs`)
- **CI & Hosting:** GitHub Actions (Node 20 & 22), GitHub Pages (`demo/index.html`)

## Previews

<div align="center">
  <img src=".github/assets/preview.png" width="900" alt="vanilla-modal interactive playground showing frosted-glass confirm dialog and theme switcher">
</div>

## Getting Started

### Prerequisites

- **Node.js** `>=20`

### Installation

```bash
git clone https://github.com/dusanpudar/vanilla-modal.git
cd vanilla-modal
```

### Usage

```js
import { createModalManager } from "vanilla-modal";
import "vanilla-modal/css";

const modal = createModalManager({ theme: "graphite" });

const confirmed = await modal.confirm({
  title: "Delete webhook?",
  message: "This cannot be undone.",
  confirmLabel: "Delete",
  danger: true,
});
```

```bash
npm run build    # Build ESM, CJS, IIFE, CSS, and .d.ts into dist/
npm test         # Run node:test unit tests
npm run check    # Run build and tests together
```

## Project Structure

```text
vanilla-modal/
├── .github/
│   ├── workflows/ci.yml      Node 20/22 test matrix and GitHub Pages deploy
│   └── dependabot.yml        Weekly GitHub Actions updates
├── demo/
│   └── index.html            Interactive playground published to GitHub Pages
├── scripts/
│   └── build.mjs             Generates dist/ bundles and TypeScript types
├── src/
│   ├── index.mjs             Modal manager, focus trap, confirm() Promise API
│   └── vanilla-modal.css     Themes, backdrop blur, dialog sizing
├── test/
│   └── modal.test.mjs        Unit tests using node:test and a mock DOM
├── LICENSE                   MIT License
├── SECURITY.md               CSP/XSS guarantees and vulnerability reporting
├── package.json
└── README.md
```

## License & Credits

Licensed under the [MIT License](./LICENSE).

© 2026 [Dušan Pudar](https://pudar.me).

---

Built with care.

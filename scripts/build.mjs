import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
fs.mkdirSync(dist, { recursive: true });

const esm = fs.readFileSync(path.join(root, "src", "index.mjs"), "utf8");
const css = fs.readFileSync(path.join(root, "src", "vanilla-modal.css"), "utf8");

fs.writeFileSync(path.join(dist, "vanilla-modal.mjs"), esm, "utf8");
fs.writeFileSync(path.join(dist, "vanilla-modal.css"), css, "utf8");

const cjs = esm.replace("export function createModalManager", "function createModalManager") + "\nmodule.exports = { createModalManager };\n";
fs.writeFileSync(path.join(dist, "vanilla-modal.cjs"), cjs, "utf8");

const globalBundle = `(function (global) {\n  "use strict";\n${esm.replace("export function createModalManager", "  function createModalManager").replace(/\n/g, "\n  ")}\n  global.VanillaModal = { createModalManager: createModalManager };\n})(typeof window !== "undefined" ? window : globalThis);\n`;
fs.writeFileSync(path.join(dist, "vanilla-modal.global.js"), globalBundle, "utf8");

const dts = `export type ModalTheme = "graphite" | "midnight" | "light" | "sunset" | "ocean" | "minimal";
export type ModalSize = "sm" | "md" | "lg";
export type ModalTone = "info" | "success" | "warning" | "error";

export interface ModalAction {
  label: string;
  kind?: "default" | "primary" | "danger";
  value?: unknown;
  closeOnClick?: boolean;
  onClick?: () => void;
}

export interface ModalOptions {
  title?: string;
  message?: string;
  content?: HTMLElement;
  size?: ModalSize;
  theme?: ModalTheme;
  tone?: ModalTone;
  sound?: boolean;
  dismissible?: boolean;
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
  actions?: ModalAction[];
  onClose?: (result: unknown) => void;
}

export interface ConfirmOptions extends Omit<ModalOptions, "actions"> {
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface ModalManagerConfig {
  theme?: ModalTheme;
  size?: ModalSize;
  sound?: boolean;
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
  document?: Document;
}

export interface ModalManager {
  open(options?: ModalOptions): { close: (result?: unknown) => boolean };
  confirm(options?: ConfirmOptions): Promise<boolean>;
  close(result?: unknown): boolean;
  setTheme(theme: ModalTheme): ModalTheme;
  setSize(size: ModalSize): ModalSize;
  setSound(enabled: boolean): boolean;
  destroy(): void;
  readonly isOpen: boolean;
}

export function createModalManager(initialOptions?: ModalManagerConfig): ModalManager;
`;
fs.writeFileSync(path.join(dist, "index.d.ts"), dts, "utf8");
console.log("Built dist/vanilla-modal.{mjs,cjs,global.js,css} and index.d.ts");

# Security Policy

## Security Guarantees

`vanilla-modal` is designed for strict Content Security Policy (CSP) environments:

- **Zero `innerHTML` / `eval`:** Titles, descriptions, and button labels are written strictly via `textContent` and `document.createElement()`.
- **Zero runtime dependencies:** No external runtime packages.
- **No inline styles or script injection:** Styling uses CSS custom properties (`--vm-*`).

## Reporting a Vulnerability

Please report security issues privately to **contact@pudar.me** instead of opening a public issue.

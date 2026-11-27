# Jarvis OS — Engineering Rules & Standards

These rules govern every phase of Jarvis OS development. Violations are treated as build blockers.

---

## 1. Zero Hallucination & Complete Code Policy

- **No Placeholder Comments:** Never write `// TODO`, `// add logic here`, `// implement later`, or stubbed empty handlers. Every exported function, component, and type must be 100% complete and executable.
- **Official APIs Only:** Use only verified, documented APIs from React, TypeScript, Tailwind CSS v4, `@phosphor-icons/react`, and `@capacitor/*`. Do not invent non-existent props, hooks, or Capacitor plugin methods.
- **Strict TypeScript:** Avoid `any`, implicit `undefined` access, and unchecked casts. All cross-layer domain models live in `src/types/jarvis.ts`.
- **Clean Architecture Boundaries:** Keep pure formatting, validation, and calculation logic under `src/utils/` so it can be unit-tested deterministically with `node:test`. Keep UI components modular under `src/components/`.

---

## 2. Stack Restrictions

- **Allowed Frontend Stack:** React (Vite SPA), TypeScript, Tailwind CSS, `@phosphor-icons/react`, Capacitor 6 (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`).
- **Allowed Online Escalation:** Strictly opt-in client-side BYOK keys (Gemini, Groq, OpenRouter) only. Jarvis OS is 100% offline-first.
- **Prohibited Stack:** Never install or import Firebase, Material Icons, Lucide icons (in app code), or Next.js server-only features.

---

## 3. Mobile-First 390px Layout Constraints

- **Zero Horizontal Overflow:** At a `390px` viewport width, `document.documentElement.scrollWidth` must never exceed `390px`.
- **Safe-Area Support:** Account for iOS/Android status bars and gesture navigation bars via `viewport-fit=cover` and `env(safe-area-inset-*)`.
- **Touch Ergonomics:** Every interactive element (`<button>`, tab item, disclosure trigger) must maintain a minimum `44px x 44px` hit area.
- **Sticky Surface Cap:** Combined fixed/sticky chrome (top status bar + bottom navigation dock) must stay compact and preserve at least 85% of viewport height for scrollable content on mobile.
- **Responsive Expansion:** Scale gracefully from `390px` mobile to desktop viewports without trapping content inside a rigid narrow strip or breaking alignment.

---

## 4. Accessibility & Copy Discipline

- **Semantic HTML First:** Use `<header>`, `<main>`, `<nav>`, `<footer>`, `<section>`, `<button>`, and ARIA tablist roles (`role="tablist"`, `role="tab"`, `role="tabpanel"`). Never use clickable `<div>` elements.
- **Focus Visibility:** Every interactive control must display a crisp `focus-visible` outline for keyboard and switch-access users.
- **Motion Safety:** Honor `@media (prefers-reduced-motion: reduce)` and animate only compositor properties (`transform`, `opacity`).
- **Copy Discipline:** Keep top status bar telemetry copy free of hyphens (`-`). Avoid pseudo-code decorations (`//`, `>_`, snake_case headings) in user-facing labels.

---

## 5. Atomic Phase Discipline

- Respect the active phase boundary documented in `TASKS.md`.
- Do not scaffold native Rust/C++/Kotlin directories or unrequested feature screens before their scheduled phase.
- Update `TASKS.md` and `MEMORY.md` at the completion of each phase.

# Jarvis OS — Visual Design System

This specification locks the visual language of Jarvis OS across every screen and phase.

---

## 1. Flat Dark Surface Palette

**Rule:** Flat dark surfaces ONLY. **Zero background gradients** (no linear, radial, or conic gradients anywhere in CSS or inline styles).

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--surface-canvas` | `#000000` | Primary application background & Android window background |
| `--surface-obsidian` | `#131209` | Warm dark accent container (active telemetry highlight & focal wells) |
| `--surface-1` | `#181818` | Floating chrome (`TopStatusBar`, `BottomNav`) & primary cards |
| `--surface-2` | `#1F1F1F` | Secondary nested panels, active tab wells, subtle interactive surfaces |
| `--surface-3` | `#272727` | Subtle 4-sided borders, hairline dividers, hovered controls |
| `--surface-4` | `#313131` | Elevated borders, focus surfaces, high-intent active pills |

### Foreground & Semantic Text Tokens

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--text-primary` | `#F5F5F4` | Primary headings, active navigation labels |
| `--text-secondary` | `#A8A8A6` | Body prose, supporting descriptions |
| `--text-muted` | `#8C8C89` | Captions, phase metadata, subtle footer attribution |
| `--accent-emerald` | `#10B981` | Active state, NPU ready, task completed, Online Instant |
| `--accent-cyan` | `#06B6D4` | Voice core, Track 1 fast route, floating HUD acoustic pulse |
| `--accent-amber` | `#F59E0B` | Offline queued tasks, Track 2 local LLM warm state |
| `--accent-red` | `#EF4444` | Lock state, missing BYOK alert, destructive actions |

---

## 2. Typography System

**Rule:** ONLY `'Geist'` (UI & prose) and `'Geist Mono'` (telemetry, memory metrics, numeric values).
- **Zero Italics:** `font-style: normal` globally. Never italicize any text.
- **Weight Ceiling:** Maximum font weight is **Semibold (`600`)**. Never use `700` (Bold) or heavier.
- **Wrapping:** Headings use `text-wrap: balance`; body paragraphs use `text-wrap: pretty`.
- **Tabular Numerals:** All hardware metrics and counts apply `font-variant-numeric: tabular-nums`.

### Reusable Typography Scale (`src/index.css`)

| Utility Class | Font Family | Size / Line Height | Weight | Tracking |
| :--- | :--- | :--- | :--- | :--- |
| `.heading-4` | Geist | `1.5rem` (`24px`) / `2rem` (`32px`) | `600` | `-0.02em` |
| `.heading-5` | Geist | `1.25rem` (`20px`) / `1.75rem` (`28px`) | `600` | `-0.015em` |
| `.title-2` | Geist | `1.125rem` (`18px`) / `1.5rem` (`24px`) | `600` | `-0.01em` |
| `.title-3` | Geist | `1rem` (`16px`) / `1.5rem` (`24px`) | `600` | `-0.01em` |
| `.title-4` | Geist | `0.875rem` (`14px`) / `1.25rem` (`20px`) | `600` | `-0.005em` |
| `.body-4` | Geist | `1rem` (`16px`) / `1.5rem` (`24px`) | `400` | `0em` |
| `.body-5` | Geist | `0.875rem` (`14px`) / `1.25rem` (`20px`) | `400` | `0em` |
| `.body-6` | Geist | `0.75rem` (`12px`) / `1rem` (`16px`) | `400` | `0.005em` |
| `.button-md` | Geist | `0.875rem` (`14px`) / `1.25rem` (`20px`) | `500` | `0em` |
| `.button-sm` | Geist | `0.75rem` (`12px`) / `1rem` (`16px`) | `500` | `0.005em` |
| `.caption-3` | Geist Mono | `0.75rem` (`12px`) / `1rem` (`16px`) | `500` | `0.01em` |
| `.caption-4` | Geist Mono | `0.6875rem` (`11px`) / `1rem` (`16px`) | `500` | `0.01em` |
| `.caption-5` | Geist Mono | `0.625rem` (`10px`) / `0.875rem` (`14px`) | `500` | `0.02em` |

---

## 3. Iconography

- **Library:** Exclusively `@phosphor-icons/react`.
- **Weights:** Use `regular` for inactive navigation and quiet affordances; `fill` or `duotone` strictly for active navigation selection.
- **Prohibited:** Material Icons, Lucide Icons, and decorative emoji.

---

## 4. Spacing Scale & Border Geometry

### Approved Spacing Scale

Only use these discrete spacing steps:
`2px` · `4px` · `8px` · `12px` · `16px` · `24px` · `32px` · `40px` · `48px`

### Border Policy

- **Full 4-Sided Borders or None:** Every bordered card, floating bar, and container uses a uniform 4-sided `1px solid` border (`#272727` or `#313131`).
- **Banned:** Single-sided borders (`border-l-4`, `border-b`, `border-t`) on cards or floating shells.

### Nested Radius Formula

Every nested surface strictly computes its inner radius from its parent:

```text
r_inner = max(0, r_outer - gap)
```

Examples enforced in Phase 1:
- Floating Bottom Navigation Dock: `outer = 20px`, `padding = 8px` -> Active Tab Item: `inner = 12px`.
- Primary Shell Card: `outer = 16px`, `padding = 8px` -> Inner Sub-Container: `inner = 8px`.
- Primary Shell Card: `outer = 20px`, `padding = 12px` -> Inner Icon Box / Row: `inner = 8px`.

---

## 5. Weighted Motion Specification

- **Easing Curve:** `cubic-bezier(0.22, 1, 0.36, 1)`
- **Animated Properties:** Strictly `transform` and `opacity` (compositor-only).
- **Press Feedback:** Interactive tabs and action buttons apply `active:scale-[0.98]` for crisp physical feedback.
- **Reduced Motion:** Transitions collapse to `0.01ms` under `prefers-reduced-motion: reduce`.

# The Dawn Desk — ECHO AI (Workshop No. 1)

[![Live demo](https://img.shields.io/badge/Live%20demo-Open%20now-E9A13B?style=flat-square)](https://beingcrazyasalways.github.io/echo-ai-assistant/) [![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE) ![Last commit](https://img.shields.io/github/last-commit/beingcrazyasalways/echo-ai-assistant?style=flat-square)

**▶ Try it live:** https://beingcrazyasalways.github.io/echo-ai-assistant/ — no install, runs in your browser.

![ECHO AI screenshot](docs/screenshot.webp)


**Part of [The Builder's Atlas](https://beingcrazyasalways.github.io/Suryansh-Portfolio/#projects)** — Suryansh Thakur's playable portfolio. Workshop No. 1 of 8.

A working front-end demo of an AI-style work assistant that helps you capture tasks, understand what to do next, and plan a realistic day — without burning out. In the Atlas it is **The Dawn Desk**: a calm morning planner with a thin sunrise arc, a day-timeline ribbon, and soft rounded cards.

> **Honest framing:** front-end demo — sample data, runs locally in your browser (`localStorage`). There is no backend, no account, and no live AI or API call. The "intelligence" is transparent client-side logic (scoring, heuristics and scheduling rules) that you can read in `app.js`.

> **Languages / 言語:** This demo is bilingual — use the **EN / 日本語** switcher in the Atlas strip, or open it with `?lang=ja` (English: `?lang=en`). The choice is remembered on this device (`localStorage` key `atlas-lang`). Task categories, priorities and stored data stay in canonical English internally; only display text changes, and tasks you typed are never translated. / このデモは英語・日本語の2言語対応です。アトラスストリップの **EN / 日本語** スイッチャー、または `?lang=ja` で開いてください（英語は `?lang=en`）。選択はこのデバイスに保存されます（`localStorage` の `atlas-lang`）。カテゴリや優先度などの内部データは英語のまま保持され、表示テキストのみが切り替わります。入力したタスクが翻訳されることはありません。

## Workshop identity & palette

- **Workshop:** No. 1 — The Dawn Desk · ECHO AI — Intelligent Work Assistant
- **Fonts:** Fraunces (display) + Nunito Sans (body), via Google Fonts
- **Motif:** sun-arc line-work, day-timeline ribbon (06:00 Dawn → 19:00 Rest), dashed route divider, stamp-in title
- **Dual theme:** dark "Midnight Atlas" (default) and light "Daylight Atlas", toggled with the **◐ Theme** button in the Atlas strip; your choice persists in `localStorage` (`atlas-theme`)

| Token | Midnight (dark) | Daylight (light) |
|---|---|---|
| Background | `#0B0C0E` | `#FAF8F3` |
| Panel | `#141619` | `#FFFFFF` |
| Raised | `#1C1F23` | `#F1EEE6` |
| Hairline | `#2A2E33` | `#E2DED3` |
| Text | `#EDE9E1` | `#17181A` |
| Muted | `#9BA1A8` | `#5C6268` |
| Accent (Dawn Apricot) | `#E8B08A` | `#B96F3E` |

## What it does

ECHO AI monitors your day-to-day tasks and actively helps you carry them out:

- **Captures tasks** with title, notes, due date/time, estimated minutes, priority and energy level.
- **Auto-categorises** each task into Work / Study / Personal / Health using keyword heuristics (try "client meeting", "study notes" or "gym workout" and watch it detect the category live). You can override the category on any task.
- **Suggests next steps** by analysing your list on-device: the next best task to start, overdue items, high-priority clustering, quick wins under 15 minutes, energy-matched tasks, and overload warnings when a day has more than six tasks.
- **Plans your day** into a time-blocked timeline — high-priority work first, quick wins for momentum, and real breaks woven in automatically (with a longer reset break after four blocks).
- **Supports well-being**: overload alerts, break reminders, a "no health task today" nudge with one-click fix, and a focus streak that rewards consistency over intensity.

Everything runs in the browser. There is no backend, no account, and no fake AI API call — the "intelligence" is transparent, honest client-side logic (scoring, heuristics and scheduling rules) that you can read in `app.js`.

## Capstone context

ECHO AI began as **Suryansh Thakur's B.Tech capstone project**: an AI agent concept that monitors day-to-day work-related tasks, suggests next steps and helps carry them out, improving work proficiency while supporting mental well-being by reducing task overload.

This repository is an **honest front-end demo/rebuild of that capstone concept**. It recreates the core experience — task monitoring, next-step suggestions, day planning and well-being nudges — as a polished, fully working web app using only client-side logic. It is a demonstration of the concept and the front-end craft, not a claim of a deployed AI backend.

## Features

- Task capture: title, optional notes, due date & time, estimated minutes, priority (High/Medium/Low), energy level (Low/Medium/High)
- Smart auto-categorisation (Work / Study / Personal / Health) with live detection feedback and per-task override
- Category chips and filters (All / Work / Study / Personal / Health / Open / Done)
- ECHO suggestions panel:
  - Next-best-task ranking (priority + overdue + due-today + quick-win + energy match scoring)
  - Overdue detection with one-click defer
  - Overload detection (>6 tasks/day) with a well-being nudge to defer or split
  - High-priority clustering warning (≥3 competing high-priority tasks)
  - Quick wins (≤15 min) surfaced for momentum
  - Energy-aware matching against your current energy
  - Missing health-task nudge with one-click "add a walk"
- "Plan my day": generates a time-blocked timeline from a chosen start time, inserts breaks automatically, and lets you complete or skip each block
- Task states: complete, reopen, defer to tomorrow, delete — all persisted in `localStorage`
- Stats header: tasks done today, overall completion % with progress bar, focus streak (consecutive days with ≥1 completion), and a daily progress ring
- Well-being panel: load assessment, priority-pressure warning, break tracking, streak encouragement
- Sample starter tasks on first load, clearly labelled as demo data and removable in one click
- Keyboard friendly (Enter to add), accessible labels and live regions, `prefers-reduced-motion` respected
- Dual theme (Midnight / Daylight Atlas), responsive from phones to large displays, 44px+ touch targets

## Tech used

- **HTML5** — semantic markup, accessible form labels and ARIA live regions
- **CSS3** — custom properties for dual theming, responsive grid, progress ring (SVG), reduced-motion support
- **Vanilla JavaScript** — no frameworks; keyword categorisation, task scoring, scheduling engine, DOM rendering. All user-entered text is escaped (`escapeHtml`) before DOM insertion
- **localStorage** — guarded persistence for tasks, completion history (streaks) and the daily plan, with an in-memory fallback
- **Google Fonts** (Fraunces + Nunito Sans) via CDN — the only external requests; a strict Content-Security-Policy meta tag allows only this origin and Google Fonts

## How to run

No build step and no dependencies.

**Option 1 — just open it:** double-click `index.html` in your file manager, or open it in any modern browser.

**Option 2 — any static server:**

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

**Option 3 — GitHub Pages:** push this folder to a GitHub repository, then enable **Settings → Pages → Deploy from branch** (root folder). The app works as-is on Pages since it is fully static.

> Note: tasks are stored in your browser's localStorage, per browser/origin. Clearing site data resets the demo (sample tasks will load again on next visit).

## Project structure

```
echo-ai-assistant/
├── index.html    # Atlas strip, Dawn Desk masthead, stats, task form, task list, suggestions, day plan
├── style.css     # Dual-theme Midnight/Daylight Atlas styling, sun-arc motif, responsive layout
├── theme-init.js # Sets data-theme before paint (stored choice → system preference → dark) and wires the ◐ Theme toggle
├── app.js        # Categorisation, scoring, suggestions engine, day planner, storage (unchanged from the original build)
└── README.md     # This file
```

## How the "intelligence" works

- **Categorisation** scores each category by counting keyword matches in the title + notes (e.g. *meeting, report, ticket* → Work; *study, exam, revise* → Study; *gym, walk, meditate* → Health) and picks the best match, defaulting to Personal.
- **Next-best-task scoring** combines priority weight, an overdue bonus, a due-today bonus, a quick-win bonus and an energy-match bonus.
- **Day planning** sorts today's open tasks by that score, lays them out sequentially from your start time using each task's estimated duration, and inserts a 10-minute break after ~50 minutes of work (25 minutes after four blocks).

## Future scope

- Optional real AI backend (LLM-powered natural-language task parsing and smarter suggestions)
- Calendar integration (Google Calendar / Outlook) for true availability-aware planning
- Recurring tasks, reminders and notifications
- Weekly review: completion trends, category balance and well-being insights over time
- Multi-device sync with user accounts
- Voice capture ("ECHO, add a task…") and a mobile companion app
- Team mode: shared boards with workload balancing across members

## Author

**Suryansh Thakur** — B.Tech, Computer Science & Engineering (Cyber Security), Lovely Professional University.
Front-end demo/rebuild of the ECHO AI capstone concept. Part of [The Builder's Atlas](https://beingcrazyasalways.github.io/Suryansh-Portfolio/#projects).

## License

MIT — free to use, learn from and build on.

## Engineering notes

- Categorisation is transparent keyword scoring: each category earns a point per matched keyword and the highest score wins, with the matched keyword shown to the user — no black box.
- Day ordering uses a priority weight plus an overdue boost (+20), so late tasks surface first without hiding everything else.
- Stored data stays in canonical English; only display text localises (EN/JA), so switching language never corrupts user data.
- State persists in `localStorage` with seeded sample tasks on first run; there is no backend and no network call.

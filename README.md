# ECHO AI — Intelligent Work Assistant

A working front-end demo of an AI-style work assistant that helps you capture tasks, understand what to do next, and plan a realistic day — without burning out.

![Status](https://img.shields.io/badge/status-working%20demo-8b5cf6) ![Stack](https://img.shields.io/badge/stack-HTML%20%7C%20CSS%20%7C%20Vanilla%20JS-22d3ee)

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
- Fully responsive dark premium UI with a violet → cyan gradient theme

## Tech used

- **HTML5** — semantic markup, accessible form labels and ARIA live regions
- **CSS3** — custom properties, gradients, responsive grid, progress ring (SVG), reduced-motion support
- **Vanilla JavaScript** — no frameworks; keyword categorisation, task scoring, scheduling engine, DOM rendering
- **localStorage** — guarded persistence for tasks, completion history (streaks) and the daily plan, with an in-memory fallback
- **Google Fonts** (Inter + Sora) via CDN

## How to run

No build step and no dependencies.

**Option 1 — just open it:**

```bash
# clone or download this folder, then open:
index.html
```

Double-click `index.html` in your file manager, or open it in any modern browser.

**Option 2 — any static server:**

```bash
# Python
python3 -m http.server 8000

# Node (if you have it)
npx serve .
```

Then visit `http://localhost:8000`.

**Option 3 — GitHub Pages:** push this folder to a GitHub repository, then enable **Settings → Pages → Deploy from branch** (root folder). The app works as-is on Pages since it is fully static.

> Note: tasks are stored in your browser's localStorage, per browser/origin. Clearing site data resets the demo (sample tasks will load again on next visit).

## Screenshots

<!-- Replace these placeholders with real screenshots after deploying. -->

| View | Screenshot |
| --- | --- |
| Dashboard & stats header | _Placeholder — add `screenshots/dashboard.png`_ |
| ECHO suggestions panel | _Placeholder — add `screenshots/suggestions.png`_ |
| Time-blocked day plan | _Placeholder — add `screenshots/day-plan.png`_ |
| Mobile layout | _Placeholder — add `screenshots/mobile.png`_ |

## Project structure

```
echo-ai-assistant/
├── index.html   # Page structure: stats, task form, task list, suggestions, day plan
├── style.css    # Dark violet→cyan theme, responsive layout, progress ring
├── app.js       # Categorisation, scoring, suggestions engine, day planner, storage
└── README.md    # This file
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
Front-end demo/rebuild of the ECHO AI capstone concept.

## License

MIT — free to use, learn from and build on.

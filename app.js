'use strict';

/* ECHO AI — Intelligent Work Assistant (front-end demo)
   All logic runs client-side. No backend, no network calls.
   State persists in localStorage (guarded, with in-memory fallback). */

var TASKS_KEY = 'echo_ai_tasks_v1';
var HISTORY_KEY = 'echo_ai_history_v1';
var PLAN_KEY = 'echo_ai_plan_v1';

/* ---------- Safe storage ---------- */
var memoryStore = {};
function storageGet(key) {
  try {
    var v = window.localStorage.getItem(key);
    return v === null ? null : JSON.parse(v);
  } catch (e) {
    return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
  }
}
function storageSet(key, value) {
  memoryStore[key] = value;
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* in-memory fallback already set */ }
}
function storageHas(key) {
  try { return window.localStorage.getItem(key) !== null; }
  catch (e) { return Object.prototype.hasOwnProperty.call(memoryStore, key); }
}

/* ---------- Date helpers ---------- */
function pad(n) { return String(n).padStart(2, '0'); }
function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function todayStr() { return dateStr(new Date()); }
function addDaysStr(baseStr, days) {
  var parts = baseStr.split('-').map(Number);
  var d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + days);
  return dateStr(d);
}
function friendlyDate(s) {
  if (!s) return 'No due date';
  var t = todayStr();
  if (s === t) return 'Today';
  if (s === addDaysStr(t, 1)) return 'Tomorrow';
  if (s === addDaysStr(t, -1)) return 'Yesterday';
  var parts = s.split('-').map(Number);
  var d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}
function dueDateTime(task) {
  if (!task.due) return null;
  var time = task.time || '23:59';
  var dp = task.due.split('-').map(Number);
  var tp = time.split(':').map(Number);
  return new Date(dp[0], dp[1] - 1, dp[2], tp[0] || 0, tp[1] || 0);
}
function isOverdue(task) {
  if (task.status === 'done') return false;
  var dt = dueDateTime(task);
  return dt !== null && dt.getTime() < Date.now();
}
function isDueTodayOrOverdue(task) {
  if (!task.due) return true; /* undated tasks count toward today's load */
  return task.due <= todayStr();
}
function minutesToTime(mins) {
  var h = Math.floor(mins / 60) % 24;
  var m = mins % 60;
  var suffix = h >= 12 ? 'PM' : 'AM';
  var h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + ':' + pad(m) + ' ' + suffix;
}
function timeInputToMinutes(value) {
  if (!value) return 9 * 60;
  var p = value.split(':').map(Number);
  return (p[0] || 0) * 60 + (p[1] || 0);
}

/* ---------- Smart categorisation (keyword heuristics) ---------- */
var CATEGORY_KEYWORDS = {
  Work: ['meeting', 'report', 'email', 'client', 'project', 'deadline', 'presentation', 'code', 'coding', 'deploy', 'standup', 'call', 'review', 'crm', 'ticket', 'office', 'interview', 'resume', 'cv', 'proposal', 'invoice', 'bug', 'debug', 'sprint', 'manager', 'colleague', 'work'],
  Study: ['study', 'read', 'assignment', 'exam', 'lecture', 'course', 'learn', 'practice', 'homework', 'revise', 'revision', 'tutorial', 'notes', 'class', 'quiz', 'research', 'chapter', 'certification', 'cybersecurity', 'python', 'dsa'],
  Health: ['walk', 'gym', 'exercise', 'yoga', 'doctor', 'medicine', 'sleep', 'water', 'meditate', 'meditation', 'run', 'running', 'workout', 'therapy', 'stretch', 'health', 'dentist', 'breathing'],
  Personal: ['buy', 'groceries', 'grocery', 'family', 'friend', 'birthday', 'bill', 'clean', 'travel', 'movie', 'shopping', 'gift', 'call mom', 'laundry', 'cook', 'dinner', 'bank', 'passport', 'home']
};

function categorise(text) {
  var lower = ' ' + String(text || '').toLowerCase() + ' ';
  var best = { category: 'Personal', keyword: null, score: 0 };
  var order = ['Work', 'Study', 'Health', 'Personal'];
  order.forEach(function (cat) {
    var score = 0;
    var hit = null;
    CATEGORY_KEYWORDS[cat].forEach(function (kw) {
      if (lower.indexOf(kw) !== -1) { score += 1; if (!hit) hit = kw; }
    });
    if (score > best.score) best = { category: cat, keyword: hit, score: score };
  });
  return best;
}

/* ---------- State ---------- */
var tasks = [];
var history = []; /* array of YYYY-MM-DD strings with >=1 completion */
var plan = null;  /* { date, blocks: [...] } */
var activeFilter = 'All';
var toastTimer = null;

function uid() { return 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }

function saveAll() {
  storageSet(TASKS_KEY, tasks);
  storageSet(HISTORY_KEY, history);
  storageSet(PLAN_KEY, plan);
}

function seedDemoTasks() {
  var t = todayStr();
  var y = addDaysStr(t, -1);
  var tm = addDaysStr(t, 1);
  function mk(title, notes, due, time, mins, priority, energy) {
    var detected = categorise(title + ' ' + notes);
    return {
      id: uid(), title: title, notes: notes, due: due, time: time, mins: mins,
      priority: priority, energy: energy, category: detected.category,
      status: 'open', createdAt: Date.now(), completedAt: null, isDemo: true
    };
  }
  return [
    mk('Prepare client report for review', 'Summarise this week\'s CRM tickets and add conversion numbers.', t, '11:00', 45, 'High', 'High'),
    mk('Reply to support ticket emails', 'Three open tickets waiting on a first response.', t, '10:00', 10, 'Medium', 'Low'),
    mk('Study cybersecurity revision notes', 'Revise network security chapter before the mock test.', t, '16:00', 60, 'High', 'High'),
    mk('Fix portfolio website bug', 'Mobile menu overlaps the hero heading.', y, '18:00', 25, 'High', 'Medium'),
    mk('Gym workout — legs and cardio', 'Keep it light if the day runs long.', t, '19:00', 30, 'Medium', 'Medium'),
    mk('Meditate for 10 minutes', 'A short reset between work blocks.', t, '13:00', 10, 'Low', 'Low'),
    mk('Buy groceries for the week', 'Milk, vegetables, rice and fruit.', tm, '10:00', 20, 'Low', 'Low')
  ];
}

function loadState() {
  try {
    if (!storageHas(TASKS_KEY)) {
      tasks = seedDemoTasks();
      history = [];
      plan = null;
      saveAll();
    } else {
      tasks = storageGet(TASKS_KEY);
      history = storageGet(HISTORY_KEY) || [];
      plan = storageGet(PLAN_KEY) || null;
      if (!Array.isArray(tasks)) {
        /* Corrupt or legacy stored value — treat as a first load and reseed. */
        tasks = seedDemoTasks();
        saveAll();
      }
    }
  } catch (e) {
    /* Storage unavailable or unexpected failure: fall back to in-memory seeds
       so the demo (and the Add task form) always works. */
    tasks = seedDemoTasks();
    history = [];
    plan = null;
  }
  if (!Array.isArray(tasks)) tasks = [];
  if (!Array.isArray(history)) history = [];
  if (plan && plan.date !== todayStr()) plan = null; /* stale plan from another day */
}

var stateLoaded = false;
function ensureState() {
  if (stateLoaded) return;
  stateLoaded = true;
  loadState();
}

/* ---------- Scoring / analysis ---------- */
var PRIORITY_WEIGHT = { High: 40, Medium: 20, Low: 10 };
var ENERGY_WEIGHT = { High: 3, Medium: 2, Low: 1 };

function taskScore(task, energyNow) {
  var score = PRIORITY_WEIGHT[task.priority] || 10;
  if (isOverdue(task)) score += 20;
  if (task.due === todayStr()) score += 8;
  if (task.mins && task.mins <= 15) score += 5; /* quick-win momentum */
  if (energyNow) {
    var diff = Math.abs((ENERGY_WEIGHT[task.energy] || 2) - (ENERGY_WEIGHT[energyNow] || 2));
    score += (2 - diff) * 2; /* tasks matching current energy rank higher */
  }
  return score;
}

function openTasks() { return tasks.filter(function (t) { return t.status !== 'done'; }); }
function todaysOpenTasks() { return openTasks().filter(isDueTodayOrOverdue); }
function doneTodayCount() {
  var t = todayStr();
  return tasks.filter(function (x) { return x.completedAt && dateStr(new Date(x.completedAt)) === t; }).length;
}
function highPriorityOpen() { return openTasks().filter(function (t) { return t.priority === 'High'; }); }
function quickWins() { return openTasks().filter(function (t) { return t.mins && t.mins <= 15; }); }
function overdueTasks() { return openTasks().filter(isOverdue); }

function focusStreak() {
  var set = {};
  history.forEach(function (d) { set[d] = true; });
  tasks.forEach(function (t) { if (t.completedAt) set[dateStr(new Date(t.completedAt))] = true; });
  var cursor = todayStr();
  if (!set[cursor]) cursor = addDaysStr(cursor, -1); /* streak still alive if yesterday counted */
  var streak = 0;
  while (set[cursor]) { streak += 1; cursor = addDaysStr(cursor, -1); }
  return streak;
}

function nextBestTask(energyNow) {
  var open = openTasks();
  if (!open.length) return null;
  return open.slice().sort(function (a, b) { return taskScore(b, energyNow) - taskScore(a, energyNow); })[0];
}

function buildSuggestions(energyNow) {
  var out = [];
  var open = openTasks();
  var todayOpen = todaysOpenTasks();
  var overdue = overdueTasks();
  var highs = highPriorityOpen();
  var wins = quickWins();
  var best = nextBestTask(energyNow);

  if (!tasks.length) {
    out.push({ kind: 'Getting started', cls: '', title: 'Add your first task', body: 'Type a task above and press Enter. ECHO will categorise it, prioritise it and help you plan around it.' });
    return out;
  }
  if (!open.length) {
    out.push({ kind: 'All clear', cls: 'good', title: 'Everything is done — nicely handled', body: 'Your list is clear. Take a proper break, or add tomorrow\'s first task while it is fresh in your mind.' });
    return out;
  }

  if (best) {
    out.push({
      kind: 'Start here', cls: 'good',
      title: 'Next best step: ' + best.title,
      body: 'ECHO ranked this first' + (isOverdue(best) ? ' because it is overdue' : '') + (best.priority === 'High' ? ' and high priority' : '') + '. It needs about ' + (best.mins || 30) + ' minutes of ' + String(best.energy || 'Medium').toLowerCase() + ' energy.',
      action: { type: 'complete', taskId: best.id, label: 'Mark done' }
    });
  }

  if (overdue.length) {
    var earliest = overdue.slice().sort(function (a, b) { return dueDateTime(a) - dueDateTime(b); })[0];
    out.push({
      kind: 'Needs attention', cls: 'warn',
      title: overdue.length + ' overdue task' + (overdue.length > 1 ? 's' : ''),
      body: 'Oldest: “' + earliest.title + '” (due ' + friendlyDate(earliest.due) + '). Clear it first, or defer it honestly to tomorrow so it stops weighing on today.',
      action: { type: 'defer', taskId: earliest.id, label: 'Defer to tomorrow' }
    });
  }

  if (todayOpen.length > 6) {
    var deferrable = todayOpen.slice().sort(function (a, b) { return taskScore(a, energyNow) - taskScore(b, energyNow); })[0];
    out.push({
      kind: 'Well-being nudge', cls: 'warn',
      title: 'Today looks overloaded (' + todayOpen.length + ' tasks)',
      body: 'More than six tasks in a day usually means stress, not productivity. Consider deferring or splitting one. ECHO suggests moving “' + deferrable.title + '” to tomorrow.',
      action: { type: 'defer', taskId: deferrable.id, label: 'Defer that task' }
    });
  }

  if (highs.length >= 3) {
    out.push({
      kind: 'Priority cluster', cls: 'warn',
      title: highs.length + ' high-priority tasks are competing',
      body: 'When everything is urgent, nothing is. Pick the one with the nearest deadline, finish it fully, then re-rank the rest. Your plan below already orders them for you.'
    });
  }

  if (wins.length) {
    var win = wins.slice().sort(function (a, b) { return (a.mins || 99) - (b.mins || 99); })[0];
    out.push({
      kind: 'Quick win', cls: 'good',
      title: 'A ' + (win.mins || 10) + '-minute win is waiting',
      body: '“' + win.title + '” takes under 15 minutes. Knocking it out now builds momentum for the harder work.',
      action: { type: 'complete', taskId: win.id, label: 'Done it' }
    });
  }

  if (energyNow === 'Low') {
    var lowEnergy = open.filter(function (t) { return t.energy === 'Low'; })[0];
    if (lowEnergy) {
      out.push({
        kind: 'Energy match', cls: '',
        title: 'Low-energy mode: try “' + lowEnergy.title + '”',
        body: 'You said your energy is low right now, so ECHO matched you with a light-effort task. Save deep-focus work for when you have recharged.'
      });
    } else {
      out.push({
        kind: 'Energy match', cls: 'warn',
        title: 'Your tasks need more energy than you have right now',
        body: 'Everything open is medium or high effort. Take a 10-minute break first — a short walk genuinely restores focus better than pushing through.'
      });
    }
  }

  var hasHealthToday = todayOpen.some(function (t) { return t.category === 'Health'; }) ||
    tasks.some(function (t) { return t.category === 'Health' && t.completedAt && dateStr(new Date(t.completedAt)) === todayStr(); });
  if (!hasHealthToday && todayOpen.length >= 3) {
    out.push({
      kind: 'Well-being', cls: '',
      title: 'No health task on today\'s list',
      body: 'A short walk or stretch protects your focus for the rest of the day. ECHO can add a 10-minute walk for you.',
      action: { type: 'add-walk', label: 'Add a 10-min walk' }
    });
  }

  return out;
}

/* ---------- Day plan generation ---------- */
var BREAK_IDEAS = ['Stretch and roll your shoulders', 'Drink a glass of water', 'Step outside for fresh air', 'Look away from the screen (20-20-20 rule)', 'Slow breathing — in for 4, out for 6'];

function generatePlan(startMinutes, energyNow) {
  var pool = todaysOpenTasks();
  if (!pool.length) pool = openTasks();
  /* High priority first; within a priority tier, earliest due (most overdue) first,
     then overall score (quick wins and energy match break remaining ties). */
  var sorted = pool.slice().sort(function (a, b) {
    var byPriority = (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
    if (byPriority !== 0) return byPriority;
    var da = dueDateTime(a), db = dueDateTime(b);
    if (da && db && da.getTime() !== db.getTime()) return da - db;
    if (da && !db) return -1;
    if (!da && db) return 1;
    var byScore = taskScore(b, energyNow) - taskScore(a, energyNow);
    if (byScore !== 0) return byScore;
    return (a.mins || 30) - (b.mins || 30);
  });

  var blocks = [];
  var cursor = startMinutes;
  var workSinceBreak = 0;
  var blocksSinceLongBreak = 0;
  var breakIdx = 0;

  sorted.forEach(function (task) {
    var dur = Math.max(10, Math.min(task.mins || 30, 120));
    blocks.push({
      id: uid(), type: 'task', taskId: task.id, title: task.title,
      start: cursor, end: cursor + dur, status: 'pending',
      meta: task.priority + ' priority · ' + task.energy + ' energy · ' + task.category
    });
    cursor += dur;
    workSinceBreak += dur;
    blocksSinceLongBreak += 1;

    var isLast = task === sorted[sorted.length - 1];
    if (!isLast && (workSinceBreak >= 50 || blocksSinceLongBreak >= 2)) {
      var longBreak = blocksSinceLongBreak >= 4;
      var breakDur = longBreak ? 25 : 10;
      blocks.push({
        id: uid(), type: 'break', taskId: null,
        title: longBreak ? 'Longer reset break' : 'Break',
        start: cursor, end: cursor + breakDur, status: 'pending',
        meta: BREAK_IDEAS[breakIdx % BREAK_IDEAS.length]
      });
      breakIdx += 1;
      cursor += breakDur;
      workSinceBreak = 0;
      if (longBreak) blocksSinceLongBreak = 0;
    }
  });

  plan = { date: todayStr(), blocks: blocks, generatedAt: Date.now() };
  saveAll();
  return plan;
}

/* ---------- DOM helpers ---------- */
function $(id) { return document.getElementById(id); }
function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function showToast(msg) {
  var el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.hidden = true; }, 3200);
}

/* ---------- Rendering ---------- */
function renderStats() {
  var doneToday = doneTodayCount();
  var total = tasks.length;
  var doneTotal = tasks.filter(function (t) { return t.status === 'done'; }).length;
  var pct = total ? Math.round((doneTotal / total) * 100) : 0;

  $('statDone').textContent = doneToday;
  $('statDoneOf').textContent = ' / ' + (doneToday + todaysOpenTasks().length);
  $('statPct').textContent = pct + '%';
  $('statStreak').textContent = focusStreak();
  $('progressFill').style.width = pct + '%';
  $('progressBarWrap').setAttribute('aria-valuenow', String(pct));

  var ringPct = pct;
  var hint = 'Generate a plan to start your day with focus.';
  if (plan && plan.blocks.length) {
    var taskBlocks = plan.blocks.filter(function (b) { return b.type === 'task'; });
    var doneBlocks = taskBlocks.filter(function (b) { return b.status === 'done'; }).length;
    ringPct = taskBlocks.length ? Math.round((doneBlocks / taskBlocks.length) * 100) : 0;
    hint = doneBlocks + ' of ' + taskBlocks.length + ' planned tasks complete.';
  }
  var circumference = 213.6;
  $('ringFg').style.strokeDashoffset = String(circumference - (circumference * ringPct) / 100);
  $('ringText').textContent = ringPct + '%';
  $('ringWrap').setAttribute('aria-label', 'Daily progress ring: ' + ringPct + ' percent complete');
  $('planHint').textContent = hint;

  /* Overload alert */
  var alert = $('overloadAlert');
  var todayOpen = todaysOpenTasks();
  var highs = highPriorityOpen();
  if (todayOpen.length > 6 || highs.length >= 4) {
    alert.hidden = false;
    alert.textContent = 'Well-being warning: you have ' + todayOpen.length + ' open tasks for today' +
      (highs.length >= 4 ? ' and ' + highs.length + ' high-priority items' : '') +
      '. That is a recipe for overload. ECHO recommends deferring or splitting at least one task — see the suggestions panel.';
  } else {
    alert.hidden = true;
    alert.textContent = '';
  }
}

function taskMatchesFilter(task) {
  if (activeFilter === 'All') return true;
  if (activeFilter === 'Open') return task.status !== 'done';
  if (activeFilter === 'Done') return task.status === 'done';
  return task.category === activeFilter;
}

function renderTasks() {
  var list = $('taskList');
  var visible = tasks.filter(taskMatchesFilter).slice().sort(function (a, b) {
    if ((a.status === 'done') !== (b.status === 'done')) return a.status === 'done' ? 1 : -1;
    return taskScore(b, null) - taskScore(a, null);
  });

  $('taskCount').textContent = tasks.length + (tasks.length === 1 ? ' task' : ' tasks');
  $('demoNote').hidden = !tasks.some(function (t) { return t.isDemo; });
  $('emptyState').hidden = visible.length > 0;
  list.innerHTML = '';

  visible.forEach(function (task) {
    var li = document.createElement('li');
    li.className = 'task' + (task.status === 'done' ? ' is-done' : '');
    var overdue = isOverdue(task);
    var dueText = task.due ? friendlyDate(task.due) + (task.time ? ' · ' + task.time : '') : 'No due date';

    var catOptions = ['Work', 'Study', 'Personal', 'Health'].map(function (c) {
      return '<option value="' + c + '"' + (task.category === c ? ' selected' : '') + '>' + c + '</option>';
    }).join('');

    li.innerHTML =
      '<div class="task-top"><p class="task-title">' + escapeHtml(task.title) + '</p>' +
      (task.isDemo ? '<span class="tag tag-demo">Demo</span>' : '') + '</div>' +
      (task.notes ? '<p class="task-notes">' + escapeHtml(task.notes) + '</p>' : '') +
      '<div class="task-meta">' +
        '<span class="tag tag-' + escapeHtml(task.category) + '">' + escapeHtml(task.category) + '</span>' +
        '<span class="tag tag-' + escapeHtml(task.priority) + '">' + escapeHtml(task.priority) + ' priority</span>' +
        '<span class="tag tag-neutral">' + escapeHtml(task.energy) + ' energy</span>' +
        '<span class="tag tag-neutral">~' + (task.mins || 30) + ' min</span>' +
        (overdue ? '<span class="tag tag-overdue">Overdue</span>' : '') +
        '<span class="task-due">' + escapeHtml(dueText) + '</span>' +
      '</div>' +
      '<div class="task-actions">' +
        (task.status !== 'done'
          ? '<button type="button" class="btn-icon btn-success" data-action="complete" data-id="' + task.id + '" aria-label="Mark ' + escapeHtml(task.title) + ' as done">✓ Done</button>'
          : '<button type="button" class="btn-icon" data-action="reopen" data-id="' + task.id + '" aria-label="Reopen ' + escapeHtml(task.title) + '">Reopen</button>') +
        (task.status !== 'done' ? '<button type="button" class="btn-icon" data-action="defer" data-id="' + task.id + '" aria-label="Defer ' + escapeHtml(task.title) + ' to tomorrow">Defer → tomorrow</button>' : '') +
        '<label class="sr-only" for="cat-' + task.id + '">Change category for ' + escapeHtml(task.title) + '</label>' +
        '<select class="cat-select" id="cat-' + task.id + '" data-action="category" data-id="' + task.id + '" aria-label="Category for ' + escapeHtml(task.title) + '">' + catOptions + '</select>' +
        '<button type="button" class="btn-icon btn-danger" data-action="delete" data-id="' + task.id + '" aria-label="Delete ' + escapeHtml(task.title) + '">Delete</button>' +
      '</div>';
    list.appendChild(li);
  });
}

function renderSuggestions() {
  var energyNow = $('energyNow').value;
  var items = buildSuggestions(energyNow);
  var wrap = $('suggestions');
  wrap.innerHTML = '';
  items.forEach(function (s) {
    var div = document.createElement('div');
    div.className = 'suggestion';
    var html = '<p class="s-kind ' + escapeHtml(s.cls || '') + '">' + escapeHtml(s.kind) + '</p>' +
      '<h3>' + escapeHtml(s.title) + '</h3><p>' + escapeHtml(s.body) + '</p>';
    if (s.action) {
      html += '<div class="s-action"><button type="button" class="btn-icon btn-success" data-suggest-action="' +
        escapeHtml(s.action.type) + '" data-id="' + escapeHtml(s.action.taskId || '') + '">' + escapeHtml(s.action.label) + '</button></div>';
    }
    div.innerHTML = html;
    wrap.appendChild(div);
  });
}

function renderPlan() {
  var area = $('planArea');
  if (!plan || !plan.blocks || !plan.blocks.length) {
    area.innerHTML = '<p class="empty">No plan yet. Add a few tasks, then hit “Generate plan”.</p>';
    return;
  }
  /* Sync block status with task status */
  plan.blocks.forEach(function (b) {
    if (b.type === 'task') {
      var t = tasks.filter(function (x) { return x.id === b.taskId; })[0];
      if (t && t.status === 'done') b.status = 'done';
      if (t && t.status !== 'done' && b.status === 'done') b.status = 'pending';
    }
  });

  var taskBlocks = plan.blocks.filter(function (b) { return b.type === 'task'; });
  var breakBlocks = plan.blocks.filter(function (b) { return b.type === 'break'; });
  var totalWork = taskBlocks.reduce(function (sum, b) { return sum + (b.end - b.start); }, 0);
  var finish = plan.blocks[plan.blocks.length - 1].end;

  var html = '<div class="plan-summary">' +
    '<span class="tag tag-Work">' + taskBlocks.length + ' tasks</span>' +
    '<span class="tag tag-Health">' + breakBlocks.length + ' breaks built in</span>' +
    '<span class="tag tag-neutral">~' + Math.floor(totalWork / 60) + 'h ' + (totalWork % 60) + 'm of work</span>' +
    '<span class="tag tag-neutral">Done by ' + minutesToTime(finish) + '</span>' +
    (totalWork > 480 ? '<span class="tag tag-High">Long day — consider deferring one task</span>' : '') +
    '</div><ol class="timeline">';

  plan.blocks.forEach(function (b) {
    var cls = 'block' + (b.type === 'break' ? ' block-break' : '') + (b.status === 'done' ? ' is-done' : '') + (b.status === 'skipped' ? ' is-skipped' : '');
    html += '<li class="' + cls + '">' +
      '<span class="block-time">' + minutesToTime(b.start) + '</span>' +
      '<span class="block-dot" aria-hidden="true"></span>' +
      '<div class="block-body"><p class="block-title">' + escapeHtml(b.title) + (b.status === 'skipped' ? ' (skipped)' : '') + '</p>' +
      '<p class="block-meta">' + minutesToTime(b.start) + ' – ' + minutesToTime(b.end) + ' · ' + escapeHtml(b.meta || '') + '</p>';
    if (b.type === 'task' && b.status === 'pending') {
      html += '<div class="block-actions">' +
        '<button type="button" class="btn-icon btn-success" data-plan-action="complete" data-block="' + b.id + '" aria-label="Complete ' + escapeHtml(b.title) + '">✓ Complete</button>' +
        '<button type="button" class="btn-icon" data-plan-action="skip" data-block="' + b.id + '" aria-label="Skip ' + escapeHtml(b.title) + ' for now">Skip</button>' +
        '</div>';
    }
    if (b.type === 'break' && b.status === 'pending') {
      html += '<div class="block-actions"><button type="button" class="btn-icon btn-success" data-plan-action="break-done" data-block="' + b.id + '">Break taken</button></div>';
    }
    html += '</div></li>';
  });
  html += '</ol>';
  area.innerHTML = html;
}

function renderWellbeing() {
  var wrap = $('wellbeing');
  var todayOpen = todaysOpenTasks();
  var highs = highPriorityOpen();
  var streak = focusStreak();
  var breaksInPlan = plan ? plan.blocks.filter(function (b) { return b.type === 'break'; }).length : 0;
  var items = [];

  if (todayOpen.length > 6) {
    items.push({ icon: '⚠', html: '<strong>Overload risk.</strong> ' + todayOpen.length + ' tasks for today is a lot. Deferring one task is a strategy, not a failure.' });
  } else if (todayOpen.length >= 1) {
    items.push({ icon: '✓', html: '<strong>Manageable load.</strong> ' + todayOpen.length + ' open task' + (todayOpen.length > 1 ? 's' : '') + ' for today — a realistic number to finish well.' });
  } else {
    items.push({ icon: '☀', html: '<strong>Clear runway.</strong> Nothing pressing for today. A good moment to plan tomorrow or simply rest.' });
  }

  if (highs.length >= 3) {
    items.push({ icon: '◐', html: '<strong>Priority pressure.</strong> ' + highs.length + ' high-priority tasks can feel overwhelming. Work them one at a time, in plan order.' });
  }

  items.push({
    icon: '↺',
    html: breaksInPlan
      ? '<strong>Breaks scheduled.</strong> Your plan includes ' + breaksInPlan + ' break' + (breaksInPlan > 1 ? 's' : '') + '. Taking them protects your afternoon focus.'
      : '<strong>Breaks matter.</strong> Generate a plan and ECHO will weave short breaks between work blocks automatically.'
  });

  items.push({
    icon: '★',
    html: streak > 0
      ? '<strong>' + streak + '-day focus streak.</strong> Consistency beats intensity — one completed task a day keeps it alive.'
      : '<strong>Start a streak today.</strong> Completing even one small task today begins your focus streak.'
  });

  wrap.innerHTML = items.map(function (i) {
    return '<div class="wellbeing-item"><span class="wb-icon" aria-hidden="true">' + i.icon + '</span><span>' + i.html + '</span></div>';
  }).join('');
}

function renderAll() {
  renderStats();
  renderTasks();
  renderSuggestions();
  renderPlan();
  renderWellbeing();
}

/* ---------- Actions ---------- */
function findTask(id) { return tasks.filter(function (t) { return t.id === id; })[0] || null; }

function completeTask(id) {
  var t = findTask(id);
  if (!t) return;
  t.status = 'done';
  t.completedAt = Date.now();
  var today = todayStr();
  if (history.indexOf(today) === -1) history.push(today);
  saveAll();
  renderAll();
  showToast('Done: “' + t.title + '”. Nice work.');
}

function reopenTask(id) {
  var t = findTask(id);
  if (!t) return;
  t.status = 'open';
  t.completedAt = null;
  saveAll();
  renderAll();
  showToast('Reopened: “' + t.title + '”.');
}

function deferTask(id) {
  var t = findTask(id);
  if (!t) return;
  t.due = addDaysStr(todayStr(), 1);
  saveAll();
  renderAll();
  showToast('Deferred to tomorrow: “' + t.title + '”.');
}

function deleteTask(id) {
  var t = findTask(id);
  if (!t) return;
  var ok = true;
  try { ok = window.confirm('Delete “' + t.title + '”? This cannot be undone.'); } catch (e) { ok = true; }
  if (!ok) return;
  tasks = tasks.filter(function (x) { return x.id !== id; });
  if (plan) plan.blocks = plan.blocks.filter(function (b) { return b.taskId !== id; });
  saveAll();
  renderAll();
  showToast('Task deleted.');
}

function addWalkTask() {
  tasks.unshift({
    id: uid(), title: 'Take a 10-minute walk', notes: 'Added by ECHO as a well-being nudge.',
    due: todayStr(), time: '', mins: 10, priority: 'Low', energy: 'Low',
    category: 'Health', status: 'open', createdAt: Date.now(), completedAt: null, isDemo: false
  });
  saveAll();
  renderAll();
  showToast('Added a 10-minute walk to today.');
}

/* ---------- Events ---------- */
function updateDetectedCategory() {
  var title = $('taskTitle').value;
  var notes = $('taskNotes').value;
  var el = $('detectedCat');
  if (!title.trim()) { el.textContent = ''; return; }
  if ($('taskCategory').value !== 'Auto') {
    el.textContent = 'Category set manually to ' + $('taskCategory').value + '.';
    return;
  }
  var d = categorise(title + ' ' + notes);
  el.textContent = 'ECHO detects: ' + d.category + (d.keyword ? ' (matched “' + d.keyword + '”)' : ' (default — no keyword matched)');
}

function handleTaskSubmit(ev) {
  /* preventDefault FIRST: the form must never fall back to a native GET
     submission (which reloads the page and loses the task). */
  ev.preventDefault();
  ensureState();
  var title = $('taskTitle').value.trim();
  if (!title) {
    $('formError').hidden = false;
    $('taskTitle').focus();
    return;
  }
  $('formError').hidden = true;
  var notes = $('taskNotes').value.trim();
  var chosen = $('taskCategory').value;
  var category = chosen === 'Auto' ? categorise(title + ' ' + notes).category : chosen;
  var mins = parseInt($('taskMins').value, 10);
  if (isNaN(mins) || mins < 5) mins = 30;
  if (mins > 480) mins = 480;

  tasks.unshift({
    id: uid(), title: title, notes: notes,
    due: $('taskDue').value || todayStr(),
    time: $('taskTime').value || '',
    mins: mins,
    priority: $('taskPriority').value,
    energy: $('taskEnergy').value,
    category: category,
    status: 'open', createdAt: Date.now(), completedAt: null, isDemo: false
  });
  saveAll();
  try { renderAll(); } catch (e) { try { renderTasks(); } catch (e2) { /* task is saved regardless */ } }
  showToast('Added to ' + category + ': “' + title + '”.');

  $('taskTitle').value = '';
  $('taskNotes').value = '';
  $('taskTime').value = '';
  $('detectedCat').textContent = '';
  $('taskTitle').focus();
}

/* Bind the submit handler immediately. This script sits at the end of <body>,
   so the form already exists; binding now (instead of waiting for
   DOMContentLoaded + state load) closes every window in which a click could
   trigger a native form submission. */
var taskFormEl = $('taskForm');
if (taskFormEl) taskFormEl.addEventListener('submit', handleTaskSubmit);

function init() {
  ensureState();

  var dueInput = $('taskDue');
  dueInput.value = todayStr();

  $('taskTitle').addEventListener('input', updateDetectedCategory);
  $('taskNotes').addEventListener('input', updateDetectedCategory);
  $('taskCategory').addEventListener('change', updateDetectedCategory);

  /* Filters */
  document.querySelectorAll('.chip-filter').forEach(function (chip) {
    chip.addEventListener('click', function () {
      activeFilter = chip.getAttribute('data-filter');
      document.querySelectorAll('.chip-filter').forEach(function (c) {
        var active = c === chip;
        c.classList.toggle('is-active', active);
        c.setAttribute('aria-pressed', String(active));
      });
      renderTasks();
    });
  });

  /* Task list actions (delegated) */
  $('taskList').addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (!btn || btn.tagName === 'SELECT') return;
    var action = btn.getAttribute('data-action');
    var id = btn.getAttribute('data-id');
    if (action === 'complete') completeTask(id);
    else if (action === 'reopen') reopenTask(id);
    else if (action === 'defer') deferTask(id);
    else if (action === 'delete') deleteTask(id);
  });
  $('taskList').addEventListener('change', function (ev) {
    var sel = ev.target;
    if (sel.getAttribute && sel.getAttribute('data-action') === 'category') {
      var t = findTask(sel.getAttribute('data-id'));
      if (t) {
        t.category = sel.value;
        saveAll();
        renderAll();
        showToast('Category updated to ' + sel.value + '.');
      }
    }
  });

  /* Suggestion actions (delegated) */
  $('suggestions').addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-suggest-action]') : null;
    if (!btn) return;
    var type = btn.getAttribute('data-suggest-action');
    var id = btn.getAttribute('data-id');
    if (type === 'complete') completeTask(id);
    else if (type === 'defer') deferTask(id);
    else if (type === 'add-walk') addWalkTask();
  });

  /* Plan */
  $('planBtn').addEventListener('click', function () {
    if (!openTasks().length) {
      showToast('Add at least one open task first, then ECHO can build your plan.');
      return;
    }
    generatePlan(timeInputToMinutes($('planStart').value), $('energyNow').value);
    renderAll();
    showToast('Your day plan is ready — breaks included.');
    $('planArea').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  $('energyNow').addEventListener('change', function () { renderSuggestions(); });

  $('planArea').addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-plan-action]') : null;
    if (!btn || !plan) return;
    var blockId = btn.getAttribute('data-block');
    var block = plan.blocks.filter(function (b) { return b.id === blockId; })[0];
    if (!block) return;
    var action = btn.getAttribute('data-plan-action');
    if (action === 'complete' && block.taskId) {
      completeTask(block.taskId);
    } else if (action === 'skip') {
      block.status = 'skipped';
      saveAll();
      renderAll();
      showToast('Skipped for now — the task stays on your list.');
    } else if (action === 'break-done') {
      block.status = 'done';
      saveAll();
      renderAll();
      showToast('Break taken. Back to it, refreshed.');
    }
  });

  /* Clear demo tasks */
  $('clearDemoBtn').addEventListener('click', function () {
    var before = tasks.length;
    tasks = tasks.filter(function (t) { return !t.isDemo; });
    if (plan) {
      var remaining = {};
      tasks.forEach(function (t) { remaining[t.id] = true; });
      plan.blocks = plan.blocks.filter(function (b) { return b.type === 'break' || remaining[b.taskId]; });
    }
    saveAll();
    renderAll();
    showToast(before === tasks.length ? 'No demo tasks to clear.' : 'Demo tasks cleared. The list is yours now.');
  });

  try { renderAll(); } catch (e) { try { renderTasks(); } catch (e2) { /* form binding above is unaffected */ } }
}

/* Boot immediately if the DOM is already parsed (e.g. script loaded late),
   otherwise wait for DOMContentLoaded. The submit handler is already bound. */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

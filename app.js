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

/* ---------- i18n (AtlasI18n; canonical IDs stay English) ---------- */
function t(key, vars) {
  return window.AtlasI18n ? window.AtlasI18n.t(key, vars) : key;
}
function isJa() { return !!(window.AtlasI18n && window.AtlasI18n.lang === 'ja'); }
function catLabel(c) {
  var m = { Work: t('echo.cat.Work'), Study: t('echo.cat.Study'), Personal: t('echo.cat.Personal'), Health: t('echo.cat.Health') };
  return m[c] || c;
}
function priLabel(p) {
  var m = { High: t('echo.pri.High'), Medium: t('echo.pri.Medium'), Low: t('echo.pri.Low') };
  return m[p] || p;
}
function energyLabel(e) {
  var m = { High: t('echo.energy.High'), Medium: t('echo.energy.Medium'), Low: t('echo.energy.Low') };
  return m[e] || e;
}
function seedTitle(key) {
  var m = {
    report: t('echo.seed.report.title'), tickets: t('echo.seed.tickets.title'),
    study: t('echo.seed.study.title'), bug: t('echo.seed.bug.title'),
    gym: t('echo.seed.gym.title'), meditate: t('echo.seed.meditate.title'),
    groceries: t('echo.seed.groceries.title'), walk: t('echo.walk.title')
  };
  return m[key] || null;
}
function seedNotes(key) {
  var m = {
    report: t('echo.seed.report.notes'), tickets: t('echo.seed.tickets.notes'),
    study: t('echo.seed.study.notes'), bug: t('echo.seed.bug.notes'),
    gym: t('echo.seed.gym.notes'), meditate: t('echo.seed.meditate.notes'),
    groceries: t('echo.seed.groceries.notes'), walk: t('echo.walk.notes')
  };
  return m[key] || null;
}
/* Seed/demo tasks render from seedKey so they follow the UI language;
   user-entered text is never translated. */
function displayTitle(task) {
  if (task && task.seedKey) { var s = seedTitle(task.seedKey); if (s) return s; }
  return task ? task.title : '';
}
function displayNotes(task) {
  if (task && task.seedKey) { var s = seedNotes(task.seedKey); if (s) return s; }
  return task ? task.notes : '';
}
function breakIdea(idx) {
  var m = [t('echo.plan.breakIdea0'), t('echo.plan.breakIdea1'), t('echo.plan.breakIdea2'), t('echo.plan.breakIdea3'), t('echo.plan.breakIdea4')];
  return m[idx % m.length];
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
  if (!s) return t('echo.date.none');
  var today = todayStr();
  if (s === today) return t('echo.date.today');
  if (s === addDaysStr(today, 1)) return t('echo.date.tomorrow');
  if (s === addDaysStr(today, -1)) return t('echo.date.yesterday');
  var parts = s.split('-').map(Number);
  var d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString(isJa() ? 'ja-JP' : undefined, { weekday: 'short', day: 'numeric', month: 'short' });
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
  if (isJa()) return h + ':' + pad(m);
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
  Work: ['meeting', 'report', 'email', 'client', 'project', 'deadline', 'presentation', 'code', 'coding', 'deploy', 'standup', 'call', 'review', 'crm', 'ticket', 'office', 'interview', 'resume', 'cv', 'proposal', 'invoice', 'bug', 'debug', 'sprint', 'manager', 'colleague', 'work', '会議', '報告', 'メール', 'クライアント', 'プロジェクト', '締切', 'プレゼン', 'コード', 'デプロイ', '打ち合わせ', '電話', 'レビュー', '請求書', '面接', '履歴書', '提案', 'バグ', '修正', '仕事', '業務', '資料', '連絡', 'レポート'],
  Study: ['study', 'read', 'assignment', 'exam', 'lecture', 'course', 'learn', 'practice', 'homework', 'revise', 'revision', 'tutorial', 'notes', 'class', 'quiz', 'research', 'chapter', 'certification', 'cybersecurity', 'python', 'dsa', '勉強', '学習', '読書', '課題', '試験', '講義', 'コース', '練習', '宿題', '復習', '授業', '研究', '資格', 'ノート', 'テスト'],
  Health: ['walk', 'gym', 'exercise', 'yoga', 'doctor', 'medicine', 'sleep', 'water', 'meditate', 'meditation', 'run', 'running', 'workout', 'therapy', 'stretch', 'health', 'dentist', 'breathing', '散歩', 'ジム', '運動', 'ヨガ', '病院', '薬', '睡眠', '水分', '瞑想', 'ランニング', 'ワークアウト', 'ストレッチ', '健康', '歯医者', '呼吸', 'トレーニング'],
  Personal: ['buy', 'groceries', 'grocery', 'family', 'friend', 'birthday', 'bill', 'clean', 'travel', 'movie', 'shopping', 'gift', 'call mom', 'laundry', 'cook', 'dinner', 'bank', 'passport', 'home', '買い物', '家族', '友達', '誕生日', '掃除', '旅行', '映画', 'プレゼント', '洗濯', '料理', '夕食', '銀行', 'パスポート', '食材']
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
var completionHistory = []; /* array of YYYY-MM-DD strings with >=1 completion */
var plan = null;  /* { date, blocks: [...] } */
var activeFilter = 'All';
var toastTimer = null;

function uid() { return 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }

function saveAll() {
  storageSet(TASKS_KEY, tasks);
  storageSet(HISTORY_KEY, completionHistory);
  storageSet(PLAN_KEY, plan);
}

var SEED_BY_TITLE = {
  'Prepare client report for review': 'report',
  'Reply to support ticket emails': 'tickets',
  'Study cybersecurity revision notes': 'study',
  'Fix portfolio website bug': 'bug',
  'Gym workout — legs and cardio': 'gym',
  'Meditate for 10 minutes': 'meditate',
  'Buy groceries for the week': 'groceries'
};

function seedDemoTasks() {
  var today = todayStr();
  var y = addDaysStr(today, -1);
  var tm = addDaysStr(today, 1);
  function mk(seedKey, title, notes, due, time, mins, priority, energy) {
    var detected = categorise(title + ' ' + notes);
    return {
      id: uid(), seedKey: seedKey, title: title, notes: notes, due: due, time: time, mins: mins,
      priority: priority, energy: energy, category: detected.category,
      status: 'open', createdAt: Date.now(), completedAt: null, isDemo: true
    };
  }
  return [
    mk('report', 'Prepare client report for review', 'Summarise this week\'s CRM tickets and add conversion numbers.', today, '11:00', 45, 'High', 'High'),
    mk('tickets', 'Reply to support ticket emails', 'Three open tickets waiting on a first response.', today, '10:00', 10, 'Medium', 'Low'),
    mk('study', 'Study cybersecurity revision notes', 'Revise network security chapter before the mock test.', today, '16:00', 60, 'High', 'High'),
    mk('bug', 'Fix portfolio website bug', 'Mobile menu overlaps the hero heading.', y, '18:00', 25, 'High', 'Medium'),
    mk('gym', 'Gym workout — legs and cardio', 'Keep it light if the day runs long.', today, '19:00', 30, 'Medium', 'Medium'),
    mk('meditate', 'Meditate for 10 minutes', 'A short reset between work blocks.', today, '13:00', 10, 'Low', 'Low'),
    mk('groceries', 'Buy groceries for the week', 'Milk, vegetables, rice and fruit.', tm, '10:00', 20, 'Low', 'Low')
  ];
}

function loadState() {
  try {
    if (!storageHas(TASKS_KEY)) {
      tasks = seedDemoTasks();
      completionHistory = [];
      plan = null;
      saveAll();
    } else {
      tasks = storageGet(TASKS_KEY);
      completionHistory = storageGet(HISTORY_KEY) || [];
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
    completionHistory = [];
    plan = null;
  }
  if (!Array.isArray(tasks)) tasks = [];
  /* Pre-i18n demo tasks have no seedKey: attach one by their known English
     title so they follow the UI language. User tasks are never touched. */
  tasks.forEach(function (tk) {
    if (tk && tk.isDemo && !tk.seedKey && SEED_BY_TITLE[tk.title]) tk.seedKey = SEED_BY_TITLE[tk.title];
  });
  if (!Array.isArray(completionHistory)) completionHistory = [];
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
  completionHistory.forEach(function (d) { set[d] = true; });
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
    out.push({ kind: t('echo.sug.start.kind'), cls: '', title: t('echo.sug.start.title'), body: t('echo.sug.start.body') });
    return out;
  }
  if (!open.length) {
    out.push({ kind: t('echo.sug.allClear.kind'), cls: 'good', title: t('echo.sug.allClear.title'), body: t('echo.sug.allClear.body') });
    return out;
  }

  if (best) {
    var bestBody = t('echo.sug.best.bodyBase') +
      (isOverdue(best) ? t('echo.sug.best.bodyOverdue') : '') +
      (best.priority === 'High' ? t('echo.sug.best.bodyHigh') : '') +
      t('echo.sug.best.bodyMins', { mins: best.mins || 30, energy: energyLabel(best.energy || 'Medium') });
    out.push({
      kind: t('echo.sug.best.kind'), cls: 'good',
      title: t('echo.sug.best.title', { title: displayTitle(best) }),
      body: bestBody,
      action: { type: 'complete', taskId: best.id, label: t('echo.sug.best.action') }
    });
  }

  if (overdue.length) {
    var earliest = overdue.slice().sort(function (x, y) { return dueDateTime(x) - dueDateTime(y); })[0];
    out.push({
      kind: t('echo.sug.overdue.kind'), cls: 'warn',
      title: overdue.length > 1 ? t('echo.sug.overdue.titleMany', { count: overdue.length }) : t('echo.sug.overdue.titleOne', { count: overdue.length }),
      body: t('echo.sug.overdue.body', { title: displayTitle(earliest), date: friendlyDate(earliest.due) }),
      action: { type: 'defer', taskId: earliest.id, label: t('echo.sug.overdue.action') }
    });
  }

  if (todayOpen.length > 6) {
    var deferrable = todayOpen.slice().sort(function (x, y) { return taskScore(x, energyNow) - taskScore(y, energyNow); })[0];
    out.push({
      kind: t('echo.sug.overload.kind'), cls: 'warn',
      title: t('echo.sug.overload.title', { count: todayOpen.length }),
      body: t('echo.sug.overload.body', { title: displayTitle(deferrable) }),
      action: { type: 'defer', taskId: deferrable.id, label: t('echo.sug.overload.action') }
    });
  }

  if (highs.length >= 3) {
    out.push({
      kind: t('echo.sug.cluster.kind'), cls: 'warn',
      title: t('echo.sug.cluster.title', { count: highs.length }),
      body: t('echo.sug.cluster.body')
    });
  }

  if (wins.length) {
    var win = wins.slice().sort(function (x, y) { return (x.mins || 99) - (y.mins || 99); })[0];
    out.push({
      kind: t('echo.sug.win.kind'), cls: 'good',
      title: t('echo.sug.win.title', { mins: win.mins || 10 }),
      body: t('echo.sug.win.body', { title: displayTitle(win) }),
      action: { type: 'complete', taskId: win.id, label: t('echo.sug.win.action') }
    });
  }

  if (energyNow === 'Low') {
    var lowEnergy = open.filter(function (x) { return x.energy === 'Low'; })[0];
    if (lowEnergy) {
      out.push({
        kind: t('echo.sug.energy.kind'), cls: '',
        title: t('echo.sug.energy.titleLow', { title: displayTitle(lowEnergy) }),
        body: t('echo.sug.energy.bodyLow')
      });
    } else {
      out.push({
        kind: t('echo.sug.energy.kind'), cls: 'warn',
        title: t('echo.sug.energy.titleNone'),
        body: t('echo.sug.energy.bodyNone')
      });
    }
  }

  var hasHealthToday = todayOpen.some(function (x) { return x.category === 'Health'; }) ||
    tasks.some(function (x) { return x.category === 'Health' && x.completedAt && dateStr(new Date(x.completedAt)) === todayStr(); });
  if (!hasHealthToday && todayOpen.length >= 3) {
    out.push({
      kind: t('echo.sug.health.kind'), cls: '',
      title: t('echo.sug.health.title'),
      body: t('echo.sug.health.body'),
      action: { type: 'add-walk', label: t('echo.sug.health.action') }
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
        id: uid(), type: 'break', taskId: null, breakIdx: breakIdx, longBreak: longBreak,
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
  var hint = t('echo.plan.hintDefault');
  if (plan && plan.blocks.length) {
    var taskBlocks = plan.blocks.filter(function (b) { return b.type === 'task'; });
    var doneBlocks = taskBlocks.filter(function (b) { return b.status === 'done'; }).length;
    ringPct = taskBlocks.length ? Math.round((doneBlocks / taskBlocks.length) * 100) : 0;
    hint = t('echo.plan.hintProgress', { done: doneBlocks, total: taskBlocks.length });
  }
  var circumference = 213.6;
  $('ringFg').style.strokeDashoffset = String(circumference - (circumference * ringPct) / 100);
  $('ringText').textContent = ringPct + '%';
  $('ringWrap').setAttribute('aria-label', t('echo.stat.ringAriaPct', { pct: ringPct }));
  $('planHint').textContent = hint;

  /* Overload alert */
  var alert = $('overloadAlert');
  var todayOpen = todaysOpenTasks();
  var highs = highPriorityOpen();
  if (todayOpen.length > 6 || highs.length >= 4) {
    alert.hidden = false;
    alert.textContent = t('echo.overload', {
      today: todayOpen.length,
      highs: highs.length >= 4 ? t('echo.overloadHighs', { highs: highs.length }) : ''
    });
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
  var visible = tasks.filter(taskMatchesFilter).slice().sort(function (x, y) {
    if ((x.status === 'done') !== (y.status === 'done')) return x.status === 'done' ? 1 : -1;
    return taskScore(y, null) - taskScore(x, null);
  });

  $('taskCount').textContent = tasks.length === 1 ? t('echo.tasks.countOne', { count: tasks.length }) : t('echo.tasks.countMany', { count: tasks.length });
  $('demoNote').hidden = !tasks.some(function (x) { return x.isDemo; });
  $('emptyState').hidden = visible.length > 0;
  list.innerHTML = '';

  visible.forEach(function (task) {
    var li = document.createElement('li');
    li.className = 'task' + (task.status === 'done' ? ' is-done' : '');
    var overdue = isOverdue(task);
    var title = displayTitle(task);
    var notes = displayNotes(task);
    var dueText = task.due ? friendlyDate(task.due) + (task.time ? ' · ' + task.time : '') : friendlyDate(task.due);

    var catOptions = ['Work', 'Study', 'Personal', 'Health'].map(function (c) {
      return '<option value="' + c + '"' + (task.category === c ? ' selected' : '') + '>' + escapeHtml(catLabel(c)) + '</option>';
    }).join('');

    li.innerHTML =
      '<div class="task-top"><p class="task-title">' + escapeHtml(title) + '</p>' +
      (task.isDemo ? '<span class="tag tag-demo">' + escapeHtml(t('echo.tag.demo')) + '</span>' : '') + '</div>' +
      (notes ? '<p class="task-notes">' + escapeHtml(notes) + '</p>' : '') +
      '<div class="task-meta">' +
        '<span class="tag tag-' + escapeHtml(task.category) + '">' + escapeHtml(catLabel(task.category)) + '</span>' +
        '<span class="tag tag-' + escapeHtml(task.priority) + '">' + escapeHtml(t('echo.tag.priority', { p: priLabel(task.priority) })) + '</span>' +
        '<span class="tag tag-neutral">' + escapeHtml(t('echo.tag.energy', { e: energyLabel(task.energy) })) + '</span>' +
        '<span class="tag tag-neutral">' + escapeHtml(t('echo.tag.mins', { mins: task.mins || 30 })) + '</span>' +
        (overdue ? '<span class="tag tag-overdue">' + escapeHtml(t('echo.tag.overdue')) + '</span>' : '') +
        '<span class="task-due">' + escapeHtml(dueText) + '</span>' +
      '</div>' +
      '<div class="task-actions">' +
        (task.status !== 'done'
          ? '<button type="button" class="btn-icon btn-success" data-action="complete" data-id="' + task.id + '" aria-label="' + escapeHtml(t('echo.aria.markDone', { title: title })) + '">' + escapeHtml(t('echo.btn.done')) + '</button>'
          : '<button type="button" class="btn-icon" data-action="reopen" data-id="' + task.id + '" aria-label="' + escapeHtml(t('echo.aria.reopen', { title: title })) + '">' + escapeHtml(t('echo.btn.reopen')) + '</button>') +
        (task.status !== 'done' ? '<button type="button" class="btn-icon" data-action="defer" data-id="' + task.id + '" aria-label="' + escapeHtml(t('echo.aria.defer', { title: title })) + '">' + escapeHtml(t('echo.btn.defer')) + '</button>' : '') +
        '<label class="sr-only" for="cat-' + task.id + '">' + escapeHtml(t('echo.aria.changeCat', { title: title })) + '</label>' +
        '<select class="cat-select" id="cat-' + task.id + '" data-action="category" data-id="' + task.id + '" aria-label="' + escapeHtml(t('echo.aria.catFor', { title: title })) + '">' + catOptions + '</select>' +
        '<button type="button" class="btn-icon btn-danger" data-action="delete" data-id="' + task.id + '" aria-label="' + escapeHtml(t('echo.aria.delete', { title: title })) + '">' + escapeHtml(t('echo.btn.delete')) + '</button>' +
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
    area.innerHTML = '<p class="empty">' + escapeHtml(t('echo.plan.empty')) + '</p>';
    return;
  }
  /* Sync block status with task status */
  plan.blocks.forEach(function (b) {
    if (b.type === 'task') {
      var tk = tasks.filter(function (x) { return x.id === b.taskId; })[0];
      if (tk && tk.status === 'done') b.status = 'done';
      if (tk && tk.status !== 'done' && b.status === 'done') b.status = 'pending';
    }
  });

  var taskBlocks = plan.blocks.filter(function (b) { return b.type === 'task'; });
  var breakBlocks = plan.blocks.filter(function (b) { return b.type === 'break'; });
  var totalWork = taskBlocks.reduce(function (sum, b) { return sum + (b.end - b.start); }, 0);
  var finish = plan.blocks[plan.blocks.length - 1].end;

  var html = '<div class="plan-summary">' +
    '<span class="tag tag-Work">' + escapeHtml(t('echo.plan.tasks', { count: taskBlocks.length })) + '</span>' +
    '<span class="tag tag-Health">' + escapeHtml(t('echo.plan.breaks', { count: breakBlocks.length })) + '</span>' +
    '<span class="tag tag-neutral">' + escapeHtml(t('echo.plan.work', { h: Math.floor(totalWork / 60), m: totalWork % 60 })) + '</span>' +
    '<span class="tag tag-neutral">' + escapeHtml(t('echo.plan.doneBy', { time: minutesToTime(finish) })) + '</span>' +
    (totalWork > 480 ? '<span class="tag tag-High">' + escapeHtml(t('echo.plan.longDay')) + '</span>' : '') +
    '</div><ol class="timeline">';

  plan.blocks.forEach(function (b) {
    var cls = 'block' + (b.type === 'break' ? ' block-break' : '') + (b.status === 'done' ? ' is-done' : '') + (b.status === 'skipped' ? ' is-skipped' : '');
    var bTitle, bMeta;
    if (b.type === 'break') {
      bTitle = (b.longBreak !== undefined) ? t(b.longBreak ? 'echo.plan.longBreak' : 'echo.plan.break') : b.title;
      bMeta = (b.breakIdx !== undefined) ? breakIdea(b.breakIdx) : (b.meta || '');
    } else {
      var tk2 = tasks.filter(function (x) { return x.id === b.taskId; })[0];
      bTitle = tk2 ? displayTitle(tk2) : b.title;
      bMeta = tk2 ? t('echo.plan.meta', { priority: priLabel(tk2.priority), energy: energyLabel(tk2.energy), category: catLabel(tk2.category) }) : (b.meta || '');
    }
    html += '<li class="' + cls + '">' +
      '<span class="block-time">' + minutesToTime(b.start) + '</span>' +
      '<span class="block-dot" aria-hidden="true"></span>' +
      '<div class="block-body"><p class="block-title">' + escapeHtml(bTitle) + (b.status === 'skipped' ? escapeHtml(t('echo.plan.skipped')) : '') + '</p>' +
      '<p class="block-meta">' + minutesToTime(b.start) + ' – ' + minutesToTime(b.end) + ' · ' + escapeHtml(bMeta) + '</p>';
    if (b.type === 'task' && b.status === 'pending') {
      html += '<div class="block-actions">' +
        '<button type="button" class="btn-icon btn-success" data-plan-action="complete" data-block="' + b.id + '" aria-label="' + escapeHtml(t('echo.plan.ariaComplete', { title: bTitle })) + '">' + escapeHtml(t('echo.plan.complete')) + '</button>' +
        '<button type="button" class="btn-icon" data-plan-action="skip" data-block="' + b.id + '" aria-label="' + escapeHtml(t('echo.plan.ariaSkip', { title: bTitle })) + '">' + escapeHtml(t('echo.plan.skip')) + '</button>' +
        '</div>';
    }
    if (b.type === 'break' && b.status === 'pending') {
      html += '<div class="block-actions"><button type="button" class="btn-icon btn-success" data-plan-action="break-done" data-block="' + b.id + '">' + escapeHtml(t('echo.plan.breakTaken')) + '</button></div>';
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
    items.push({ icon: '⚠', html: t('echo.wb.overload', { count: todayOpen.length }) });
  } else if (todayOpen.length >= 1) {
    items.push({ icon: '✓', html: t('echo.wb.manageable', { count: todayOpen.length, s: todayOpen.length > 1 ? 's' : '' }) });
  } else {
    items.push({ icon: '☀', html: t('echo.wb.clear') });
  }

  if (highs.length >= 3) {
    items.push({ icon: '◐', html: t('echo.wb.pressure', { count: highs.length }) });
  }

  items.push({
    icon: '↺',
    html: breaksInPlan
      ? t('echo.wb.breaksYes', { count: breaksInPlan, s: breaksInPlan > 1 ? 's' : '' })
      : t('echo.wb.breaksNo')
  });

  items.push({
    icon: '★',
    html: streak > 0
      ? t('echo.wb.streakYes', { count: streak })
      : t('echo.wb.streakNo')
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
  var task = findTask(id);
  if (!task) return;
  task.status = 'done';
  task.completedAt = Date.now();
  var today = todayStr();
  if (completionHistory.indexOf(today) === -1) completionHistory.push(today);
  saveAll();
  renderAll();
  showToast(t('echo.toast.done', { title: displayTitle(task) }));
}

function reopenTask(id) {
  var task = findTask(id);
  if (!task) return;
  task.status = 'open';
  task.completedAt = null;
  saveAll();
  renderAll();
  showToast(t('echo.toast.reopened', { title: displayTitle(task) }));
}

function deferTask(id) {
  var task = findTask(id);
  if (!task) return;
  task.due = addDaysStr(todayStr(), 1);
  saveAll();
  renderAll();
  showToast(t('echo.toast.deferred', { title: displayTitle(task) }));
}

function deleteTask(id) {
  var task = findTask(id);
  if (!task) return;
  var ok = true;
  try { ok = window.confirm(t('echo.confirm.delete', { title: displayTitle(task) })); } catch (e) { ok = true; }
  if (!ok) return;
  tasks = tasks.filter(function (x) { return x.id !== id; });
  if (plan) plan.blocks = plan.blocks.filter(function (b) { return b.taskId !== id; });
  saveAll();
  renderAll();
  showToast(t('echo.toast.deleted'));
}

function addWalkTask() {
  tasks.unshift({
    id: uid(), seedKey: 'walk', title: 'Take a 10-minute walk', notes: 'Added by ECHO as a well-being nudge.',
    due: todayStr(), time: '', mins: 10, priority: 'Low', energy: 'Low',
    category: 'Health', status: 'open', createdAt: Date.now(), completedAt: null, isDemo: false
  });
  saveAll();
  renderAll();
  showToast(t('echo.toast.walk'));
}

/* ---------- Events ---------- */
function updateDetectedCategory() {
  var title = $('taskTitle').value;
  var notes = $('taskNotes').value;
  var el = $('detectedCat');
  if (!title.trim()) { el.textContent = ''; return; }
  if ($('taskCategory').value !== 'Auto') {
    el.textContent = t('echo.detect.manual', { category: catLabel($('taskCategory').value) });
    return;
  }
  var d = categorise(title + ' ' + notes);
  el.textContent = d.keyword
    ? t('echo.detect.auto', { category: catLabel(d.category), keyword: d.keyword })
    : t('echo.detect.default', { category: catLabel(d.category) });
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
  showToast(t('echo.toast.added', { category: catLabel(category), title: title }));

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
      var task = findTask(sel.getAttribute('data-id'));
      if (task) {
        task.category = sel.value;
        saveAll();
        renderAll();
        showToast(t('echo.toast.catUpdated', { category: catLabel(sel.value) }));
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
      showToast(t('echo.toast.planNeedTask'));
      return;
    }
    generatePlan(timeInputToMinutes($('planStart').value), $('energyNow').value);
    renderAll();
    showToast(t('echo.toast.planReady'));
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
      showToast(t('echo.toast.skipped'));
    } else if (action === 'break-done') {
      block.status = 'done';
      saveAll();
      renderAll();
      showToast(t('echo.toast.breakTaken'));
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
    showToast(before === tasks.length ? t('echo.toast.noDemo') : t('echo.toast.demoCleared'));
  });

  /* Re-render dynamic UI in the new language; app state is preserved. */
  document.addEventListener('atlas:langchange', function () {
    var ae = document.activeElement;
    var focusKey = null;
    if (ae && ae.getAttribute) {
      if (ae.id) focusKey = { id: ae.id };
      else if (ae.getAttribute('data-action')) focusKey = { action: ae.getAttribute('data-action'), taskId: ae.getAttribute('data-id') };
      else if (ae.getAttribute('data-plan-action')) focusKey = { planAction: ae.getAttribute('data-plan-action'), block: ae.getAttribute('data-block') };
      else if (ae.getAttribute('data-filter')) focusKey = { filter: ae.getAttribute('data-filter') };
    }
    try { renderAll(); } catch (e) { try { renderTasks(); } catch (e2) { /* state preserved regardless */ } }
    try { updateDetectedCategory(); } catch (e) {}
    if (focusKey) {
      var target = null;
      if (focusKey.id) target = document.getElementById(focusKey.id);
      else if (focusKey.action) target = document.querySelector('[data-action="' + focusKey.action + '"][data-id="' + focusKey.taskId + '"]');
      else if (focusKey.planAction) target = document.querySelector('[data-plan-action="' + focusKey.planAction + '"][data-block="' + focusKey.block + '"]');
      else if (focusKey.filter) target = document.querySelector('[data-filter="' + focusKey.filter + '"]');
      if (target && target.focus) { try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); } }
    }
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

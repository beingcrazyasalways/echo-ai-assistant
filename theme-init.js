(function () {
  /* Early language: ?lang= -> localStorage 'atlas-lang' -> navigator ja -> en.
     Sets <html lang/data-lang> before first paint; AtlasI18n (i18n.js) takes over after. */
  try {
    var q = new URLSearchParams(location.search).get('lang');
    var L = null;
    if (q === 'ja' || q === 'en') { L = q; try { localStorage.setItem('atlas-lang', q); } catch (e) {} }
    if (!L) { try { var s = localStorage.getItem('atlas-lang'); if (s === 'ja' || s === 'en') L = s; } catch (e) {} }
    if (!L) { L = ((navigator.language || '').toLowerCase().indexOf('ja') === 0) ? 'ja' : 'en'; }
    document.documentElement.setAttribute('lang', L);
    document.documentElement.setAttribute('data-lang', L);
  } catch (e) {}
  try {
    var t = localStorage.getItem('atlas-theme');
    if (t !== 'light' && t !== 'dark') {
      t = (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
    }
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
  function bind() {
    var b = document.getElementById('atlasThemeToggle');
    if (!b) return;
    function sync() {
      var cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      b.setAttribute('aria-pressed', cur === 'light' ? 'true' : 'false');
      var label = 'Theme: ' + cur + '. Activate to switch theme.';
      try {
        if (window.AtlasI18n) {
          var themeWord = window.AtlasI18n.t(cur === 'light' ? 'common.themeLight' : 'common.themeDark');
          label = window.AtlasI18n.t('common.themeAria', { theme: themeWord });
        }
      } catch (e) {}
      b.setAttribute('aria-label', label);
    }
    b.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('atlas-theme', next); } catch (e) {}
      sync();
    });
    sync();
    document.addEventListener('atlas:langchange', sync);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})();

/* Atlas workshop visit registration.
   All Atlas demos share the beingcrazyasalways.github.io origin, so this
   records the visit in the hub's localStorage ('atlas-workshops': JSON array
   of slugs, 'atlas-domains': JSON array, 'atlas-badges': JSON array) exactly
   as the hub's seeWork() writes them. Direct/shared-link visits therefore
   count on the hub HUD and VISITED stamps, not only hub Live-Demo clicks.
   Fully defensive: any storage failure is ignored. */
(function () {
  try {
    var slug = 'echo-ai-assistant', domain = 'ai';
    function jread(key) {
      try { var v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; }
      catch (e) { return []; }
    }
    function jwrite(key, arr) { try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) {} }
    var workshops = jread('atlas-workshops');
    if (workshops.indexOf(slug) < 0) { workshops.push(slug); jwrite('atlas-workshops', workshops); }
    var domains = jread('atlas-domains');
    if (domains.indexOf(domain) < 0) { domains.push(domain); jwrite('atlas-domains', domains); }
    var badges = jread('atlas-badges'), changed = false;
    if (badges.indexOf('Workshop Visitor') < 0) { badges.push('Workshop Visitor'); changed = true; }
    if (domains.length >= 4 && badges.indexOf('All Domains') < 0) { badges.push('All Domains'); changed = true; }
    if (changed) jwrite('atlas-badges', badges);
  } catch (e) { /* storage unavailable: demo unaffected */ }
})();

(function () {
  'use strict';
  var THEME_KEY = 'milkyway-theme';
  var SIDEBAR_KEY = 'milkyway-sidebar-collapsed';
  function isMac() { return /Mac|iPhone|iPad/.test(navigator.platform || ''); }
  function applyTheme(theme) {
    if (theme !== 'light' && theme !== 'dark') {
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    document.querySelectorAll('[data-theme-option]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-theme-option') === theme);
    });
  }
  function initTheme() {
    applyTheme(localStorage.getItem(THEME_KEY) || 'auto');
  }
  function initSidebar() {
    var app = document.getElementById('app');
    var btn = document.getElementById('sidebarToggle');
    if (!app) return;
    if (localStorage.getItem(SIDEBAR_KEY) === '1') app.classList.add('sidebar-collapsed');
    if (btn) btn.addEventListener('click', function () {
      app.classList.toggle('sidebar-collapsed');
      localStorage.setItem(SIDEBAR_KEY, app.classList.contains('sidebar-collapsed') ? '1' : '0');
    });
  }
  var PAGES = [
    { type: 'page', title: 'Dashboard', href: '/' },
    { type: 'page', title: 'Memories', href: '/memories' },
    { type: 'page', title: 'Projects', href: '/projects' },
    { type: 'page', title: 'Documents', href: '/documents' },
    { type: 'page', title: 'Knowledge Base', href: '/knowledge' },
    { type: 'page', title: 'Search', href: '/search' },
    { type: 'page', title: 'Connected AIs', href: '/ais' },
    { type: 'page', title: 'Automations', href: '/automations' },
    { type: 'page', title: 'MCP Connections', href: '/mcp' },
    { type: 'page', title: 'Analytics', href: '/analytics' },
    { type: 'page', title: 'History', href: '/history' },
    { type: 'page', title: 'Privacy & Access', href: '/privacy' },
    { type: 'page', title: 'Settings', href: '/settings' }
  ];
  var ACTIONS = [
    { type: 'action', title: 'Toggle sidebar', action: 'toggle-sidebar' },
    { type: 'action', title: 'Toggle dark mode', action: 'toggle-theme' },
    { type: 'action', title: 'Create memory', href: '/memories' }
  ];
  var cmdkState = { open: false, index: 0, items: [] };
  function openCmdk() {
    var overlay = document.getElementById('cmdkOverlay');
    var input = document.getElementById('cmdkInput');
    if (!overlay) return;
    overlay.classList.add('open');
    cmdkState.open = true;
    cmdkState.index = 0;
    if (input) { input.value = ''; setTimeout(function () { input.focus(); }, 10); }
    renderCmdk('');
  }
  function closeCmdk() {
    var overlay = document.getElementById('cmdkOverlay');
    if (overlay) overlay.classList.remove('open');
    cmdkState.open = false;
  }
  function filterItems(q) {
    q = (q || '').trim().toLowerCase();
    function match(list) {
      if (!q) return list.slice();
      return list.filter(function (it) { return it.title.toLowerCase().indexOf(q) !== -1; });
    }
    return { pages: match(PAGES), actions: match(ACTIONS) };
  }
  function renderCmdk(q) {
    var list = document.getElementById('cmdkList');
    if (!list) return;
    var groups = filterItems(q);
    cmdkState.items = groups.pages.concat(groups.actions);
    if (!cmdkState.items.length) { list.innerHTML = '<div class="cmdk-empty">No results</div>'; return; }
    var html = '';
    if (groups.pages.length) {
      html += '<div class="cmdk-section">Pages</div>';
      groups.pages.forEach(function (it, i) { html += itemHtml(it, i); });
    }
    if (groups.actions.length) {
      html += '<div class="cmdk-section">Actions</div>';
      groups.actions.forEach(function (it, i) { html += itemHtml(it, groups.pages.length + i); });
    }
    list.innerHTML = html;
    highlightCmdk();
  }
  function itemHtml(it, idx) {
    return '<div class="cmdk-item' + (idx === cmdkState.index ? ' active' : '') + '" data-idx="' + idx + '">' +
      '<span class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>' +
      '<span>' + it.title + '</span>' +
      (it.type === 'action' ? '<span class="meta">Action</span>' : '') + '</div>';
  }
  function highlightCmdk() {
    var nodes = document.querySelectorAll('#cmdkList .cmdk-item');
    nodes.forEach(function (n, i) { n.classList.toggle('active', i === cmdkState.index); });
    if (nodes[cmdkState.index]) nodes[cmdkState.index].scrollIntoView({ block: 'nearest' });
  }
  function runCmdkItem(it) {
    closeCmdk();
    if (!it) return;
    if (it.action === 'toggle-sidebar') { var t = document.getElementById('sidebarToggle'); if (t) t.click(); return; }
    if (it.action === 'toggle-theme') {
      var cur = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(cur === 'dark' ? 'light' : 'dark');
      return;
    }
    if (it.href) navigate(it.href);
  }
  function initCmdk() {
    var overlay = document.getElementById('cmdkOverlay');
    var input = document.getElementById('cmdkInput');
    var openBtn = document.getElementById('openCmdk');
    if (openBtn) openBtn.addEventListener('click', openCmdk);
    if (overlay) overlay.addEventListener('click', function (e) { if (e.target === overlay) closeCmdk(); });
    if (input) {
      input.addEventListener('input', function () { cmdkState.index = 0; renderCmdk(input.value); });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); cmdkState.index = Math.min(cmdkState.index + 1, cmdkState.items.length - 1); highlightCmdk(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); cmdkState.index = Math.max(cmdkState.index - 1, 0); highlightCmdk(); }
        else if (e.key === 'Enter') { e.preventDefault(); runCmdkItem(cmdkState.items[cmdkState.index]); }
        else if (e.key === 'Escape') { e.preventDefault(); closeCmdk(); }
      });
    }
    document.addEventListener('click', function (e) {
      var item = e.target.closest && e.target.closest('#cmdkList .cmdk-item');
      if (item) runCmdkItem(cmdkState.items[parseInt(item.getAttribute('data-idx'), 10)]);
    });
  }
  function showProgress(on) {
    var el = document.getElementById('spaProgress');
    if (!el) return;
    var bar = el.querySelector('.bar');
    if (on) bar.style.width = '70%';
    else { bar.style.width = '100%'; setTimeout(function () { bar.style.width = '0'; }, 200); }
  }
  function navigate(url, push) {
    if (push === undefined) push = true;
    if (!url || url.indexOf('/api/') === 0) { window.location.href = url; return; }
    showProgress(true);
    fetch(url, { headers: { 'X-Requested-With': 'MilkywaySPA' } })
      .then(function (r) { if (!r.ok) throw new Error('fail'); return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var nextMain = doc.getElementById('page-root');
        var curMain = document.getElementById('page-root');
        if (nextMain && curMain) {
          curMain.innerHTML = nextMain.innerHTML;
          document.title = doc.title || document.title;
          var path = new URL(url, window.location.origin).pathname;
          document.querySelectorAll('.nav-item').forEach(function (a) {
            var href = a.getAttribute('href');
            a.classList.toggle('active', href === path || (href !== '/' && path.indexOf(href) === 0));
          });
          if (push) history.pushState({ spa: true }, '', url);
          initPageScripts();
          window.scrollTo(0, 0);
        } else window.location.href = url;
      })
      .catch(function () { window.location.href = url; })
      .finally(function () { showProgress(false); });
  }
  function initSpaLinks() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === '_blank' || a.hasAttribute('download') || a.hasAttribute('data-full-reload')) return;
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#' || href.indexOf('mailto:') === 0) return;
      if (href.indexOf('http') === 0 && href.indexOf(window.location.origin) !== 0) return;
      try { var u = new URL(href, window.location.origin); if (u.origin !== window.location.origin || u.pathname.indexOf('/static/') === 0) return; } catch (err) { return; }
      e.preventDefault();
      navigate(href);
    });
    window.addEventListener('popstate', function () { navigate(window.location.pathname + window.location.search, false); });
  }
  function chartColors() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return { grid: dark ? 'rgba(255,255,255,0.06)' : 'rgba(30,27,46,0.06)', text: dark ? '#b0a9c4' : '#5b5670', accent: dark ? '#9b7dff' : '#7c5cfc', accent2: dark ? '#5eead4' : '#14b8a6' };
  }
  function initCharts() {
    if (typeof Chart === 'undefined') return;
    var memCanvas = document.getElementById('memoryChart');
    var reqCanvas = document.getElementById('requestsChart');
    if (!memCanvas && !reqCanvas) return;
    window.__milkywayCharts = window.__milkywayCharts || [];
    window.__milkywayCharts.forEach(function (c) { try { c.destroy(); } catch (e) {} });
    window.__milkywayCharts = [];
    fetch('/api/charts').then(function (r) { return r.json(); }).then(function (data) {
      var c = chartColors();
      if (memCanvas) {
        window.__milkywayCharts.push(new Chart(memCanvas, { type: 'line', data: { labels: data.memory_labels || [], datasets: [{ label: 'Memories', data: data.memory_counts || [], borderColor: c.accent, backgroundColor: c.accent + '33', fill: true, tension: 0.35, pointRadius: 3 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: c.text }, grid: { color: c.grid } }, y: { beginAtZero: true, ticks: { color: c.text, precision: 0 }, grid: { color: c.grid } } } } }));
      }
      if (reqCanvas) {
        window.__milkywayCharts.push(new Chart(reqCanvas, { type: 'bar', data: { labels: data.request_labels || [], datasets: [{ label: 'Activity', data: data.request_counts || [], backgroundColor: c.accent2, borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: c.text }, grid: { display: false } }, y: { beginAtZero: true, ticks: { color: c.text, precision: 0 }, grid: { color: c.grid } } } } }));
      }
    }).catch(function () {});
  }
  function initProfileModal() {
    function openM() { var m = document.getElementById('profileModal'); if (m) m.classList.add('open'); }
    function closeM() { var m = document.getElementById('profileModal'); if (m) m.classList.remove('open'); }
    var openBtn = document.getElementById('openProfileModal');
    var openBtnDash = document.getElementById('openProfileModalDash');
    var cancelBtn = document.getElementById('cancelProfileModal');
    var modal = document.getElementById('profileModal');
    if (openBtn) openBtn.onclick = openM;
    if (openBtnDash) openBtnDash.onclick = openM;
    if (cancelBtn) cancelBtn.onclick = closeM;
    if (modal) modal.onclick = function (e) { if (e.target === modal) closeM(); };
  }
  function initThemeButtons() {
    document.querySelectorAll('[data-theme-option]').forEach(function (btn) {
      btn.onclick = function () { applyTheme(btn.getAttribute('data-theme-option')); };
    });
  }
  function initPageScripts() { initProfileModal(); initThemeButtons(); initCharts(); }
  document.addEventListener('keydown', function (e) {
    var meta = e.metaKey || e.ctrlKey;
    if (meta && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (cmdkState.open) closeCmdk(); else openCmdk(); return; }
    if (meta && (e.key === 'b' || e.key === 'B')) { e.preventDefault(); var t = document.getElementById('sidebarToggle'); if (t) t.click(); return; }
    if (e.key === 'Escape') { closeCmdk(); var m = document.getElementById('profileModal'); if (m) m.classList.remove('open'); }
  });
  initTheme();
  document.addEventListener('DOMContentLoaded', function () {
    initSidebar(); initCmdk(); initSpaLinks(); initPageScripts();
    document.querySelectorAll('.kbd-mod').forEach(function (el) { el.textContent = isMac() ? '⌘' : 'Ctrl'; });
  });
  window.Milkyway = { navigate: navigate, openCmdk: openCmdk, applyTheme: applyTheme };
})();

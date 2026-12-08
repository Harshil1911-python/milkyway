(function () {
  'use strict';

  var THEME_KEY = 'milkyway-theme';
  var SIDEBAR_KEY = 'milkyway-sidebar-collapsed';

  function isMac() {
    return /Mac|iPhone|iPad/.test(navigator.platform || '');
  }

  /* ---------- Theme ---------- */
  function applyTheme(theme) {
    if (theme !== 'light' && theme !== 'dark') {
      theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    document.querySelectorAll('[data-theme-option]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-theme-option') === theme);
    });
    // Update chart colors if present
    if (window.__milkywayCharts) {
      try { window.__milkywayCharts.forEach(function (c) { c.update(); }); } catch (e) {}
    }
  }

  function initTheme() {
    var saved = localStorage.getItem(THEME_KEY);
    applyTheme(saved || 'auto');
  }

  /* ---------- Sidebar ---------- */
  function initSidebar() {
    var app = document.getElementById('app');
    var btn = document.getElementById('sidebarToggle');
    if (!app) return;
    if (localStorage.getItem(SIDEBAR_KEY) === '1') app.classList.add('sidebar-collapsed');
    if (btn) {
      btn.addEventListener('click', function () {
        app.classList.toggle('sidebar-collapsed');
        localStorage.setItem(SIDEBAR_KEY, app.classList.contains('sidebar-collapsed') ? '1' : '0');
      });
    }
  }

  /* ---------- Command palette ---------- */
  var PAGES = [
    { type: 'page', title: 'Dashboard', href: '/', keywords: 'home overview' },
    { type: 'page', title: 'Memories', href: '/memories', keywords: 'memory context' },
    { type: 'page', title: 'Projects', href: '/projects', keywords: 'project' },
    { type: 'page', title: 'Documents', href: '/documents', keywords: 'files docs' },
    { type: 'page', title: 'Knowledge Base', href: '/knowledge', keywords: 'kb knowledge' },
    { type: 'page', title: 'Search', href: '/search', keywords: 'find' },
    { type: 'page', title: 'Connected AIs', href: '/ais', keywords: 'ai agents' },
    { type: 'page', title: 'Automations', href: '/automations', keywords: 'workflow' },
    { type: 'page', title: 'MCP Connections', href: '/mcp', keywords: 'mcp connector' },
    { type: 'page', title: 'Analytics', href: '/analytics', keywords: 'stats charts' },
    { type: 'page', title: 'History', href: '/history', keywords: 'activity log' },
    { type: 'page', title: 'Privacy & Access', href: '/privacy', keywords: 'security' },
    { type: 'page', title: 'Settings', href: '/settings', keywords: 'preferences theme' }
  ];
  var ACTIONS = [
    { type: 'action', title: 'Toggle sidebar', action: 'toggle-sidebar', keywords: 'collapse expand panel' },
    { type: 'action', title: 'Toggle dark mode', action: 'toggle-theme', keywords: 'theme light dark' },
    { type: 'action', title: 'Create memory', href: '/memories', keywords: 'add new save' },
    { type: 'action', title: 'Open health API', href: '/api/health', keywords: 'status' }
  ];

  var cmdkState = { open: false, index: 0, items: [] };

  function openCmdk() {
    var overlay = document.getElementById('cmdkOverlay');
    var input = document.getElementById('cmdkInput');
    if (!overlay) return;
    overlay.classList.add('open');
    cmdkState.open = true;
    cmdkState.index = 0;
    if (input) {
      input.value = '';
      setTimeout(function () { input.focus(); }, 10);
    }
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
      return list.filter(function (it) {
        return (it.title + ' ' + (it.keywords || '')).toLowerCase().indexOf(q) !== -1;
      });
    }
    return { pages: match(PAGES), actions: match(ACTIONS) };
  }

  function renderCmdk(q) {
    var list = document.getElementById('cmdkList');
    if (!list) return;
    var groups = filterItems(q);
    cmdkState.items = groups.pages.concat(groups.actions);
    if (!cmdkState.items.length) {
      list.innerHTML = '<div class="cmdk-empty">No results</div>';
      return;
    }
    var html = '';
    if (groups.pages.length) {
      html += '<div class="cmdk-section">Pages</div>';
      groups.pages.forEach(function (it, i) {
        html += cmdkItemHtml(it, i);
      });
    }
    if (groups.actions.length) {
      html += '<div class="cmdk-section">Actions</div>';
      groups.actions.forEach(function (it, i) {
        html += cmdkItemHtml(it, groups.pages.length + i);
      });
    }
    list.innerHTML = html;
    highlightCmdk();
  }

  function cmdkItemHtml(it, idx) {
    var meta = it.type === 'action' ? 'Action' : '';
    return (
      '<div class="cmdk-item' + (idx === cmdkState.index ? ' active' : '') + '" data-idx="' + idx + '" role="option">' +
      '<span class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>' +
      '<span>' + escapeHtml(it.title) + '</span>' +
      (meta ? '<span class="meta">' + meta + '</span>' : '') +
      '</div>'
    );
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function highlightCmdk() {
    var nodes = document.querySelectorAll('#cmdkList .cmdk-item');
    nodes.forEach(function (n, i) {
      n.classList.toggle('active', i === cmdkState.index);
    });
    var active = nodes[cmdkState.index];
    if (active) active.scrollIntoView({ block: 'nearest' });
  }

  function runCmdkItem(it) {
    closeCmdk();
    if (!it) return;
    if (it.action === 'toggle-sidebar') {
      document.getElementById('sidebarToggle') && document.getElementById('sidebarToggle').click();
      return;
    }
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
    if (overlay) {
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) closeCmdk();
      });
    }
    if (input) {
      input.addEventListener('input', function () {
        cmdkState.index = 0;
        renderCmdk(input.value);
      });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          cmdkState.index = Math.min(cmdkState.index + 1, cmdkState.items.length - 1);
          highlightCmdk();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          cmdkState.index = Math.max(cmdkState.index - 1, 0);
          highlightCmdk();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          runCmdkItem(cmdkState.items[cmdkState.index]);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          closeCmdk();
        }
      });
    }
    document.addEventListener('click', function (e) {
      var item = e.target.closest && e.target.closest('#cmdkList .cmdk-item');
      if (item) {
        var idx = parseInt(item.getAttribute('data-idx'), 10);
        runCmdkItem(cmdkState.items[idx]);
      }
    });
  }

  /* ---------- SPA navigation ---------- */
  function showProgress(on) {
    var el = document.getElementById('spaProgress');
    if (!el) return;
    var bar = el.querySelector('.bar');
    if (on) {
      bar.style.width = '70%';
    } else {
      bar.style.width = '100%';
      setTimeout(function () { bar.style.width = '0'; }, 200);
    }
  }

  function navigate(url, push) {
    if (push === undefined) push = true;
    if (!url || url.indexOf('/api/') === 0) {
      window.location.href = url;
      return;
    }
    // full reload for form-only flows still ok
    showProgress(true);
    fetch(url, { headers: { 'X-Requested-With': 'MilkywaySPA' } })
      .then(function (r) {
        if (!r.ok) throw new Error('nav failed');
        return r.text();
      })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var nextMain = doc.getElementById('page-root');
        var curMain = document.getElementById('page-root');
        if (nextMain && curMain) {
          curMain.innerHTML = nextMain.innerHTML;
          document.title = doc.title || document.title;
          // update active nav
          var path = new URL(url, window.location.origin).pathname;
          document.querySelectorAll('.nav-item').forEach(function (a) {
            var href = a.getAttribute('href');
            var active = href === path || (href !== '/' && path.indexOf(href) === 0);
            a.classList.toggle('active', active);
          });
          if (push) history.pushState({ spa: true }, '', url);
          initPageScripts();
          window.scrollTo(0, 0);
        } else {
          window.location.href = url;
        }
      })
      .catch(function () {
        window.location.href = url;
      })
      .finally(function () {
        showProgress(false);
      });
  }

  function initSpaLinks() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === '_blank' || a.hasAttribute('download')) return;
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#' || href.indexOf('mailto:') === 0) return;
      if (href.indexOf('http') === 0 && href.indexOf(window.location.origin) !== 0) return;
      // let POST-style delete links that need full navigation still work if data-full
      if (a.hasAttribute('data-full-reload')) return;
      // only same-origin app paths
      try {
        var u = new URL(href, window.location.origin);
        if (u.origin !== window.location.origin) return;
        if (u.pathname.indexOf('/static/') === 0) return;
      } catch (err) {
        return;
      }
      e.preventDefault();
      navigate(href);
    });
    window.addEventListener('popstate', function () {
      navigate(window.location.pathname + window.location.search, false);
    });
  }

  /* ---------- Dashboard charts ---------- */
  function chartColors() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      grid: dark ? 'rgba(255,255,255,0.06)' : 'rgba(30,27,46,0.06)',
      text: dark ? '#b0a9c4' : '#5b5670',
      accent: dark ? '#9b7dff' : '#7c5cfc',
      accent2: dark ? '#5eead4' : '#14b8a6'
    };
  }

  function initCharts() {
    if (typeof Chart === 'undefined') return;
    var memCanvas = document.getElementById('memoryChart');
    var reqCanvas = document.getElementById('requestsChart');
    if (!memCanvas && !reqCanvas) return;

    window.__milkywayCharts = window.__milkywayCharts || [];
    // destroy old
    window.__milkywayCharts.forEach(function (c) { try { c.destroy(); } catch (e) {} });
    window.__milkywayCharts = [];

    fetch('/api/charts')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var c = chartColors();
        if (memCanvas) {
          var chart = new Chart(memCanvas, {
            type: 'line',
            data: {
              labels: data.memory_labels || [],
              datasets: [{
                label: 'Memories',
                data: data.memory_counts || [],
                borderColor: c.accent,
                backgroundColor: c.accent + '33',
                fill: true,
                tension: 0.35,
                pointRadius: 3
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: c.text }, grid: { color: c.grid } },
                y: { beginAtZero: true, ticks: { color: c.text, precision: 0 }, grid: { color: c.grid } }
              }
            }
          });
          window.__milkywayCharts.push(chart);
        }
        if (reqCanvas) {
          var chart2 = new Chart(reqCanvas, {
            type: 'bar',
            data: {
              labels: data.request_labels || [],
              datasets: [{
                label: 'Activity',
                data: data.request_counts || [],
                backgroundColor: c.accent2,
                borderRadius: 6
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { color: c.text }, grid: { display: false } },
                y: { beginAtZero: true, ticks: { color: c.text, precision: 0 }, grid: { color: c.grid } }
              }
            }
          });
          window.__milkywayCharts.push(chart2);
        }
      })
      .catch(function () {});
  }

  function initProfileModal() {
    function openProfileModal() {
      var modal = document.getElementById('profileModal');
      if (modal) modal.classList.add('open');
    }
    function closeProfileModal() {
      var modal = document.getElementById('profileModal');
      if (modal) modal.classList.remove('open');
    }
    var openBtn = document.getElementById('openProfileModal');
    var openBtnDash = document.getElementById('openProfileModalDash');
    var closeBtn = document.getElementById('closeProfileModal');
    var cancelBtn = document.getElementById('cancelProfileModal');
    var modal = document.getElementById('profileModal');
    if (openBtn) openBtn.onclick = openProfileModal;
    if (openBtnDash) openBtnDash.onclick = openProfileModal;
    if (closeBtn) closeBtn.onclick = closeProfileModal;
    if (cancelBtn) cancelBtn.onclick = closeProfileModal;
    if (modal) {
      modal.onclick = function (e) {
        if (e.target === modal) closeProfileModal();
      };
    }
    var photoInput = document.getElementById('photoInput');
    var preview = document.getElementById('photoPreview');
    if (photoInput && preview) {
      photoInput.onchange = function () {
        if (this.files && this.files[0]) preview.src = URL.createObjectURL(this.files[0]);
      };
    }
  }

  function initThemeButtons() {
    document.querySelectorAll('[data-theme-option]').forEach(function (btn) {
      btn.onclick = function () {
        applyTheme(btn.getAttribute('data-theme-option'));
      };
    });
  }


  /* ---------- Chart lightbox (click to enlarge + zoom) ---------- */
  var __lbChart = null;
  var __lbZoom = 1;
  var __lbConfig = null;

  function openChartLightbox(title, config) {
    var box = document.getElementById('chartLightbox');
    var titleEl = document.getElementById('chartLightboxTitle');
    var canvas = document.getElementById('chartLightboxCanvas');
    if (!box || !canvas || typeof Chart === 'undefined') return;
    if (titleEl) titleEl.textContent = title || 'Chart';
    __lbZoom = 1;
    __lbConfig = JSON.parse(JSON.stringify(config));
    if (__lbChart) { try { __lbChart.destroy(); } catch (e) {} __lbChart = null; }
    box.classList.add('open');
    box.setAttribute('aria-hidden', 'false');
    // slight delay so canvas has size
    setTimeout(function () {
      var ctx = canvas.getContext('2d');
      var conf = JSON.parse(JSON.stringify(__lbConfig));
      conf.options = conf.options || {};
      conf.options.responsive = true;
      conf.options.maintainAspectRatio = false;
      __lbChart = new Chart(ctx, conf);
      applyLbZoom();
    }, 40);
  }

  function applyLbZoom() {
    var wrap = document.querySelector('.chart-lightbox-canvas-wrap');
    if (!wrap) return;
    wrap.style.transform = 'scale(' + __lbZoom + ')';
    wrap.style.transformOrigin = 'center top';
  }

  function closeChartLightbox() {
    var box = document.getElementById('chartLightbox');
    if (box) {
      box.classList.remove('open');
      box.setAttribute('aria-hidden', 'true');
    }
    if (__lbChart) { try { __lbChart.destroy(); } catch (e) {} __lbChart = null; }
    __lbConfig = null;
    __lbZoom = 1;
  }

  function initChartLightbox() {
    var closeBtn = document.getElementById('chartLightboxClose');
    var zin = document.getElementById('chartZoomIn');
    var zout = document.getElementById('chartZoomOut');
    var box = document.getElementById('chartLightbox');
    if (closeBtn) closeBtn.onclick = closeChartLightbox;
    if (box) {
      box.onclick = function (e) {
        if (e.target === box) closeChartLightbox();
      };
    }
    if (zin) zin.onclick = function () {
      __lbZoom = Math.min(2.5, __lbZoom + 0.2);
      applyLbZoom();
    };
    if (zout) zout.onclick = function () {
      __lbZoom = Math.max(0.6, __lbZoom - 0.2);
      applyLbZoom();
    };
  }

  function wireChartCards() {
    document.querySelectorAll('.chart-card').forEach(function (card) {
      if (card.__wired) return;
      card.__wired = true;
      card.addEventListener('click', function () {
        var canvas = card.querySelector('canvas');
        if (!canvas || !window.__milkywayCharts) return;
        var chart = window.__milkywayCharts.find(function (c) { return c && c.canvas === canvas; });
        if (!chart) return;
        var title = (card.querySelector('h3') || {}).textContent || 'Chart';
        var config = {
          type: chart.config.type,
          data: JSON.parse(JSON.stringify(chart.data)),
          options: JSON.parse(JSON.stringify(chart.options || {}))
        };
        openChartLightbox(title, config);
      });
    });
  }

  function initPageScripts() {
    initProfileModal();
    initThemeButtons();
    initCharts();
    initChartLightbox();
    // wire after charts may async-load
    setTimeout(wireChartCards, 400);
    setTimeout(wireChartCards, 1200);
  }

  /* ---------- Shortcuts ---------- */
  document.addEventListener('keydown', function (e) {
    var meta = e.metaKey || e.ctrlKey;
    // Cmd/Ctrl + K → command palette
    if (meta && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (cmdkState.open) closeCmdk();
      else openCmdk();
      return;
    }
    // Cmd/Ctrl + B → sidebar
    if (meta && (e.key === 'b' || e.key === 'B')) {
      e.preventDefault();
      var t = document.getElementById('sidebarToggle');
      if (t) t.click();
      return;
    }
    // Escape
    if (e.key === 'Escape') {
      closeCmdk();
      closeChartLightbox();
      var modal = document.getElementById('profileModal');
      if (modal) modal.classList.remove('open');
    }
  });

  // boot
  initTheme();
  document.addEventListener('DOMContentLoaded', function () {
    initSidebar();
    initCmdk();
    initSpaLinks();
    initPageScripts();
    // update kbd hint for non-mac
    document.querySelectorAll('.kbd-mod').forEach(function (el) {
      el.textContent = isMac() ? '⌘' : 'Ctrl';
    });
  });

  // expose
  window.Milkyway = { navigate: navigate, openCmdk: openCmdk, applyTheme: applyTheme };
})();

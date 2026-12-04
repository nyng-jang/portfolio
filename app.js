/* 장나영 포트폴리오 — 외부 라이브러리 없이 동작하는 인터랙션 모음 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var sda = !reduce && CSS.supports && CSS.supports('animation-timeline: view()');
  root.classList.add(reduce ? 'still' : 'motion');
  if (sda) root.classList.add('sda');
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };

  /* 1. 이름 글자 분할 */
  $$('.split').forEach(function (h) {
    var t = h.textContent; h.textContent = '';
    Array.from(t).forEach(function (c, i) {
      var s = doc.createElement('span'); s.className = 'ch'; s.setAttribute('aria-hidden', 'true');
      s.style.setProperty('--i', i); s.textContent = c; h.appendChild(s);
    });
  });

  /* 2. 히어로 캔버스: 포인터에 반응하는 입자 네트워크 */
  (function field() {
    var cv = $('.field'); if (!cv) return;
    var ctx = cv.getContext('2d'), pts = [], W = 0, H = 0, dpr = Math.min(devicePixelRatio || 1, 2);
    var mouse = { x: -9999, y: -9999 }, running = false, raf = 0;
    function color() { return getComputedStyle(root).getPropertyValue('--accent').trim() || '#0071e3'; }
    function size() {
      var r = cv.getBoundingClientRect(); W = r.width; H = r.height;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(90, W * H / 14000)); pts = [];
      for (var i = 0; i < n; i++) pts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35 });
    }
    function draw() {
      var c = color(); ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (!reduce) {
          var dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < 14400) { var f = (14400 - d2) / 14400 * .6; p.vx += dx / 120 * f * .1; p.vy += dy / 120 * f * .1; }
          p.vx *= .985; p.vy *= .985; p.x += p.vx + (Math.random() - .5) * .05; p.y += p.vy + (Math.random() - .5) * .05;
          if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1;
        }
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j], ex = p.x - q.x, ey = p.y - q.y, e2 = ex * ex + ey * ey;
          if (e2 < 13000) { ctx.globalAlpha = (1 - e2 / 13000) * .22; ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }
        ctx.globalAlpha = .55; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (running) raf = requestAnimationFrame(draw);
    }
    function start() { if (running || reduce) return; running = true; raf = requestAnimationFrame(draw); }
    function stop() { running = false; cancelAnimationFrame(raf); }
    size(); draw();
    addEventListener('resize', function () { size(); if (!running) draw(); });
    cv.parentElement.addEventListener('pointermove', function (ev) { var r = cv.getBoundingClientRect(); mouse.x = ev.clientX - r.left; mouse.y = ev.clientY - r.top; });
    cv.parentElement.addEventListener('pointerleave', function () { mouse.x = mouse.y = -9999; });
    new IntersectionObserver(function (es) { es[0].isIntersecting ? start() : stop(); }).observe(cv);
    doc.addEventListener('visibilitychange', function () { doc.hidden ? stop() : start(); });
  })();

  /* 3. 자석 버튼 */
  if (finePointer && !reduce) $$('.magnetic').forEach(function (b) {
    b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect();
      b.style.transform = 'translate(' + (e.clientX - r.left - r.width / 2) * .25 + 'px,' + (e.clientY - r.top - r.height / 2) * .35 + 'px)'; });
    b.addEventListener('pointerleave', function () { b.style.transform = ''; });
  });

  /* 4. 스포트라이트 + 3D 기울기 */
  if (finePointer) {
    $$('.glow').forEach(function (el) {
      el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', e.clientX - r.left + 'px'); el.style.setProperty('--my', e.clientY - r.top + 'px'); });
    });
    if (!reduce) $$('.tilt').forEach(function (el) {
      el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        el.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg'); el.style.setProperty('--ry', (x * 8).toFixed(2) + 'deg'); });
      el.addEventListener('pointerleave', function () { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
  }

  /* 5. 수치 표 → 벤토 그리드 (표는 스크린리더용으로 유지) */
  var countTargets = [];
  (function bento() {
    var box = $('.bento'), table = $('#numbers table'); if (!box || !table) return;
    var rows = {};
    $$('tr', table).forEach(function (tr) { var th = $('th', tr), tds = $$('td', tr); if (th && tds.length) rows[th.textContent.trim()] = { v: tds[0].textContent.trim(), src: tds[1] ? tds[1].textContent.trim() : '' }; });
    var weeks = $$('.weeks li').map(function (li) { var m = li.textContent.match(/(\d+)주차 (\d+)일/); return m ? [+m[1], +m[2]] : null; }).filter(Boolean);
    var anchor = $('#numbers .anchor');
    function lead(s) { var m = (s || '').match(/^(\d+(?:\.\d+)?)/); return m ? m[1] : ''; }
    function esc(s) { var d = doc.createElement('div'); d.textContent = s; return d.innerHTML; }
    function num(v, unit) { return '<p class="num"><span class="count" data-to="' + v + '">' + v + '</span><small>' + unit + '</small></p>'; }
    var r = rows, html = '';
    if (r['기록한 날']) {
      var mx = Math.max.apply(null, weeks.map(function (w) { return w[1]; }).concat([1]));
      html += '<div class="tile big glow"><p class="label">기록한 날</p>' + num(lead(r['기록한 날'].v), '일') +
        '<div><div class="bars" role="img" aria-label="주차별 기록 일수">' + weeks.map(function (w, i) { return '<i style="--h:' + (w[1] / mx) + ';--i:' + i + '" title="' + w[0] + '주차 ' + w[1] + '일"></i>'; }).join('') +
        '</div><div class="bars-x"><span>1주</span><span>' + weeks.length + '주</span></div></div><p class="src">' + esc(r['기록한 날'].src) + '</p></div>';
    }
    var att = r['훈련 출석'];
    if (att) {
      var pm = att.v.match(/(\d+)\/(\d+)/), rate = (att.v.match(/출석률\s*([\d.]+)%/) || [])[1] || '';
      var frac = pm ? (+pm[1]) / (+pm[2]) : 0, len = 2 * Math.PI * 52;
      html += '<div class="tile wide glow"><p class="label">훈련 출석률</p><div class="ring" style="--len:' + len.toFixed(1) + ';--off:' + (len * (1 - frac)).toFixed(1) + '">' +
        '<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="rg"><stop offset="0" stop-color="#0071e3"/><stop offset="1" stop-color="#a259ff"/></linearGradient></defs>' +
        '<circle class="track" cx="60" cy="60" r="52"/><circle class="val" cx="60" cy="60" r="52"/></svg><b><span class="count" data-to="' + rate + '">' + rate + '</span>%</b></div>' +
        '<p class="src">' + esc(att.v.replace(/\s*·\s*출석률.*/, '')) + ' · ' + esc(att.src) + '</p></div>';
    }
    [['아침 기록', '일'], ['마무리 기록', '일'], ['기록이 있는 주', '주'], ['제출한 과제', '개']].forEach(function (k) {
      var row = r[k[0]]; if (!row) return;
      var v = k[0] === '기록이 있는 주' ? (row.v.match(/(\d+)주$/) || [])[1] || lead(row.v) : lead(row.v);
      var note = row.v.replace(/^[\d.]+\S*\s*/, '').replace(/[()]/g, '');
      if (k[0] === '기록이 있는 주') note = row.v;
      html += '<div class="tile glow"><p class="label">' + k[0] + '</p>' + num(v, k[1]) + '<p class="src">' + (note ? esc(note) + ' · ' : '') + esc(row.src) + '</p></div>';
    });
    if (anchor) {
      var d = (anchor.textContent.match(/(\d{4}-\d{2}-\d{2})/) || [])[1];
      html += '<a class="tile wide glow link" href="#scene-' + d + '"><p class="label">그날의 기록</p><p style="margin:0;font-size:20px;font-weight:700;line-height:1.5">' +
        esc(anchor.textContent.replace(/\s*\(출처.*\)\s*$/, '')) + '</p></a>';
    }
    box.innerHTML = html;
    $$('.tile', box).forEach(function (t) { t.classList.add('reveal'); });
    box.removeAttribute('aria-hidden'); box.setAttribute('aria-hidden', 'true');
    $('#numbers-section').classList.add('has-bento');
    var days = $('[data-stat=days]'); if (days && r['기록한 날']) days.textContent = lead(r['기록한 날'].v);
  })();

  /* 6. 숫자 카운트업 */
  function count(el) {
    if (reduce || el.dataset.done) return; el.dataset.done = 1;
    var to = parseFloat(el.dataset.to), dec = (el.dataset.to.split('.')[1] || '').length, t0 = 0;
    (function step(t) { t0 = t0 || t; var p = Math.min((t - t0) / 1300, 1), k = 1 - Math.pow(1 - p, 4);
      el.textContent = (to * k).toFixed(dec); if (p < 1) requestAnimationFrame(step); })(performance.now());
  }

  /* 7. 등장 감지 (스크롤 기반 애니메이션 미지원 시 대체 + 카운트/링 트리거) */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (en) { if (!en.isIntersecting) return; en.target.classList.add('in'); $$('.count', en.target).forEach(count); io.unobserve(en.target); });
  }, { threshold: .15, rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach(function (el) { reduce ? el.classList.add('in') : io.observe(el); });

  /* 8. 스크롤: 진행 막대(대체), 상단바, 타임라인 채움 */
  var tl = $('.timeline'), nodes = $$('.node'), supportsScrollTL = CSS.supports && CSS.supports('animation-timeline: scroll()');
  var ticking = false;
  function onScroll() {
    ticking = false;
    var h = root, max = h.scrollHeight - h.clientHeight, y = h.scrollTop || doc.body.scrollTop;
    if (!supportsScrollTL) $('.progress').style.setProperty('--p', max > 0 ? y / max : 0);
    doc.body.classList.toggle('scrolled', y > 10);
    if (tl) {
      // 선이 실제로 그려지는 구간(첫 점 중심 ~ 목록 끝)과 같은 기준으로 채움·점등을 계산
      var r = tl.getBoundingClientRect(), mid = innerHeight * .55;
      var top = r.top + dotTop, len = r.bottom - top, tip = mid;
      var f = Math.max(0, Math.min(1, (tip - top) / len));
      tl.style.setProperty('--fill', f.toFixed(4));
      nodes.forEach(function (n) {
        var cy = n.getBoundingClientRect().top + dotTop, on = cy <= top + f * len + .5;
        n.classList.toggle('on', on);
        if (on) n.style.setProperty('--c', gradAt((cy - top) / len));
      });
    }
  }
  /* 타임라인: 점 위치와 선 그라데이션 색 */
  var dotTop = 0, stops = [];
  function hex(c) { c = c.trim().replace('#', ''); return [0, 2, 4].map(function (k) { return parseInt(c.substr(k, 2), 16); }); }
  function measure() {
    if (!tl || !nodes.length) return;
    var cs = getComputedStyle(nodes[0], '::before');
    dotTop = parseFloat(cs.top) + parseFloat(cs.height) / 2;
    var st = getComputedStyle(root); stops = ['--g1', '--g2', '--g3'].map(function (v) { return hex(st.getPropertyValue(v)); });
  }
  function gradAt(t) {
    t = Math.max(0, Math.min(1, t)); var seg = t < .5 ? 0 : 1, u = (t - seg * .5) * 2, a = stops[seg], b = stops[seg + 1];
    return 'rgb(' + a.map(function (x, k) { return Math.round(x + (b[k] - x) * u); }).join(',') + ')';
  }
  measure(); addEventListener('resize', function () { measure(); onScroll(); });
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* 9. 상단바 활성 섹션 표시(움직이는 알약) */
  (function navPill() {
    var links = $$('.links a'), pill = $('.pill'); if (!pill) return;
    function move(a) {
      links.forEach(function (l) { l.removeAttribute('aria-current'); });
      if (!a) { pill.style.setProperty('--o', 0); return; }
      a.setAttribute('aria-current', 'true');
      pill.style.setProperty('--x', a.offsetLeft + 'px'); pill.style.setProperty('--w', a.offsetWidth + 'px'); pill.style.setProperty('--o', 1);
    }
    var map = {}; links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var vis = {};
    var sio = new IntersectionObserver(function (es) {
      es.forEach(function (en) { vis[en.target.id] = en.isIntersecting ? en.intersectionRatio : 0; });
      var best = null, bv = 0; Object.keys(vis).forEach(function (k) { if (vis[k] > bv) { bv = vis[k]; best = k; } });
      move(best ? map[best] : null);
    }, { threshold: [0, .1, .25, .5, .75], rootMargin: '-56px 0px -40% 0px' });
    Object.keys(map).forEach(function (id) { var s = doc.getElementById(id); if (s) sio.observe(s); });
    addEventListener('resize', function () { var a = $('.links a[aria-current]'); if (a) move(a); });
  })();

  /* 10. 능력 탭 */
  (function tabs() {
    var wrap = $('#abilities'), bar = $('.tabs'); if (!wrap || !bar) return;
    var group = null, groups = [];
    Array.prototype.slice.call(wrap.children).forEach(function (el) {
      if (el.tagName === 'H3') { group = el.textContent.trim(); groups.push(group); }
      else if (el.tagName === 'P' && group) {
        el.dataset.group = group; el.dataset.k = groups.length;
        // 카드 머리: 능력 라벨 + 날짜
        var head = doc.createElement('span'); head.className = 'ab-head';
        var chip = doc.createElement('span'); chip.className = 'ab-chip'; chip.textContent = group; head.appendChild(chip);
        var t = $('time', el); if (t) head.appendChild(t);
        el.insertBefore(head, el.firstChild);
      }
    });
    wrap.classList.add('cards');
    if (!groups.length) { bar.remove(); return; }
    var names = ['전체'].concat(groups), thumb = doc.createElement('span'); thumb.className = 'thumb'; bar.appendChild(thumb);
    var btns = names.map(function (n, i) {
      var b = doc.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'tab-' + i; b.textContent = n;
      b.setAttribute('aria-controls', 'abilities'); b.addEventListener('click', function () { select(i, true); }); bar.appendChild(b); return b;
    });
    wrap.setAttribute('role', 'tabpanel');
    wrap.parentElement.classList.add('tabbed-host');
    function select(i, focus) {
      btns.forEach(function (b, j) { b.setAttribute('aria-selected', j === i); b.tabIndex = j === i ? 0 : -1; });
      wrap.setAttribute('aria-labelledby', btns[i].id);
      wrap.classList.toggle('tabbed', i > 0);
      $$('p', wrap).forEach(function (p) { p.hidden = i > 0 && p.dataset.group !== names[i]; });
      thumb.style.setProperty('--x', (btns[i].offsetLeft - 4) + 'px'); thumb.style.setProperty('--w', btns[i].offsetWidth + 'px');
      if (focus) btns[i].focus();
    }
    bar.addEventListener('keydown', function (e) {
      var i = btns.indexOf(doc.activeElement); if (i < 0) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); select((i + 1) % btns.length, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); select((i - 1 + btns.length) % btns.length, true); }
    });
    wrap.classList.add('tabbed-ready'); select(0, false);
    addEventListener('resize', function () { var i = btns.findIndex(function (b) { return b.getAttribute('aria-selected') === 'true'; }); select(Math.max(i, 0), false); });
  })();

  /* 11. 13번 앱 D-day */
  $$('.countdown').forEach(function (el) {
    var due = new Date(el.dataset.due + 'T00:00:00'), now = new Date(); now.setHours(0, 0, 0, 0);
    var d = Math.round((due - now) / 864e5), label = d > 0 ? 'D-' + d : d === 0 ? 'D-DAY' : '공개 준비 중';
    el.innerHTML = '<b>' + label + '</b>' + el.textContent;
  });

  /* 13. 빠른 이동 팔레트 (⌘K / Ctrl+K / '/') */
  (function palette() {
    var dlg = $('.palette'); if (!dlg || !dlg.showModal) return;
    var input = $('#pal-q'), list = $('.pal-list'), opener = null, sel = 0, items = [];
    var all = [
      { t: '이야기', s: '섹션', h: '#story' }, { t: '수치', s: '섹션', h: '#numbers-section' }, { t: '대표작', s: '섹션', h: '#works' }, { t: '문서', s: '섹션', h: '#docs' },
      { t: '10번 논문 PDF', s: '파일', h: 'thesis.pdf' }, { t: '이력서 PDF', s: '파일', h: 'docs/resume.pdf' },
      { t: '자기소개서 PDF', s: '파일', h: 'docs/cover-letter.pdf' }, { t: '경력기술서 PDF', s: '파일', h: 'docs/career-statement.pdf' }
    ];
    $$('.scene').forEach(function (s) { all.push({ t: $('h3', s).textContent, s: '장면 · ' + ($('.chip', s) || { textContent: '' }).textContent, h: '#' + s.id }); });
    function render() {
      var q = input.value.trim().toLowerCase();
      items = all.filter(function (it) { return !q || (it.t + ' ' + it.s).toLowerCase().indexOf(q) > -1; });
      sel = Math.min(sel, Math.max(items.length - 1, 0));
      list.innerHTML = items.length ? items.map(function (it, i) {
        return '<li role="option" id="opt-' + i + '" aria-selected="' + (i === sel) + '" data-i="' + i + '"><span>' + it.t + '</span><small>' + it.s + '</small></li>'; }).join('')
        : '<li aria-disabled="true">결과 없음</li>';
      input.setAttribute('aria-activedescendant', items.length ? 'opt-' + sel : '');
      var cur = $('[aria-selected=true]', list); if (cur) cur.scrollIntoView({ block: 'nearest' });
    }
    function go(it) {
      if (!it) return; dlg.close();
      if (it.h.charAt(0) === '#') {
        var t = doc.querySelector(it.h); if (!t) return;
        t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        if (t.classList.contains('scene')) { t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); t.focus({ preventScroll: true }); }
        history.replaceState(null, '', it.h);
      } else { location.href = it.h; }
    }
    function open() { opener = doc.activeElement; input.value = ''; sel = 0; render(); dlg.showModal(); input.focus(); }
    $$('[data-open-palette]').forEach(function (b) { b.addEventListener('click', open); });
    doc.addEventListener('keydown', function (e) {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); dlg.open ? dlg.close() : open(); }
      else if (e.key === '/' && !dlg.open && !/INPUT|TEXTAREA/.test(doc.activeElement.tagName)) { e.preventDefault(); open(); }
    });
    input.addEventListener('input', function () { sel = 0; render(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, items.length - 1); render(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); render(); }
      if (e.key === 'Enter') { e.preventDefault(); go(items[sel]); }
    });
    list.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) go(items[+li.dataset.i]); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', function () { if (opener && opener.focus) opener.focus(); });
  })();

  /* 14. 수치 타일 → 장면 이동 시 강조 */
  doc.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#scene-"]'); if (!a) return;
    var t = doc.querySelector(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); t.focus({ preventScroll: true });
  });
})();

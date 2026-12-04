/* 보도자료 요약 검수기 — 화면 동작. 채점은 checker.js가 담당. */
(function () {
  'use strict';
  var C = window.Checker, EX = window.EXAMPLES, P = C.PAPER;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function show(el, html) { el.innerHTML = html; el.hidden = false; }
  function safe(fn, out) {
    return function () {
      try { fn(); } catch (e) { show(out, '<p class="err">처리 중 문제가 생겼습니다. 입력을 확인한 뒤 다시 시도해 주세요.</p>'); if (window.console) console.error(e); }
    };
  }
  var TRUNC = '<p class="warn">입력이 ' + C.MAX_INPUT.toLocaleString() + '자를 넘어 앞부분만 검사했습니다.</p>';

  /* 탭 */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role=tab]'));
  function select(id, focus) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('aria-controls') === id;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
      if (on && focus) t.focus();
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t.getAttribute('aria-controls')); history.replaceState(null, '', '#' + t.getAttribute('aria-controls')); });
    t.addEventListener('keydown', function (e) {
      var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return;
      e.preventDefault(); var j = (i + n + tabs.length) % tabs.length; select(tabs[j].getAttribute('aria-controls'), true);
    });
  });
  document.querySelectorAll('.steps a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault(); var id = a.getAttribute('href').slice(1);
      select(id); history.replaceState(null, '', '#' + id); $('tasks').scrollIntoView({ behavior: 'smooth' });
    });
  });
  var start = location.hash.slice(1); if (['prompt', 'format', 'facts'].indexOf(start) >= 0) select(start);

  /* ① 지시문 */
  $('p-ex').addEventListener('change', function () { $('p-note-ex').hidden = !this.checked; });
  $('p-run').addEventListener('click', safe(function () {
    var text = C.buildPrompt({ pressRelease: $('p-src').value, withExample: $('p-ex').checked, example: EX.formatExample });
    $('p-text').value = text; $('p-out').hidden = false; $('p-msg').textContent = $('p-src').value.trim() ? '' : '보도자료 본문 자리를 비워 두었습니다. AI에 붙여 넣을 때 채워 주세요.';
  }, $('p-out')));
  $('p-copy').addEventListener('click', function () {
    var t = $('p-text'), msg = $('p-msg');
    var done = function () { msg.textContent = '복사했습니다. 사용 중인 AI에 붙여 넣으세요.'; };
    var fail = function () { t.focus(); t.select(); msg.textContent = '자동 복사가 막혀 있어 지시문을 선택해 두었습니다. Ctrl+C(⌘C)로 복사하세요.'; };
    var ok = false;
    try { t.focus(); t.select(); ok = document.execCommand('copy'); } catch (e) { ok = false; }
    if (ok) return done();
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done, fail); else fail();
  });

  /* ② 형식 검사 */
  $('f-run').addEventListener('click', safe(function () {
    var r = C.checkFormat($('f-src').value), out = $('f-out');
    if (!r.ok) return show(out, '<p class="err">' + esc(r.error) + '</p>');
    var all = r.passed === r.total;
    var html = '<div class="score ' + (all ? 'good' : 'bad') + '"><b>' + r.passed + '<small>/5</small></b><span>' +
      (all ? '형식 규칙 5개를 모두 지켰습니다.' : (r.total - r.passed) + '개 항목을 고쳐야 합니다.') + '</span></div><ul class="checks">';
    r.items.forEach(function (it) {
      html += '<li class="' + (it.pass ? 'ok' : 'no') + '"><span class="mark" aria-hidden="true">' + (it.pass ? '✓' : '✕') + '</span>' +
        '<span class="lbl">' + esc(it.label) + '<span class="sr">' + (it.pass ? ' 통과' : ' 실패') + '</span></span><span class="det">' + esc(it.detail) + '</span></li>';
    });
    html += '</ul><p class="hint"><b>논문 기준</b> 규칙 5개를 모두 적은 지시문으로 만든 요약 120개는 전부 5/5였습니다' +
      (all ? '.' : '. 실패한 항목이 있다면 ① 지시문을 그대로 다시 넣어 재요청해 보세요.') + '</p>';
    show(out, (r.truncated ? TRUNC : '') + (r.hint ? '<p class="warn">' + esc(r.hint) + '</p>' : '') + html);
  }, $('f-out')));

  /* ③ 핵심 정보 */
  $('k-run').addEventListener('click', safe(function () {
    var r = C.keyFactRate($('k-src').value, $('k-sum').value, $('k-extra').value), out = $('k-out');
    if (!r.ok) return show(out, '<p class="err">' + esc(r.error) + '</p>');
    var groups = { '수치': [], '날짜': [], '기관명': [], '명칭': [], '직접 추가': [] };
    r.facts.forEach(function (f) { groups[f.type].push(f); });
    var bar = function (label, v, cls) { return '<div class="bar ' + cls + '"><span>' + label + '</span><i style="--v:' + Math.min(100, v) + '%"></i><b>' + v.toFixed(1) + '%</b></div>'; };
    var main = r.paperRate != null ? r.paperRate : r.rate;
    var html = '<div class="score ' + (main >= P.keyfactP0 ? 'good' : 'mid') + '"><b>' + main.toFixed(1) + '<small>%</small></b><span>' +
      (r.paperRate != null ? '논문 기준(수치·날짜·기관명) 포함률입니다.' : '논문 기준 항목(수치·날짜·기관명)은 없어, 명칭·핵심어로 확인했습니다.') + '</span></div>' +
      '<p class="sub">명칭·직접 추가 핵심어까지 합친 전체: ' + r.total + '개 중 ' + r.included + '개 (' + r.rate.toFixed(1) + '%)</p>';
    if (r.paperRate != null) html += '<div class="bars" aria-label="논문 평균과 비교">' + bar('이 요약', r.paperRate, 'me') + bar('논문 · 예시 없음', P.keyfactP0, 'ref') + bar('논문 · 예시 있음', P.keyfactP1, 'ref') + '</div>';
    Object.keys(groups).forEach(function (k) {
      if (!groups[k].length) return;
      html += '<h3>' + k + ' <small>' + groups[k].filter(function (f) { return f.included; }).length + '/' + groups[k].length + '</small>' +
        (groups[k][0].paper ? '' : '<span class="tag">논문 기준 밖 · 보조</span>') + '</h3><ul class="chips">';
      groups[k].forEach(function (f) { html += '<li class="' + (f.included ? 'in' : 'out') + '">' + esc(f.text) + '<span class="sr">' + (f.included ? ' 포함' : ' 빠짐') + '</span></li>'; });
      html += '</ul>';
    });
    html += '<p class="hint"><b>읽는 법</b> 논문에서 요약 하나에 담긴 핵심 정보는 평균 약 40%였고, 예시를 넣어도 차이는 +1.9%p(±5%p 이내)였습니다. ' +
      '회색으로 표시된 항목 중 보고에 꼭 필요한 내용이 있다면 요약에 직접 넣으세요. 수치가 아닌 핵심 내용(사업명, 대상, 조건 등)은 위 칸에 핵심어로 추가하면 함께 확인합니다.</p>';
    show(out, (r.truncated ? TRUNC : '') + html);
  }, $('k-out')));

  /* 예시·지우기 */
  document.querySelectorAll('[data-fill]').forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-fill');
      if (k === 'prompt') $('p-src').value = EX.pressRelease;
      if (k === 'format-good') $('f-src').value = EX.goodSummary;
      if (k === 'format-bad') $('f-src').value = EX.badSummary;
      if (k === 'facts') { $('k-src').value = EX.pressRelease; $('k-sum').value = EX.goodSummary; $('k-extra').value = '무료 이용권, 안전교육, 대여소 위치 안내'; }
    });
  });
  document.querySelectorAll('[data-clear]').forEach(function (b) {
    b.addEventListener('click', function () {
      var sec = $(b.getAttribute('data-clear'));
      sec.querySelectorAll('textarea, input[type=text]').forEach(function (t) { t.value = ''; });
      sec.querySelectorAll('.result').forEach(function (r) { r.hidden = true; });
    });
  });
})();

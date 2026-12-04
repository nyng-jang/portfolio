/* 보도자료 요약 검수기 — 채점 로직 (10번 논문의 형식 규칙 5개와 핵심 정보 포함률 정의를 그대로 옮김)
   브라우저(window.Checker)와 Node(require) 양쪽에서 동작. 외부 의존성·네트워크 호출 없음. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Checker = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_INPUT = 20000; // 지나치게 긴 입력은 잘라서 처리(멈춤 방지)
  var HEADERS = ['제목', '배경', '핵심 내용', '시사점'];

  /* 논문 <표 2> 공통 지시문(원문) */
  var BASE_PROMPT = [
    '아래 정부 보도자료를 보고서 형식으로 한국어 요약해 주세요.',
    '',
    '형식 규칙:',
    '1. 마크다운 헤더 "## 제목", "## 배경", "## 핵심 내용", "## 시사점"을 이 순서로 모두 사용합니다.',
    '2. "## 제목" 아래의 제목은 30자 이내로 씁니다.',
    '3. "## 핵심 내용"은 글머리 기호(-) 항목 3~5개로 씁니다.',
    '4. "## 시사점"은 한 문장으로 씁니다.',
    '5. 요약 한 건의 전체 길이는 헤더와 공백을 포함해 500자 이내입니다.'
  ].join('\n');

  /* 논문 결과 수치(본문 표 4·6·9) — 화면 안내 문구가 이 값을 그대로 사용 */
  var PAPER = {
    formatP0: 100.0, formatP1: 100.0,
    keyfactP0: 38.9, keyfactP1: 40.8, keyfactDiff: 1.9, ci90: [-0.3, 4.0], margin: 5,
    lengthP0: 351.8, lengthP1: 384.6, lengthDiff: 32.8,
    periodBulletsP0: '0/272', periodBulletsP1: '250/250'
  };

  function str(x) { return typeof x === 'string' ? x : (x == null ? '' : String(x)); }
  function clean(text) {
    var t = str(text).replace(/\r\n?/g, '\n');
    var truncated = t.length > MAX_INPUT;
    if (truncated) t = t.slice(0, MAX_INPUT);
    return { text: t, truncated: truncated };
  }
  function len(s) { return Array.from(s).length; } // 글자 수(이모지·한글 1자)

  /* 앱이 덧붙이는 출력 요청 1줄(논문 지시문 아님): 채팅 화면에서 복사할 때 ##·- 기호가 사라지는 문제 방지 */
  var OUTPUT_LINE = '(출력 요청) 답변은 그대로 복사할 수 있도록 마크다운 원문을 코드 블록(```) 안에 넣어 주세요.';

  function buildPrompt(opts) {
    opts = opts || {};
    var p = BASE_PROMPT + '\n\n' + OUTPUT_LINE;
    var ex = str(opts.example).trim();
    if (opts.withExample && ex) p += '\n\n아래는 형식 예시입니다.\n\n' + ex;
    p += '\n\n[보도자료]\n' + (str(opts.pressRelease).trim() || '(여기에 보도자료 본문을 붙여 넣으세요)');
    return p;
  }

  /* 요약을 헤더 기준으로 나눔: [{name, body}]. plain=true면 ## 없이 헤더 이름만 있는 줄로 나눔 */
  var PLAIN_HEAD = /^\s*(?:\*\*)?\s*(제목|배경|핵심\s*내용|시사점)\s*(?:\*\*)?\s*:?\s*$/;
  function sections(text, plain) {
    var out = [], cur = null;
    text.split('\n').forEach(function (line) {
      var m = plain ? line.match(PLAIN_HEAD) : line.match(/^\s*##\s*(.+?)\s*$/);
      if (m) { cur = { name: m[1].replace(/\s+/g, ' '), body: [] }; out.push(cur); }
      else if (cur) cur.body.push(line);
    });
    return out.map(function (s) { return { name: s.name, body: s.body.join('\n').trim() }; });
  }
  function find(secs, name) {
    for (var i = 0; i < secs.length; i++) if (secs[i].name === name) return secs[i];
    return null;
  }
  function sentences(s) {
    var t = s.replace(/\n+/g, ' ').trim();
    if (!t) return [];
    return t.split(/(?<=[.!?。])\s+/).filter(function (x) { return x.trim(); });
  }

  /* 형식 규칙 5개 채점(논문 II-4-가) */
  function checkFormat(input) {
    var c = clean(input);
    // 코드 블록 울타리(```)는 요약 내용이 아니므로 제외
    var text = c.text.split('\n').filter(function (l) { return !/^\s*```/.test(l); }).join('\n').trim();
    if (!text) return { ok: false, error: '요약 내용을 붙여 넣어 주세요.', items: [], passed: 0, total: 5, rate: 0, length: 0, truncated: c.truncated };
    var secs = sections(text, false), plain = false;
    if (!secs.length) { var alt = sections(text, true); if (alt.length) { secs = alt; plain = true; } }
    var names = secs.map(function (s) { return s.name; });
    var idx = HEADERS.map(function (h) { return names.indexOf(h); });
    var missing = HEADERS.filter(function (h, i) { return idx[i] < 0; });
    var ordered = !missing.length && idx.every(function (v, i) { return i === 0 || v > idx[i - 1]; });

    var title = find(secs, '제목'), body = find(secs, '핵심 내용'), imp = find(secs, '시사점');
    var titleText = title ? title.body.split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join(' ') : '';
    var bullets = body ? body.body.split('\n').filter(function (l) { return /^\s*-\s*\S/.test(l); }).length : 0;
    var sents = imp ? sentences(imp.body) : [];
    var total = len(text);

    var items = [
      { id: 'headers', label: '헤더 4개를 순서대로', pass: ordered && !plain,
        detail: plain ? '## 기호가 없습니다(헤더 이름만 있음)' : missing.length ? '빠진 헤더: ' + missing.map(function (h) { return '## ' + h; }).join(', ')
          : (ordered ? '## 제목 → 배경 → 핵심 내용 → 시사점' : '헤더 순서가 다릅니다: ' + names.join(' → ')) },
      { id: 'title', label: '제목 30자 이내', pass: !!titleText && len(titleText) <= 30,
        detail: titleText ? len(titleText) + '자' + (len(titleText) > 30 ? ' (' + (len(titleText) - 30) + '자 초과)' : '') : '제목이 비어 있습니다' },
      { id: 'bullets', label: '핵심 내용 글머리 3~5개', pass: bullets >= 3 && bullets <= 5,
        detail: body ? '글머리(-) ' + bullets + '개' : '## 핵심 내용이 없습니다' },
      { id: 'implication', label: '시사점 1문장', pass: sents.length === 1,
        detail: imp ? (sents.length ? sents.length + '문장' : '비어 있습니다') : '## 시사점이 없습니다' },
      { id: 'length', label: '전체 500자 이내', pass: total <= 500,
        detail: total + '자' + (total > 500 ? ' (' + (total - 500) + '자 초과)' : '') }
    ];
    var passed = items.filter(function (i) { return i.pass; }).length;
    var hint = plain || !secs.length ? 'AI 채팅 화면에서 복사하면 ## 같은 마크다운 기호가 사라질 수 있습니다. ① 지시문(마크다운 원문을 코드 블록으로 출력 요청)으로 다시 요청한 뒤, 코드 블록의 복사 버튼으로 복사해 붙여 넣으세요.' : '';
    return { ok: true, items: items, passed: passed, total: 5, rate: Math.round(passed / 5 * 1000) / 10, length: total, truncated: c.truncated, plain: plain, hint: hint };
  }

  /* 핵심 정보 추출(논문 II-4-나: 수치와 단위, 날짜, 기관명) */
  var DATE_RE = /(?:\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일|\d{4}\s*년\s*\d{1,2}\s*월|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{4}\.\s?\d{1,2}\.\s?\d{1,2}\.?|[’']\d{2}\.\s?\d{1,2}\.\s?\d{1,2}\.?)/g;
  var UNIT = '(?:%p|%|원|명|건|개소|개월|개|곳|가구|세대|톤|㎡|㎢|km|kg|대|회|차|배|주년|년|시간|분|호|척|종)';
  var MAG = '(?:조|억|만|천)+';
  // 수치+단위: 312만 건, 15억 원, 15억, 1,200대, 12.5%, 2조 5천억 원
  var NUM_RE = new RegExp('\\d[\\d,]*(?:\\.\\d+)?\\s*(?:' + MAG + '(?:\\s*\\d[\\d,]*\\s*' + MAG + ')*(?:\\s*' + UNIT + ')?|' + UNIT + ')', 'g');
  var ORG_RE = /[가-힣]{2,}(?:부|청|처|위원회|공단|공사|재단|진흥원|연구원|센터|시청|구청|군청|도청)(?=$|[\s,.·()「」『』"'은는이가을를의에와과도로])/g;
  var ORG_STOP = { '일부': 1, '전부': 1, '내부': 1, '외부': 1, '세부': 1, '대부': 1, '간부': 1, '정부부': 1 };

  function uniq(arr) {
    var seen = {}, out = [];
    arr.forEach(function (x) { var k = norm(x); if (k && !seen[k]) { seen[k] = 1; out.push(x.trim()); } });
    return out;
  }
  function norm(s) { return str(s).replace(/[\s,]/g, ''); } // 공백·쉼표 무시(논문 기준)

  function extractKeyFacts(input) {
    var t = clean(input).text;
    var dates = t.match(DATE_RE) || [];
    var rest = t.replace(DATE_RE, ' ');
    var nums = rest.match(NUM_RE) || [];
    var orgs = (t.match(ORG_RE) || []).filter(function (o) { return !ORG_STOP[o]; });
    return { dates: uniq(dates), numbers: uniq(nums), orgs: uniq(orgs) };
  }

  /* 논문 정의 밖의 보조 항목: 따옴표 속 짧은 명칭(사업명·제품명 등) */
  var NAME_RE = /[‘'“"「『]([^‘’'“”"「」『』\n]{2,20})[’'”"」』]/g;
  function quotedNames(t) {
    var out = [], m;
    NAME_RE.lastIndex = 0;
    while ((m = NAME_RE.exec(t))) out.push(m[1]);
    return uniq(out);
  }
  function keywords(extra) {
    return uniq(str(extra).split(/[,\n，、]/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length >= 1 && x.length <= 40; })).slice(0, 30);
  }

  /* 핵심 정보 포함률: 원문 항목 중 요약에 그대로 들어간 비율.
     paperRate = 논문 기준(수치·날짜·기관명), rate = 명칭·직접 추가 핵심어까지 포함한 전체 */
  function keyFactRate(original, summary, extra) {
    var o = clean(original), s = clean(summary);
    if (!o.text.trim()) return { ok: false, error: '원문 보도자료를 붙여 넣어 주세요.' };
    if (!s.text.trim()) return { ok: false, error: '요약을 붙여 넣어 주세요.' };
    var f = extractKeyFacts(o.text), sn = norm(s.text), facts = [], seen = {};
    function add(type, x, paper) {
      var k = norm(x); if (!k || seen[k]) return; seen[k] = 1;
      facts.push({ type: type, text: x, paper: paper, included: sn.indexOf(k) >= 0 });
    }
    [['numbers', '수치'], ['dates', '날짜'], ['orgs', '기관명']].forEach(function (pair) {
      f[pair[0]].forEach(function (x) { add(pair[1], x, true); });
    });
    quotedNames(o.text).forEach(function (x) { add('명칭', x, false); });
    keywords(extra).forEach(function (x) { add('직접 추가', x, false); });
    if (!facts.length) return { ok: false, error: '원문에서 수치·날짜·기관명·명칭을 찾지 못했습니다. 아래 칸에 꼭 들어가야 할 핵심어를 직접 추가해 보세요.' };
    var pct = function (arr) { return arr.length ? Math.round(arr.filter(function (x) { return x.included; }).length / arr.length * 1000) / 10 : null; };
    var paper = facts.filter(function (x) { return x.paper; });
    var hit = facts.filter(function (x) { return x.included; }).length;
    return { ok: true, facts: facts, included: hit, total: facts.length, rate: pct(facts), paperRate: pct(paper), paperTotal: paper.length,
      truncated: o.truncated || s.truncated };
  }

  return { BASE_PROMPT: BASE_PROMPT, OUTPUT_LINE: OUTPUT_LINE, PAPER: PAPER, MAX_INPUT: MAX_INPUT, buildPrompt: buildPrompt, checkFormat: checkFormat,
    extractKeyFacts: extractKeyFacts, keyFactRate: keyFactRate, _norm: norm };
});

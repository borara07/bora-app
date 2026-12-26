// 블로그 카드 만들기 (Claude 가 씁니다): node 블로그/카드-만들기.js "고1 · 경동고 26-1 중간"
// school-exams.js · school-schedule.js 에서 숫자를 계산해 카드 HTML 을 씁니다.
const fs = require('fs'), vm = require('vm'), path = require('path');
const REPO = '/home/user/bora-app';
const ctx = { window: {} }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['school-exams.js', 'school-schedule.js', 'school-range.js']) vm.runInContext(fs.readFileSync(path.join(REPO, f), 'utf8'), ctx);
const EXAMS = vm.runInContext('SCHOOL_EXAMS', ctx);
const label = process.argv[2] || '고1 · 경동고 26-1 중간';
const exam = EXAMS.find(e => `${e.grade} · ${e.school} ${e.term}` === label);
if (!exam) { console.error('시험을 찾지 못했습니다:', label); process.exit(1); }
const sched = vm.runInContext(`findSchoolSchedule(${JSON.stringify(exam.school)}, ${JSON.stringify(exam.grade)}, ${JSON.stringify(exam.term)})`, ctx) || {};
const levels = vm.runInContext('schoolLevels', ctx)(exam);

// 로고는 그림 파일을 글 안에 넣어, 카드 파일 하나만 열어도 보이게 합니다
const logo = f => 'data:image/png;base64,' + fs.readFileSync(path.join(REPO, 'logo', f)).toString('base64');

// 글씨체: 카드에 나오는 글자만 남겨(pyftsubset) 파일 안에 넣습니다. 못 하면 휴대폰 기본 글씨체로 보입니다.
// 옛한글 낱자(ᄂᆞ·ᅀᆞᆸ 등)는 두 글씨체에 없어서, unicode-range 로 빼고 휴대폰 기본 글씨체가 그리게 둡니다.
const { execFileSync } = require('child_process'), os = require('os');
function fontFace(family, file, weight, text) {
  try {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'font-'));
    const tf = path.join(tmp, 't.txt'), out = path.join(tmp, 'f.woff2');
    fs.writeFileSync(tf, text + ' 0123456789·―—–…%()[]<>「」\'"');
    execFileSync('pyftsubset', [path.join(__dirname, '글씨체', file), '--text-file=' + tf, '--flavor=woff2', '--output-file=' + out], { stdio: 'ignore' });
    const b64 = fs.readFileSync(out).toString('base64'); fs.rmSync(tmp, { recursive: true, force: true });
    return `@font-face { font-family: "${family}"; src: url(data:font/woff2;base64,${b64}) format("woff2"); font-weight: ${weight}; unicode-range: U+0000-10FF, U+1200-A95F, U+A980-D7AF, U+E000-FFFF; }`;
  } catch (e) { return ''; }
}
const r1 = n => Math.round(n * 10) / 10;
const qs = exam.questions;
const isEssay = q => /^서답형/.test(String(q.form || '')) || /^서답형/.test(String(q.no));
const sum = a => r1(a.reduce((s, q) => s + q.point, 0));
const obj = qs.filter(q => !isEssay(q)), essay = qs.filter(isEssay);
const by = key => { const m = new Map(); qs.forEach(q => { const k = key(q); const v = m.get(k) || { n: 0, p: 0 }; v.n++; v.p += q.point; m.set(k, v); }); return [...m].map(([k, v]) => ({ k, n: v.n, p: r1(v.p) })); };
const areas = by(q => q.area).sort((a, b) => b.p - a.p);
const sources = by(q => q.source || '교과서');
const full = exam.full || sum(qs);
const lv = { 하: 0, 중: 0, 상: 0 }; qs.forEach(q => lv[levels[q.no]]++);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const half = exam.term.replace(/^(\d+)-(\d) /, '$2학기 ');   // "26-1 중간" → "1학기 중간"
const year = '20' + exam.term.slice(0, 2);
const book = (sched.book || '').trim();
const subject = sched.subject || '국어';
const textbookPct = Math.round((sources.find(s => s.k === '교과서') || { n: 0 }).n / qs.length * 100);
const missing = t => `<span class="todo">${t} — 알려 주시면 채웁니다</span>`;
const B = exam.blog || { points: [], tips: [] };

const compo = `선택형 ${obj.length}문항 ${sum(obj)}점` + (essay.length ? `, 서답형 ${essay.length}문항 ${sum(essay)}점` : ', 서답형 없음');
const areaLine = areas.map(a => `${a.k} ${a.n}문항(${a.p}점)`).join(' · ');
const srcLine = sources.map(s => `${s.k} ${s.n}`).join(' · ');

const facts = [
  ['교과서', esc(book || '—')],
  ['평가 비율', exam.grading ? esc(exam.grading) : missing('평가 비율')],
  [`${half}`, esc(compo)],
];
const factHtml = facts.map(([k, v]) => `<div class="fact"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
const rangeHtml = vm.runInContext('schoolRangeLines', ctx)(exam).map(l => `<li>${esc(l)}</li>`).join('');
// 교과서 쪽수를 차례와 맞춰 본 단원·작품 (school-range.js)
const pointHtml = B.points.map(([t, d], i) => `<li><span class="n">${i + 1}</span><div><h4>${esc(t)}</h4><p>${esc(d)}</p></div></li>`).join('');
const tipHtml = B.tips.map(([t, d], i) => `<li><div class="tip-k"><span class="n">${i + 1}</span>${esc(t)}</div><p class="tip-v">${esc(d)}</p></li>`).join('');
const keys = (B.key || []).map(([no, t, d]) => ({ q: qs.find(q => String(q.no) === String(no)), no, t, d })).filter(k => k.q);
const noTxt = no => String(no).replace(/^서답형\s*/, '서');
const tagOf = no => String(no) === String(exam.best) ? '대표 유형' : String(no) === String(exam.hardest) ? '고난도' : '';
const keyHtml = keys.map(k => `<li><span class="kno">${esc(noTxt(k.no))}<small>번</small></span><div><div class="kh"><h4>${tagOf(k.no) ? `<em class="ktag">${tagOf(k.no)}</em>` : ''}${esc(k.t)}</h4><span class="kp">${k.q.point}점</span></div><p>${esc(k.d).replace(/'-[^' ]+-'/g, m => `<span class="nw">${m}</span>`)}</p></div></li>`).join('');
const cutLine = (exam.cut || exam.average)
  ? `<p class="cut">${exam.cut ? '1등급 컷 <b>' + esc(exam.cut) + '</b>' : ''}${exam.cut && exam.average ? ' · ' : ''}${exam.average ? '평균 <b>' + esc(exam.average) + '</b>' : ''}</p>`
  : `<p class="cut">${missing('1등급 컷 · 평균')}</p>`;
const pal = ['#582b8d', '#8b68b5', '#bba2cc', '#ddd0ea', '#cfcbd6', '#a9a3b3'];
let acc = 0;
const stops = areas.map((a, i) => { const st = acc; acc += a.p / full * 100; return `${pal[i]} ${st.toFixed(2)}% ${acc.toFixed(2)}%`; }).join(',');
const donut = `<div class="donut" style="background:conic-gradient(${stops})"><div><b>${areas.length}</b><span>개 영역</span></div></div>`;
const legend = areas.map((a, i) => `<li><i style="background:${pal[i]}"></i><span>${esc(a.k)}</span><b>${a.n}문항</b><em>${a.p}점 · ${Math.round(a.p / full * 100)}%</em></li>`).join('');
const objPts = [...new Set(obj.map(q => q.point))].sort((a, b) => a - b);
const lvPts = k => { const ps = [...new Set(obj.filter(q => levels[q.no] === k).map(q => q.point))].sort((a, b) => a - b); return ps.length ? (ps.length > 1 ? ps[0] + '~' + ps[ps.length - 1] : ps[0]) + '점' : ''; };
const lvMax = Math.max(1, lv.상, lv.중, lv.하);
const lvBars = `<div class="vbars">${['상', '중', '하'].map(k => `<div class="vb"><b>${lv[k]}</b><div class="vt"><i style="height:${lv[k] / lvMax * 100}%"></i></div><span>${k}</span><small>${lvPts(k)}</small></div>`).join('')}</div>`;
const kpis = `<div class="kpis"><div><b>${qs.length}</b><span>전체 문항</span></div><div><b>${obj.length}</b><span>선택형</span></div><div><b>${essay.length}</b><span>서답형</span></div><div><b>${textbookPct}<small>%</small></b><span>교과서 출제</span></div><div><b>${objPts.length ? objPts[0] + (objPts.length > 1 ? '~' + objPts[objPts.length - 1] : '') : '—'}</b><span>배점 범위</span></div></div>`;
const charts = `${kpis}<div class="charts"><section><h3>영역별 출제 비중</h3><div class="dwrap">${donut}<ul class="legend">${legend}</ul></div></section><section><h3>배점으로 본 난도</h3>${lvBars}</section></div>`;
const bars = areas.map(a => `<div class="bar"><span class="bk">${esc(a.k)}</span><span class="bt"><i style="width:${(a.p / full * 100).toFixed(1)}%"></i></span><span class="bv">${a.n}문항 · ${a.p}점</span></div>`).join('');

// 블로그 본문에 붙여 넣을 글
const plain = [
  `[${exam.school} ${exam.grade.replace('고', '')}학년 ${year} ${half}고사 국어 분석]`, '',
  `· 과목: ${subject}`, `· 교과서: ${book || '—'}`, `· 평가 비율: ${exam.grading || '(시험지와 함께 받으면 채움)'}`,
  `· 문항 구성: ${compo} (만점 ${full}점)`, `· 영역: ${areaLine}`, `· 출처: ${srcLine}`, '',
  `■ ${exam.school} 국어 시험은`, ...B.points.map(([t, d], i) => `${i + 1}. ${t}\n   ${d}`), '',
  ...(keys.length ? ['■ 눈여겨볼 문항', ...keys.map(k => `${noTxt(k.no)}번 ${tagOf(k.no) ? '[' + tagOf(k.no) + '] ' : ''}${k.t} (${k.q.point}점)\n   ${k.d}`), ''] : []),
  `■ ${exam.school} 국어 내신 대비 전략`, ...B.tips.map(([t, d], i) => `${i + 1}. ${t}\n   ${d}`), '',
  '보라국어 정기고사 분석'
].join('\n');

const allText = JSON.stringify(exam) + plain + label + subject + book + year + half + compo + areaLine + srcLine + JSON.stringify(sched)
  + '정기고사 분석 국어 시험은 내신 대비 전략 시험 범위 출처 교과서 배점으로 본 난도 하 중 상 학년 평가 비율 등급 컷 평균 알려 주시면 채웁니다 블로그 본문에 붙여 넣을 글 복사 문항 점 카드 시안입니다 두 장을 각각 그림으로 저장해 올리고 맨 아래는 넣습니다 점선 칸은 선택했어요 길게 눌러 복사했어요 보라국어';
const fontFaces = [
  fontFace('Paperlogy', 'Paperlogy-6SemiBold.ttf', 600, allText),
  fontFace('Paperlogy', 'Paperlogy-7Bold.ttf', 700, allText),
  fontFace('Pretendard', 'Pretendard-Regular.otf', 400, allText),
  fontFace('Pretendard', 'Pretendard-SemiBold.otf', 600, allText),
].join('\n');
const html = `<title>${esc(exam.school)} 정기고사 분석</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* 블로그에 올릴 카드 두 장 — 흰 바탕에 로고 진보라 한 가지만 씁니다.
   진보라는 제목·번호·막대·가는 선에만, 연보라는 아주 옅은 바탕에만 씁니다.
   큰 글씨는 페이퍼로지, 본문은 프리텐다드 (블로그/글씨체). 카드는 그림으로 저장하므로 밝은 모습 하나로 고정합니다. */
${fontFaces}
:root {
  --page: #f6f4f8;     /* 페이지 바탕 (카드 바깥) */
  --paper: #ffffff;    /* 카드 바탕 */
  --deep: #582b8d;     /* 로고 진보라 — 강조는 이 색 하나 */
  --soft: #a182b9;     /* 로고 안의 옅은 보라 — 보조 글씨 */
  --pale: #f4eff8;     /* 아주 옅은 보라 — 이름표 바탕·막대 바닥 */
  --line: #e6deef;     /* 가는 선 */
  --ink: #26222c;      /* 글씨 (진한 회색) */
  --ink-2: #4d4855;
  --muted: #8a8492;
  --title: "Paperlogy", "Pretendard", "Apple SD Gothic Neo", "Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic", sans-serif;
  --body: "Pretendard", "Apple SD Gothic Neo", "Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic", sans-serif;
  color-scheme: light;
}
* { box-sizing: border-box; min-width: 0; }
body { word-break: keep-all; margin: 0; background: var(--page); color: var(--ink); font-family: var(--body); font-size: 16px; line-height: 1.65;
  padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); padding-block: 24px 48px; }
.wrap { max-width: 760px; margin: 0 auto; display: grid; gap: 22px; }
.guide { font-size: 14px; color: var(--muted); margin: 0; }
.guide b { color: var(--ink-2); }
.card { background: var(--paper); border: 1px solid var(--line); border-radius: 20px; padding: clamp(20px, 4.5vw, 40px); display: grid; gap: 22px; }
.card-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 14px; border-bottom: 2px solid var(--deep); }
.card-top img { height: 22px; width: auto; }
.card-top span { font-size: 13px; color: var(--soft); font-weight: 600; }
h1, h2, h4 { font-family: var(--title); margin: 0; text-wrap: balance; }
h1 { font-size: clamp(26px, 5.4vw, 36px); font-weight: 700; line-height: 1.25; color: var(--ink); }
h1 b { color: var(--deep); font-weight: 700; }
h1 small { display: block; font-family: var(--body); font-size: 15px; font-weight: 400; color: var(--muted); margin-top: 6px; }
.facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.fact { padding: 12px 14px 12px 0; }
.fact + .fact { padding-left: 14px; border-left: 1px solid var(--line); }
.fact dt { font-size: 12.5px; font-weight: 600; color: var(--deep); margin-bottom: 2px; }
.fact dd { margin: 0; font-size: 15px; overflow-wrap: anywhere; }
.range-k { font-size: 12.5px; font-weight: 600; color: var(--deep); margin: 0 0 6px; }
.range { list-style: none; font-size: 14.5px; color: var(--ink-2); margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.range li { background: var(--pale); border-radius: 8px; padding: 3px 10px; }
.sec { display: grid; gap: 18px; }
.sec h2 { font-size: clamp(21px, 4.4vw, 25px); font-weight: 600; color: var(--deep); }
.points { list-style: none; margin: 0; padding: 0; display: grid; gap: 18px; }
.points li { display: grid; grid-template-columns: 30px 1fr; gap: 12px; }
.n { width: 28px; height: 28px; border-radius: 50%; border: 1.5px solid var(--deep); color: var(--deep); font-size: 14px; font-weight: 600; display: inline-grid; place-items: center; flex: none; font-family: var(--body); }
.points h4 { font-size: 18px; font-weight: 600; color: var(--ink); line-height: 1.4; margin-top: 2px; }
.points p { white-space: pre-line; margin: 4px 0 0; font-size: 15px; color: var(--ink-2); }
.bars { display: grid; gap: 10px; padding: 16px 18px; background: var(--pale); border-radius: 14px; }
.bar { display: grid; grid-template-columns: 44px 1fr auto; gap: 12px; align-items: center; font-size: 14px; }
.bk { font-weight: 600; color: var(--ink); }
.bt { height: 8px; background: var(--paper); border-radius: 4px; overflow: hidden; }
.bt i { display: block; height: 100%; background: var(--deep); border-radius: 4px; }
.bv { color: var(--ink-2); font-variant-numeric: tabular-nums; }
.kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.kpis div { padding: 12px 4px; text-align: center; }
.kpis div + div { border-left: 1px solid var(--line); }
.kpis b { display: block; font-family: var(--title); font-weight: 700; font-size: clamp(22px, 4.6vw, 30px); line-height: 1.15; color: var(--deep); font-variant-numeric: tabular-nums; }
.kpis small { font-size: .6em; }
.kpis span { font-size: 12.5px; color: var(--muted); }
.charts { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 24px; }
.charts h3 { font-size: 16px; font-weight: 600; color: var(--ink); margin: 0 0 12px; }
.dwrap { display: flex; align-items: center; gap: 18px; }
.donut { width: 120px; aspect-ratio: 1; border-radius: 50%; display: grid; place-items: center; flex: none; }
.donut div { width: 62%; aspect-ratio: 1; border-radius: 50%; background: var(--paper); display: grid; place-items: center; align-content: center; }
.donut b { font-family: var(--title); font-weight: 700; font-size: 26px; line-height: 1; color: var(--deep); }
.donut span { font-size: 11.5px; color: var(--muted); }
.legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; font-size: 14.5px; }
.legend li { display: grid; grid-template-columns: 11px auto 1fr; gap: 2px 8px; align-items: center; }
.legend i { width: 11px; height: 11px; border-radius: 3px; display: inline-block; }
.legend b { font-weight: 600; text-align: right; }
.legend em { grid-column: 2 / 4; font-style: normal; color: var(--muted); font-size: 12.5px; }
.vbars { display: flex; gap: 22px; justify-content: center; align-items: flex-end; height: 140px; }
.vb { display: grid; justify-items: center; gap: 5px; width: 56px; }
.vb b { font-family: var(--title); font-weight: 700; font-size: 19px; color: var(--ink); line-height: 1; }
.vt { height: 82px; width: 28px; background: var(--pale); border-radius: 7px; display: flex; align-items: flex-end; overflow: hidden; }
.vt i { display: block; width: 100%; background: var(--deep); border-radius: 7px 7px 0 0; }
.vb span { font-weight: 600; color: var(--deep); font-size: 14px; line-height: 1; }
.vb small { font-size: 11.5px; color: var(--muted); white-space: nowrap; line-height: 1; }
@media (max-width: 600px) { .charts { grid-template-columns: 1fr; } .kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } .kpis div:nth-child(4) { border-left: 0; } .kpis div:nth-child(n+4) { border-top: 1px solid var(--line); } }
.meta { font-size: 13.5px; color: var(--muted); margin: 0; }
.cut { margin: 0; font-size: 15px; }
.tips { list-style: none; margin: 0; padding: 0; display: grid; }
.tips li { display: grid; grid-template-columns: minmax(150px, 33%) 1fr; gap: 18px; padding: 16px 0; border-top: 1px solid var(--line); }
.tips li:last-child { border-bottom: 1px solid var(--line); }
.tip-k { font-family: var(--title); font-size: 18px; font-weight: 600; color: var(--deep); display: flex; gap: 10px; align-items: flex-start; line-height: 1.4; }
.tip-v { white-space: pre-line; margin: 0; font-size: 15px; color: var(--ink-2); }
.keys { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.keys li { display: grid; grid-template-columns: 64px 1fr; gap: 16px; align-items: center; padding: 16px 18px; border: 1px solid var(--line); border-radius: 16px; }
.kno { width: 64px; height: 64px; border-radius: 50%; background: var(--pale); color: var(--deep); font-family: var(--title); font-size: 26px; font-weight: 700; display: grid; place-items: center; line-height: 1; grid-auto-flow: column; align-content: center; justify-content: center; gap: 1px; }
.kno small { font-size: 12px; font-weight: 600; align-self: end; margin-bottom: 4px; }
.kh { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.kh h4 { font-family: var(--title); font-size: 18px; font-weight: 600; color: var(--deep); line-height: 1.4; margin: 0; }
.ktag { font-style: normal; display: inline-block; vertical-align: 2px; background: var(--deep); color: #fff; border-radius: 6px; padding: 1px 7px; margin-right: 7px; font-family: var(--body); font-size: 12px; font-weight: 600; }
.kp { flex: none; font-size: 14px; font-weight: 600; color: var(--soft); font-variant-numeric: tabular-nums; }
.nw { white-space: nowrap; }
.keys p { margin: 4px 0 0; font-size: 15px; color: var(--ink-2); word-break: keep-all; overflow-wrap: anywhere; }
@media (max-width: 420px) { .keys li { grid-template-columns: 52px 1fr; gap: 12px; padding: 14px; } .kno { width: 52px; height: 52px; font-size: 21px; } }
.foot { display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; color: var(--muted); }
.foot img { height: 20px; width: auto; }
.todo { display: inline-block; font-size: 13px; color: var(--muted); border: 1px dashed var(--soft); border-radius: 6px; padding: 0 6px; }
.copy-box { background: var(--paper); border-radius: 16px; padding: 18px; display: grid; gap: 10px; border: 1px solid var(--line); }
.copy-box h3 { margin: 0; font-size: 16px; }
.copy-box pre { margin: 0; white-space: pre-wrap; font-family: var(--body); font-size: 14px; color: var(--ink-2); background: var(--page); border-radius: 10px; padding: 12px; max-height: 260px; overflow: auto; }
.copy-btn { justify-self: start; min-height: 44px; padding: 0 18px; border-radius: 12px; border: 0; background: var(--deep); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.copy-btn:focus-visible { outline: 3px solid var(--soft); outline-offset: 2px; }
@media (max-width: 560px) { .tips li { grid-template-columns: 1fr; gap: 6px; } .facts { grid-template-columns: 1fr; } .fact + .fact { padding-left: 0; border-left: 0; border-top: 1px solid var(--line); } }
</style>

<div class="wrap">
  <p class="guide"><b>${esc(label)}</b> 블로그 카드 시안입니다. 카드 ${keys.length ? '세' : '두'} 장을 각각 그림으로 저장해 블로그에 올리고, 맨 아래 글은 본문에 붙여 넣습니다. 점선 칸(평가 비율·1등급 컷·평균)은 학교 평가 계획이나 성적표를 보고 알려 주시면 채웁니다.</p>

  <section class="card" aria-label="${esc(exam.school)} 국어 시험은">
    <div class="card-top"><img src="${logo('logo-h.png')}" alt="보라국어"><span>정기고사 분석</span></div>
    <h1><b>${esc(exam.school)}</b> ${esc(exam.grade.replace('고', ''))}학년 ${esc(subject)}<small>${year} ${half}고사</small></h1>
    <dl class="facts">${factHtml}</dl>
    <div><p class="range-k">시험 범위</p><ul class="range">${rangeHtml}</ul></div>
    <div class="sec">
      <h2>${esc(exam.school)} 국어 시험은</h2>
      <ol class="points">${pointHtml}</ol>
      ${charts}
      <p class="meta">출처: ${esc(srcLine)} · 난도는 배점으로 나눴습니다 (가장 높은 배점 = 상, 가장 낮은 배점 = 하)</p>
      ${cutLine}
    </div>
    <div class="foot"><span>${esc(exam.school)} ${esc(exam.grade)} · ${year} ${half}고사</span><img src="${logo('mark.png')}" alt=""></div>
  </section>

  ${keys.length ? `<section class="card" aria-label="눈여겨볼 문항">
    <div class="card-top"><img src="${logo('logo-h.png')}" alt="보라국어"><span>정기고사 분석</span></div>
    <div class="sec">
      <h2>눈여겨볼 문항</h2>
      <ol class="keys">${keyHtml}</ol>
    </div>
    <div class="foot"><span>${esc(exam.school)} ${esc(exam.grade)} · ${year} ${half}고사</span><img src="${logo('mark.png')}" alt=""></div>
  </section>

  ` : ''}<section class="card" aria-label="${esc(exam.school)} 국어 내신 대비 전략">
    <div class="card-top"><img src="${logo('logo-h.png')}" alt="보라국어"><span>정기고사 분석</span></div>
    <div class="sec">
      <h2>${esc(exam.school)} 국어 내신 대비 전략</h2>
      <ol class="tips">${tipHtml}</ol>
    </div>
    <div class="foot"><span>${esc(exam.school)} ${esc(exam.grade)} · ${year} ${half}고사</span><img src="${logo('mark.png')}" alt=""></div>
  </section>

  <section class="copy-box">
    <h3>블로그 본문에 붙여 넣을 글</h3>
    <pre id="plain">${esc(plain)}</pre>
    <button class="copy-btn" id="copy" type="button">글 복사</button>
  </section>
</div>
<script>
document.getElementById('copy').addEventListener('click', function () {
  var btn = this, text = document.getElementById('plain').textContent;
  function sel() { var r = document.createRange(); r.selectNodeContents(document.getElementById('plain')); var s = getSelection(); s.removeAllRanges(); s.addRange(r); btn.textContent = '선택했어요 · 길게 눌러 복사'; }
  try { navigator.clipboard.writeText(text).then(function () { btn.textContent = '복사했어요'; setTimeout(function () { btn.textContent = '글 복사'; }, 1500); }, sel); } catch (e) { sel(); }
});
</script>
`;
const out = path.join(process.env.OUT || __dirname, `${exam.school}-${exam.term.replace(' ', '')}.html`);
// 옛한글 낱자는 기본 글씨체 가운데 옛한글을 그릴 줄 아는 것으로 따로 그립니다 (안 그러면 글자가 깨짐)
const html2 = html.replace(/[\u1100-\u11FF\uA960-\uA97F\uD7B0-\uD7FF]+/g, m => `<span class="old">${m}</span>`)
  .replace('</style>', '.old { font-family: "Apple SD Gothic Neo", "Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic", sans-serif; }\n</style>');
fs.writeFileSync(out, html2);
console.log(out);

// data/facts + data/readings + data/profile.json → site/unse.html (아티팩트로 게시하는 페이지)
// 사용: node scripts/build.mjs   (최근 7일치를 한 페이지에 담는다)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const paras = (s) => String(s ?? '').split(/\n\n+/).map((p) => `<p>${esc(p)}</p>`).join('');
const EL_CLASS = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
const EL_KO = { 木: '나무', 火: '불', 土: '흙', 金: '쇠', 水: '물' };
const STEM_EL = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const BRANCH_EL = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const glyph = (ch) => `<span class="g ${EL_CLASS[STEM_EL[ch] ?? BRANCH_EL[ch]]}">${ch}</span>`;
const SCORE_LABELS = [['total', '총운'], ['love', '부부 사이'], ['money', '돈'], ['work', '회사 일'], ['health', '건강']];
const TONE = { good: '좋음', care: '주의', neutral: '보통' };
const ARTIFACT_URL = 'https://claude.ai/artifact/FGU9uNogwy9KcggftQx4uu';

// "오전 11–오후 1시" · "오후 1–3시" · "밤 9–11시" · "09–11시" → [시작, 끝] (24시간)
const PM = new Set(['오후', '저녁', '밤']);
function parseRange(str) {
  const m = String(str).match(/(?:(오전|오후|저녁|밤|새벽)\s*)?(\d{1,2})\s*[–~-]\s*(?:(오전|오후|저녁|밤|새벽)\s*)?(\d{1,2})\s*시/);
  if (!m) return null;
  const conv = (p, h) => (PM.has(p) && h < 12 ? h + 12 : h);
  const s0 = conv(m[1] ?? m[3], +m[2]);
  let e = conv(m[3] ?? m[1], +m[4]);
  if (e <= s0) e += 12;
  return [s0, e];
}
const AX = [7, 23];
const pct = (h) => +(((Math.min(Math.max(h, AX[0]), AX[1]) - AX[0]) / (AX[1] - AX[0])) * 100).toFixed(3);
const axisTicks = () => {
  const t = [];
  for (let h = AX[0]; h <= AX[1]; h += 2) t.push(`<span style="left:${pct(h)}%">${h === 13 ? '오후 1' : h > 12 ? h - 12 : h}</span>`);
  return `<div class="ax-row ax-scale" aria-hidden="true"><span class="ax-label"></span><div class="ax-ticks">${t.join('')}</div></div>`;
};
function axisRow(label, timeline) {
  const segs = timeline.map((x) => {
    const r = parseRange(x.time);
    if (!r) return '';
    return `<span class="ax-seg tone-${esc(x.tone)}" style="left:${pct(r[0])}%;width:${pct(r[1]) - pct(r[0])}%" title="${esc(`${x.time} · ${TONE[x.tone] ?? ''} · ${x.note}`)}"><b>${TONE[x.tone] ?? ''}</b></span>`;
  }).join('');
  return `<div class="ax-row"><span class="ax-label">${esc(label)}</span><div class="ax-track">${segs}<i class="ax-now" hidden></i></div></div>`;
}
const axisLegend = '<p class="ax-legend"><span class="tone-good"><i></i>좋음</span><span class="tone-neutral"><i></i>보통</span><span class="tone-care"><i></i>주의</span><span class="ax-now-key"><i></i>지금</span><span class="muted">숫자는 시(오전 7시 → 밤 11시)</span></p>';
const axis = (rows) => `<div class="axis" role="img" aria-label="시간대별 운세 흐름">${rows.join('')}${axisTicks()}</div>`;

const profile = read('data/profile.json');
const people = read('data/people.json');
const dates = fs.readdirSync(path.join(ROOT, 'data/readings')).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .map((f) => f.slice(0, 10)).filter((d) => fs.existsSync(path.join(ROOT, 'data/facts', `${d}.json`))).sort().slice(-7).reverse();
if (!dates.length) throw new Error('data/readings 에 운세가 없습니다.');

const todoLists = (r) => (r.dos || r.donts) ? `<div class="grid2 todo">
  <section class="block do"><h3>오늘 하면 좋은 일</h3><ul class="check">${(r.dos ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
  <section class="block dont"><h3>오늘은 참는 일</h3><ul class="check">${(r.donts ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
</div>` : '';

function scoreRow(label, v, note) {
  if (note) return `<div class="score-wrap">${scoreRow(label, v)}<p class="score-note">${esc(note)}</p></div>`;
  return `<div class="score"><span class="score-k">${label}</span><span class="bar" role="img" aria-label="${label} ${v}점"><i style="width:${v}%"></i></span><span class="score-v">${v}</span></div>`;
}

function pillarTable(natal) {
  const cols = [['hour', '시주'], ['day', '일주'], ['month', '월주'], ['year', '년주']];
  const cell = (pos, fn, empty = '·') => (natal.chart[pos] ? fn(natal.chart[pos]) : empty);
  const row = (head, fn, cls = '', empty) => `<tr class="${cls}"><th scope="row">${head}</th>${cols.map(([p]) => `<td>${cell(p, fn, empty)}</td>`).join('')}</tr>`;
  return `<div class="scroll"><table class="pillars">
<thead><tr><th></th>${cols.map(([, l]) => `<th scope="col">${l}</th>`).join('')}</tr></thead>
<tbody>
${row('십성', (c) => esc(c.stemGod), 'small')}
${row('천간', (c) => glyph(c.stem), 'big', '<span class="g unknown">?</span>')}
${row('지지', (c) => glyph(c.branch), 'big', '<span class="g unknown">?</span>')}
${row('십성', (c) => esc(c.branchGod), 'small')}
${row('지장간', (c) => esc([...c.hidden].join(' ')), 'small')}
${row('12운성', (c) => esc(c.stage), 'small')}
</tbody></table></div>`;
}

function elementBars(el) {
  const max = Math.max(...Object.values(el), 1);
  return `<div class="elements">${Object.entries(el).map(([k, v]) =>
    `<div class="el"><span class="el-k ${EL_CLASS[k]}">${EL_KO[k]}</span><span class="bar el-bar ${EL_CLASS[k]}" role="img" aria-label="${EL_KO[k]} ${v}개"><i style="width:${(v / max) * 100}%"></i></span><span class="score-v">${v}</span></div>`).join('')}</div>`;
}

function relationList(rel, stars, voidDay) {
  const items = rel.map((r) => `<li><span class="tag t-${r.type}">${esc(r.type)}</span><span>${esc(r.from)} × ${esc(r.with)} <em>${esc(r.note)}</em></span></li>`);
  for (const s of stars) items.push(`<li><span class="tag t-신살">신살</span><span>오늘 일지에 ${esc(s)}</span></li>`);
  if (voidDay) items.push('<li><span class="tag t-공망">공망</span><span>오늘 일지가 공망에 든다</span></li>');
  return items.length ? `<ul class="rel">${items.join('')}</ul>` : '<p class="muted">오늘 원국과 걸리는 합·충이 없다.</p>';
}

function hoursTable(hours) {
  return `<div class="scroll"><table class="hours"><thead><tr><th>시간</th><th>시주</th><th>천간</th><th>지지</th><th>12운성</th><th>표시</th></tr></thead><tbody>${hours.map((h) => {
    const marks = [...h.stars, ...(h.void ? ['공망'] : []), ...h.relations];
    return `<tr><td>${esc(h.time)}</td><td>${glyph(h.pillar[0])}${glyph(h.pillar[1])}</td><td>${esc(h.stemGod)}</td><td>${esc(h.branchGod)}</td><td>${esc(h.stage)}</td><td class="marks">${esc(marks.join(' · ')) || '–'}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}

const sections = (list) => list.map((s) => `<section class="block"><h3>${esc(s.title)}</h3>${paras(s.body)}${
  s.examples?.length ? `<div class="examples"><span>예를 들면</span><ul>${s.examples.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</section>`).join('');

function personPanel(id, facts, reading, hidden, latest) {
  const f = facts.people[id], r = reading.people[id], pf = profile.people[id], p = people[id];
  const t = f.today, b = p.birth;
  const birth = `${b.year}.${String(b.month).padStart(2, '0')}.${String(b.day).padStart(2, '0')} ${b.hour === null ? '시각 미상' : `${String(b.hour).padStart(2, '0')}:${String(b.minute).padStart(2, '0')}`}`;
  const lucky = [['색', r.lucky.color], ['방향', r.lucky.direction], ['숫자', r.lucky.number], ['시간', r.lucky.time], ['곁에 둘 것', r.lucky.item]];
  return `<div class="panel" data-panel="${id}"${hidden ? ' hidden' : ''}>
<header class="who">
  <div class="who-name"><span class="hanja">${esc(p.hanja)}</span><span><strong>${esc(p.fullName ?? p.name)}</strong><small>${esc(p.hanjaMeaning.join(' · '))}</small></span></div>
  <p class="who-meta">${esc(birth)} 출생 · ${esc(f.natal.animal)}띠 · 촛불의 기운</p>
</header>
<p class="lede">${esc(r.summary)}</p>
<ul class="keywords">${r.keywords.map((k) => `<li>${esc(k)}</li>`).join('')}</ul>
<div class="grid2">
  <section class="block"><h3>오늘의 점수</h3><div class="scores">${SCORE_LABELS.map(([k, l]) => scoreRow(l, r.scores[k], r.scoreNotes?.[k])).join('')}</div></section>
  <section class="block"><h3>오늘 한눈에</h3><ul class="plain points">${(r.points ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
</div>
<section class="block"><h3>시간대별 흐름</h3>
  ${axis([axisRow(p.name, r.timeline)])}
  <ul class="timeline">${r.timeline.map((x) => `<li class="tone-${x.tone}"><span class="tl-time">${esc(x.time)}</span><span class="tl-note"><b>${TONE[x.tone]}</b> ${esc(x.note)}</span></li>`).join('')}</ul>
</section>
${latest ? `<!--REGEN:${id}-->` : ''}
${todoLists(r)}
${sections(r.sections)}
<div class="grid2">
  <section class="block"><h3>오늘 운을 돕는 것</h3><dl class="lucky">${lucky.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>
  <section class="block caution"><h3>한 가지만 조심</h3><p>${esc(r.caution)}</p></section>
</div>
<section class="natal"><h2><span class="prompt">❯</span> ${esc(p.name)}는 어떤 사람인가</h2>
  <p class="lede small">${esc(pf.oneLine)}</p>
  <section class="block"><h3>타고난 다섯 기운</h3>${elementBars(f.natal.elements)}</section>
  <details open><summary>타고난 성격 풀이</summary>${sections(pf.natalSections)}</details>
  <details open><summary>이름 풀이 · ${esc(p.hanja)}</summary>${sections(pf.nameSections)}</details>
  <details><summary>전문 용어로 보기 (사주 표, 오늘의 합과 충, 시간표)</summary>
    <section class="block"><h3>사주 원국</h3>${pillarTable(f.natal)}</section>
    <section class="block"><h3>원국 안의 관계</h3><ul class="plain">${f.natal.internalRelations.map((x) => `<li>${esc(x)}</li>`).join('')}<li>공망 ${esc(f.natal.void.join('·'))}</li></ul></section>
    <section class="block"><h3>오늘 일진과 원국</h3>
      <p class="today-god">일진 ${glyph(facts.today.day.stem)}${glyph(facts.today.day.branch)} <span>${esc(t.day.stemGod)} · ${esc(t.day.branchGod)} · 12운성 ${esc(t.day.stage)}</span></p>
      ${relationList(t.relations, t.stars, t.voidDay)}</section>
    <section class="block"><h3>열두 시진</h3>${hoursTable(t.hours)}</section>
  </details>
</section>
</div>`;
}

function couplePanel(facts, reading) {
  const c = reading.couple;
  return `<div class="panel" data-panel="couple" hidden>
<header class="who"><div class="who-name"><span class="hanja">${esc(people.yeongji.hanja)} · ${esc(people.shinhyuk.hanja)}</span><span><strong>부부</strong><small>김영지 · 전신혁</small></span></div></header>
<p class="lede">${esc(c.summary)}</p>
<section class="block"><h3>오늘 부부 점수</h3><div class="scores">${scoreRow('부부 사이', c.score, c.scoreNote)}</div></section>
${todoLists(c)}
${sections(c.sections)}
<section class="block caution"><h3>오늘의 한마디</h3><p>${esc(c.tip)}</p></section>
<section class="natal"><h2><span class="prompt">❯</span> 두 사람은 어떤 부부인가</h2>
  <p class="lede small">${esc(profile.couple.oneLine)}</p>
  ${sections(profile.couple.sections)}
  <details><summary>전문 용어로 보기 (두 사주 사이의 합과 충)</summary><ul class="plain">${facts.couple.natalRelations.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>
</section>
</div>`;
}

function dayView(date, i) {
  const facts = read(`data/facts/${date}.json`), reading = read(`data/readings/${date}.json`);
  const [y, m, d] = date.split('-');
  const t = facts.today;
  const chip = (p, unit) => `<span class="chip">${p.ko}${unit}<small>${p.stem}${p.branch}</small></span>`;
  return `<article class="day" data-date="${date}"${i ? ' hidden' : ''}>
<div class="dateline">
  <h1>${y}년 ${+m}월 ${+d}일 <span>${facts.weekday}</span></h1>
  <div class="chips">${chip(t.year, '년')}${chip(t.month, '월')}${chip(t.day, '일')}<span class="chip term">${esc(facts.solarTerm)} 무렵</span></div>
</div>
<p class="headline">${esc(reading.headline)}</p>
${reading.weather ? `<p class="weather">${esc(reading.weather)}</p>` : ''}
<p class="daynote">${esc(reading.dayNote)}</p>
<section class="block day-axis"><h3>오늘 두 사람의 시간 축</h3>
  ${axis([axisRow(people.yeongji.name, reading.people.yeongji.timeline), axisRow(people.shinhyuk.name, reading.people.shinhyuk.timeline)])}
  ${axisLegend}
</section>
<nav class="tabs" role="tablist" aria-label="누구의 운세">
  <button role="tab" data-tab="yeongji" aria-selected="true">영지</button>
  <button role="tab" data-tab="shinhyuk" aria-selected="false">신혁</button>
  <button role="tab" data-tab="couple" aria-selected="false">부부</button>
</nav>
${personPanel('yeongji', facts, reading, false, !i)}
${personPanel('shinhyuk', facts, reading, true, !i)}
${couplePanel(facts, reading)}
</article>`;
}

function regenBlock(id) {
  const nm = people[id].name;
  return `<section class="block regen" data-who="${id}" hidden>
  <h3>내 상황 넣고 다시 뽑기</h3>
  <p class="regen-help">${esc(nm)}의 오늘 할 일, 약속, 고민을 적으면 오늘 운세에 맞춰 시간표랑 조언을 새로 짜 줘.</p>
  <textarea rows="4" maxlength="1200" aria-label="${esc(nm)}의 오늘 할 일과 상황" placeholder="예) 10시 팀 회의 발표, 오후 3시까지 보고서 마감, 저녁엔 친구 생일 약속. 요즘 팀장님이랑 좀 껄끄러움."></textarea>
  <div class="regen-actions"><button type="button" class="btn regen-go">내 상황으로 다시 뽑기</button><span class="regen-status" role="status" aria-live="polite"></span></div>
  <p class="regen-privacy">적은 내용과 결과는 저장돼서 이 페이지를 여는 사람(영지·신혁)에게 같이 보여.</p>
  <div class="regen-out" hidden></div>
</section>`;
}
const regenNote = `<p class="regen-note">✻ 오늘 할 일을 넣고 다시 뽑는 기능은 <a href="${ARTIFACT_URL}">Claude 페이지</a>에서 돼.</p>`;
function regenData() {
  const date = dates[0], facts = read(`data/facts/${date}.json`), reading = read(`data/readings/${date}.json`);
  const ctx = fs.existsSync(path.join(ROOT, 'data/context.md')) ? fs.readFileSync(path.join(ROOT, 'data/context.md'), 'utf8').slice(0, 1500) : '';
  const one = (id) => {
    const r = reading.people[id], p = people[id];
    return { name: p.name, fullName: p.fullName, oneLine: profile.people[id].oneLine, summary: r.summary, keywords: r.keywords,
      scores: r.scores, timeline: r.timeline.map((x) => ({ ...x, range: parseRange(x.time) })), dos: r.dos, donts: r.donts, caution: r.caution, lucky: r.lucky };
  };
  return { date, weekday: facts.weekday, headline: reading.headline, dayNote: reading.dayNote, couple: reading.couple?.summary, context: ctx,
    people: { yeongji: one('yeongji'), shinhyuk: one('shinhyuk') } };
}

const template = fs.readFileSync(path.join(ROOT, 'scripts/template.html'), 'utf8');
const dateNav = dates.length > 1
  ? `<nav class="dates" aria-label="지난 운세">${dates.map((d, i) => `<button data-date="${d}" aria-pressed="${i === 0}">${+d.slice(5, 7)}.${d.slice(8)}</button>`).join('')}</nav>` : '';
const fill = (withRegen) => template
  .replace('{{LATEST}}', dates[0])
  .replace('{{DATENAV}}', dateNav)
  .replace('{{DAYS}}', () => dates.map(dayView).join('\n').replace(/<!--REGEN:(\w+)-->/g, (_, id) => withRegen ? regenBlock(id) : regenNote))
  .replace('{{REGENDATA}}', () => withRegen ? `<script type="application/json" id="regen-data">${JSON.stringify(regenData()).replace(/</g, '\\u003c')}</script>` : '')
  .replace('{{NOTES}}', profile.notes.map((n) => `<li>${esc(n)}</li>`).join(''));

// 1) 아티팩트용 (다시 뽑기 기능 포함)
const body = fill(true);
fs.mkdirSync(path.join(ROOT, 'site'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'site/unse.html'), body);

// 2) GitHub Pages 용 (docs/index.html) — 다시 뽑기는 Claude 페이지 안내만
const head = '<!doctype html>\n<html lang="ko">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="robots" content="noindex, nofollow">\n<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n';
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs/index.html'), head + fill(false) + '</html>\n');
fs.writeFileSync(path.join(ROOT, 'docs/.nojekyll'), '');
console.log(`site/unse.html, docs/index.html ← ${dates.join(', ')} (${(body.length / 1024).toFixed(0)} KB)`);

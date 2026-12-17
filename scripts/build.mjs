// data/readings + data/people.json (+ 엔진 계산) → site/unse.html (아티팩트) · docs/index.html (GitHub Pages)
// 사용: node scripts/build.mjs   (최근 7일치를 한 페이지에 담는다)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dailyFacts } from './saju.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paras = (s) => String(s ?? '').split(/\n\n+/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');
const TONE = { good: '좋음', care: '주의', neutral: '보통' };
const SCORE_LABELS = [['love', '부부 사이'], ['money', '돈'], ['work', '회사 일'], ['health', '건강']];
const ARTIFACT_URL = 'https://claude.ai/artifact/FGU9uNogwy9KcggftQx4uu';
const IDS = ['yeongji', 'shinhyuk'];
// 매일 같은 말이 되기 쉬운 옛 꼭지는 화면에서 뺀다 (예전 날짜 글 호환)
const DROP = new Set(['오늘 하루의 큰 그림', '이번 달과 올해', '이름으로 본 오늘', '아기 계획']);
const RENAME = { 회사에서: '회사', '부부 사이': '부부', '오늘 두 사람 사이': '오늘 둘 사이', '함께하면 좋은 일': '같이 하면 좋은 것', '조심할 일': '조심할 것' };

// 시간 문자열 ↔ 숫자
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
const pre = (h) => (h < 12 ? '오전' : h < 18 ? '오후' : h < 21 ? '저녁' : '밤');
const num = (h) => (h > 12 ? h - 12 : h);
const slotTime = (s, e) => `${pre(s)} ${num(s)}–${s < 12 && e > 12 ? '오후 ' : ''}${num(e)}시`;
const AX = [7, 23];
const pct = (h) => +(((h - AX[0]) / (AX[1] - AX[0])) * 100).toFixed(3);

const people = read('data/people.json');
const profile = read('data/profile.json');
const dates = fs.readdirSync(path.join(ROOT, 'data/readings')).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .map((f) => f.slice(0, 10)).sort().slice(-7).reverse();
if (!dates.length) throw new Error('data/readings 에 운세가 없습니다.');

// 엔진이 계산한 오전 7시 ~ 밤 11시 여덟 칸
const hoursOf = (f, id) => f.people[id].today.hours.slice(4, 12).map((h, i) => {
  const s = AX[0] + i * 2;
  return { s, e: s + 2, time: slotTime(s, s + 2), score: h.outlook.score, tone: h.outlook.tone, why: h.outlook.why };
});
const pick = (list, head) => (list ?? []).find((x) => x.startsWith(head))?.replace(/^[^:]+:\s*/, '') ?? '';

function chart(hrs, id) {
  const name = people[id].name;
  const best = [...hrs].sort((a, b) => b.score - a.score)[0], worst = [...hrs].sort((a, b) => a.score - b.score)[0];
  const label = `${name}: 제일 좋은 시간 ${best.time} ${best.score}점, 제일 조심할 시간 ${worst.time} ${worst.score}점`;
  return `<div class="crow"><span class="cname">${esc(name)}</span><div class="cbars" role="img" aria-label="${esc(label)}">${hrs.map((h) =>
    `<span class="cb t-${h.tone}" style="--h:${Math.max(h.score, 8)}%" title="${esc(`${h.time} · ${TONE[h.tone]} ${h.score}점 · ${h.why.map((w) => w.text).join(', ')}`)}"><b>${h.score}</b></span>`).join('')}</div></div>`;
}
const ticks = () => {
  const t = [];
  for (let h = AX[0]; h <= AX[1]; h += 2) t.push(`<span style="left:${pct(h)}%">${h === 13 ? '오후 1' : num(h)}</span>`);
  return `<div class="crow cx" aria-hidden="true"><span class="cname"></span><div class="cticks">${t.join('')}</div></div>`;
};
const bestWorst = (hrs, id) => {
  const sorted = [...hrs].sort((a, b) => b.score - a.score);
  const good = sorted.filter((h) => h.tone === 'good').slice(0, 2), care = sorted.filter((h) => h.tone === 'care').reverse().slice(0, 2);
  const list = (xs) => xs.map((h) => esc(h.time)).join(', ') || '없음';
  return `<li><b>${esc(people[id].name)}</b><span class="k-good">좋은 시간</span>${list(good)}<span class="k-care">조심</span>${list(care)}</li>`;
};

function scoreCard(r) {
  return `<section class="card scores"><h3>오늘 점수</h3>
  <div class="total"><strong>${r.scores.total}</strong><span>${esc(r.scoreNotes?.total ?? '')}</span></div>
  <ul class="bars">${SCORE_LABELS.map(([k, l]) => `<li><span class="bl">${l}</span><span class="bar" role="img" aria-label="${l} ${r.scores[k]}점"><i style="width:${r.scores[k]}%"></i></span><span class="bv">${r.scores[k]}</span>${r.scoreNotes?.[k] ? `<span class="bn">${esc(r.scoreNotes[k])}</span>` : ''}</li>`).join('')}</ul>
</section>`;
}

function timeCard(rows, legacy) {
  return `<section class="card times"><h3>시간표</h3>
  <ol class="tlist">${rows.map((x) => `<li class="t-${esc(x.tone)}"><span class="tm">${esc(x.time)}</span><span class="tg">${TONE[x.tone] ?? ''}${x.score != null ? ` <small>${x.score}</small>` : ''}</span><span class="tn">${esc(x.note)}</span></li>`).join('')}</ol>
  ${legacy ? '<p class="fine">이 날은 예전 방식으로 쓴 글이라, 위 그래프(새 계산)와 시간표 색이 다를 수 있어.</p>' : ''}
</section>`;
}

const todo = (r) => `<div class="pair">
  <section class="card do"><h3>오늘 하면 좋은 것</h3><ul class="check">${(r.dos ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
  <section class="card dont"><h3>오늘은 참을 것</h3><ul class="check">${(r.donts ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
</div>`;

const topics = (list) => {
  const xs = (list ?? []).filter((s) => !DROP.has(s.title));
  if (!xs.length) return '';
  return `<div class="topics">${xs.map((s) => `<article class="card topic"><h3>${esc(RENAME[s.title] ?? s.title)}</h3>${s.line ? `<p class="line">${esc(s.line)}</p>` : ''}${paras(s.body)}${
    (s.tips ?? s.examples)?.length ? `<ul class="tips">${(s.tips ?? s.examples).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</article>`).join('')}</div>`;
};

function personPanel(id, r, hrs, hidden, latest, version) {
  const v2 = !!r.timeline && version >= 2;
  const rows = v2 ? hrs.map((h, i) => ({ ...h, note: r.timeline[i]?.note ?? '' })) : (r.timeline ?? []).map((x) => ({ time: x.time, tone: x.tone, note: x.note }));
  if (v2) hrs.forEach((h, i) => { if (r.timeline[i]?.tone !== h.tone) console.warn(`! ${id} ${h.time}: 글은 ${r.timeline[i]?.tone}, 계산은 ${h.tone}`); });
  const best = r.best ?? pick(r.points, '오늘의 1등'), trap = r.trap ?? pick(r.points, '오늘의 함정');
  return `<div class="panel" data-panel="${id}"${hidden ? ' hidden' : ''}>
<header class="intro">
  <p class="who">${esc(people[id].fullName ?? people[id].name)} <span>${esc(people[id].hanja)}</span></p>
  <h2>${esc(r.nickname ?? r.keywords?.[0] ?? '')}</h2>
  <p class="lede">${esc(r.summary)}</p>
  <dl class="flags">${best ? `<div class="f-good"><dt>오늘의 1등</dt><dd>${esc(best)}</dd></div>` : ''}${trap ? `<div class="f-care"><dt>오늘의 함정</dt><dd>${esc(trap)}</dd></div>` : ''}</dl>
</header>
<div class="duo">${scoreCard(r)}${timeCard(rows, !v2)}</div>
${latest ? `<!--REGEN:${id}-->` : ''}
${todo(r)}
${topics(r.sections)}
${r.caution ? `<p class="caution"><b>딱 하나만 조심</b>${esc(r.caution)}</p>` : ''}
</div>`;
}

function couplePanel(c) {
  return `<div class="panel" data-panel="couple" hidden>
<header class="intro">
  <p class="who">김영지 · 전신혁 <span>부부</span></p>
  <h2>${esc(c.nickname ?? '오늘 두 사람')}</h2>
  <p class="lede">${esc(c.summary)}</p>
</header>
<section class="card scores couple-score"><h3>오늘 부부 점수</h3><div class="total"><strong>${c.score}</strong><span>${esc(c.scoreNote ?? '')}</span></div></section>
${todo(c)}
${topics(c.sections)}
${c.tip ? `<p class="caution"><b>오늘의 한마디</b>${esc(c.tip)}</p>` : ''}
</div>`;
}

function whyBlock(f, hrsBy) {
  const person = (id) => `<h4>${esc(people[id].name)}</h4><div class="scroll"><table class="whyt"><thead><tr><th>시간</th><th>점수</th><th>이유</th></tr></thead><tbody>${hrsBy[id].map((h) =>
    `<tr class="t-${h.tone}"><td>${esc(h.time)}</td><td><b>${h.score}</b></td><td>${h.why.length ? h.why.map((w) => `<span class="why ${w.good ? 'w-up' : 'w-down'}${w.fixed ? ' w-fixed' : ''}">${w.fixed ? '늘 · ' : ''}${esc(w.text)}</span>`).join('') : '<span class="fine">특별한 것 없음</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  const tech = (id) => {
    const t = f.people[id].today;
    const rel = t.relations.filter((x) => x.from.startsWith('일진')).map((x) => `${x.type} ${x.note} (${x.with})`);
    return `<li><b>${esc(people[id].name)}</b> 오늘 일진 ${esc(t.day.stemGod)}·${esc(t.day.branchGod)}, 12운성 ${esc(t.day.stage)}${rel.length ? ` · ${esc(rel.join(' · '))}` : ''}${t.voidDay ? ' · 공망일' : ''}</li>`;
  };
  return `<details class="whybox"><summary>시간 점수는 어떻게 나왔어? <span>계산 근거 보기</span></summary>
  <p class="fine">그날 바뀌는 기운(오늘 기운과의 관계, 오늘의 귀인, 오늘 헛도는 시간, 두 시간마다 바뀌는 하늘 기운)을 크게, ‘늘’ 표시가 붙은 타고난 자리와의 관계는 작게 반영해서 매일 새로 계산해.</p>
  ${IDS.map(person).join('')}
  <p class="fine tech-h">전문 용어로</p>
  <ul class="tech"><li>오늘 일주 ${esc(f.today.day.stem + f.today.day.branch)} · 월 ${esc(f.today.month.stem + f.today.month.branch)} · 해 ${esc(f.today.year.stem + f.today.year.branch)} · ${esc(f.solarTerm)} 무렵</li>${IDS.map(tech).join('')}</ul>
</details>`;
}

function dayView(date, i) {
  const f = dailyFacts(date, people), r = read(`data/readings/${date}.json`);
  const [, m, d] = date.split('-');
  const hrsBy = Object.fromEntries(IDS.map((id) => [id, hoursOf(f, id)]));
  const title = r.title ?? r.headline, sub = r.title ? r.headline : '';
  const tile = (key, name, score, nick) => `<button type="button" class="tile" data-go="${key}"><span class="tn">${esc(name)}</span><strong>${score}</strong><span class="tk">${esc(nick ?? '')}</span></button>`;
  return `<article class="day" data-date="${date}"${i ? ' hidden' : ''}>
<section class="hero band"><div class="in">
  <p class="dl">${+m}월 ${+d}일 ${esc(f.weekday)} <span>${esc(f.today.day.ko)}일 · ${esc(f.solarTerm)} 무렵</span></p>
  <h1 class="${r.title ? '' : 'long'}">${esc(title)}</h1>
  ${sub ? `<p class="sub">${esc(sub)}</p>` : ''}
  <div class="tiles">
    ${tile('yeongji', '영지', r.people.yeongji.scores.total, r.people.yeongji.nickname ?? r.people.yeongji.keywords?.[0])}
    ${tile('shinhyuk', '신혁', r.people.shinhyuk.scores.total, r.people.shinhyuk.nickname ?? r.people.shinhyuk.keywords?.[0])}
    ${tile('couple', '부부', r.couple.score, r.couple.nickname ?? '')}
  </div>
  <figure class="chart">
    <figcaption>오늘 시간대별 기운 <span>막대가 높을수록 좋은 시간</span></figcaption>
    <div class="cplot">${chart(hrsBy.yeongji, 'yeongji')}${chart(hrsBy.shinhyuk, 'shinhyuk')}${ticks()}<i class="ax-now" hidden></i></div>
    <ul class="bw">${IDS.map((id) => bestWorst(hrsBy[id], id)).join('')}</ul>
  </figure>
  ${r.dayNote ? `<p class="note">${esc(r.dayNote)}</p>` : ''}
</div></section>
<section class="main band"><div class="in">
<nav class="tabs" role="tablist" aria-label="누구의 운세">
  <button role="tab" data-tab="yeongji" aria-selected="true">영지 <small>${r.people.yeongji.scores.total}</small></button>
  <button role="tab" data-tab="shinhyuk" aria-selected="false">신혁 <small>${r.people.shinhyuk.scores.total}</small></button>
  <button role="tab" data-tab="couple" aria-selected="false">부부 <small>${r.couple.score}</small></button>
</nav>
${personPanel('yeongji', r.people.yeongji, hrsBy.yeongji, false, !i, r.version)}
${personPanel('shinhyuk', r.people.shinhyuk, hrsBy.shinhyuk, true, !i, r.version)}
${couplePanel(r.couple)}
${whyBlock(f, hrsBy)}
</div></section>
</article>`;
}

function regenBlock(id) {
  const nm = people[id].name;
  return `<section class="card regen" data-who="${id}" hidden>
  <h3>내 일정 넣고 다시 뽑기</h3>
  <p class="fine">${esc(nm)}의 오늘 할 일, 약속, 고민을 적으면 오늘 시간표에 맞춰 언제 뭘 하면 좋을지 새로 짜 줘.</p>
  <textarea id="regen-${id}" rows="4" maxlength="1200" aria-label="${esc(nm)}의 오늘 할 일과 상황" placeholder="예) 10시 팀 회의 발표, 오후 3시까지 보고서 마감, 저녁엔 친구 생일 약속."></textarea>
  <div class="regen-actions"><button type="button" class="btn regen-go">내 일정으로 다시 뽑기</button><span class="regen-status" role="status" aria-live="polite"></span></div>
  <p class="fine">적은 내용과 결과는 저장돼서 이 페이지를 여는 사람(영지·신혁)에게 같이 보여.</p>
  <div class="regen-out" hidden></div>
</section>`;
}
const regenNote = `<p class="regen-note">내 일정을 넣고 다시 뽑는 기능은 <a href="${ARTIFACT_URL}">Claude 페이지</a>에서 돼.</p>`;
function regenData() {
  const date = dates[0], f = dailyFacts(date, people), r = read(`data/readings/${date}.json`);
  const ctx = fs.existsSync(path.join(ROOT, 'data/context.md')) ? fs.readFileSync(path.join(ROOT, 'data/context.md'), 'utf8').slice(0, 1500) : '';
  const one = (id) => {
    const x = r.people[id], p = people[id], hrs = hoursOf(f, id);
    const timeline = r.version >= 2
      ? hrs.map((h, i) => ({ time: h.time, range: [h.s, h.e], tone: h.tone, score: h.score, why: h.why.map((w) => w.text), note: x.timeline[i]?.note ?? '' }))
      : x.timeline.map((t) => ({ ...t, range: parseRange(t.time) }));
    return { name: p.name, fullName: p.fullName, oneLine: profile.people[id].oneLine, nickname: x.nickname, summary: x.summary,
      scores: x.scores, timeline, dos: x.dos, donts: x.donts, caution: x.caution,
      topics: (x.sections ?? []).filter((s) => !DROP.has(s.title)).map((s) => ({ title: s.title, line: s.line ?? '', body: s.body })) };
  };
  return { date, weekday: f.weekday, title: r.title ?? r.headline, headline: r.headline, dayNote: r.dayNote, couple: r.couple?.summary, context: ctx,
    people: { yeongji: one('yeongji'), shinhyuk: one('shinhyuk') } };
}

const template = fs.readFileSync(path.join(ROOT, 'scripts/template.html'), 'utf8');
const dateNav = `<nav class="dates scroll" aria-label="날짜">${dates.map((d, i) => `<button type="button" data-date="${d}" aria-pressed="${i === 0}">${+d.slice(5, 7)}.${+d.slice(8)}${i === 0 ? ' <small>오늘</small>' : ''}</button>`).join('')}</nav>`;
const fill = (withRegen) => template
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

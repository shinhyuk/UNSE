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
const SCORE_LABELS = [['love', '부부'], ['money', '돈'], ['work', '회사'], ['health', '건강']];
const IDS = ['yeongji', 'shinhyuk'];
const SEAL = { yeongji: '榮', shinhyuk: '伸' };
// 매일 같은 말이 되기 쉬운 옛 꼭지는 화면에서 뺀다 (예전 날짜 글 호환)
const DROP = new Set(['오늘 하루의 큰 그림', '이번 달과 올해', '이름으로 본 오늘', '아기 계획']);
const RENAME = { 회사에서: '회사', '부부 사이': '부부', '오늘 두 사람 사이': '오늘 둘 사이', '함께하면 좋은 일': '같이 하면 좋은 것', '조심할 일': '조심할 것' };
// 분야 카드의 선 아이콘 (24×24)
const ICON = {
  회사: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
  돈: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.2c-.6-.8-1.6-1.2-2.8-1.2-1.7 0-2.8.8-2.8 2s1 1.7 2.8 2 2.9.8 2.9 2.1-1.2 2.1-2.9 2.1c-1.3 0-2.4-.5-3-1.4M12 6.5v11"/>',
  부부: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  건강: '<path d="M3 12h4l2.5-5 4 10 2.5-5H21"/>',
  star: '<path d="M12 3l2.2 5.6L20 9.3l-4.5 3.8 1.4 5.9L12 15.9 7.1 19l1.4-5.9L4 9.3l5.8-.7z"/>',
};
const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k] ?? ICON.star}</svg>`;
// 빛살 무늬: 끝으로 갈수록 가늘어지는 빛줄기 12개, 길이는 조금씩 다르게 (중심 -100..100)
const SPARK = [96, 76, 90, 70, 94, 80, 86, 72, 96, 78, 88, 74].map((len, i) => {
  const a = ((i * 30 + (i % 2 ? 5 : -3)) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const P = (r, w) => `${(r * c - w * s).toFixed(1)},${(r * s + w * c).toFixed(1)}`;
  return `M${P(12, -7.5)} L${P(len, -2.6)} A2.6 2.6 0 0 1 ${P(len, 2.6)} L${P(12, 7.5)} Z`;
}).join(' ');
// 등급 배지: SS ≥ 90, S ≥ 80, A ≥ 70, B ≥ 60, C ≥ 50, 그 아래 D
const gradeOf = (n) => (n >= 90 ? 'SS' : n >= 80 ? 'S' : n >= 70 ? 'A' : n >= 60 ? 'B' : n >= 50 ? 'C' : 'D');
const badge = (n, cls = '') => { const g = gradeOf(n); return `<span class="gr g-${g.toLowerCase()}${cls ? ' ' + cls : ''}" role="img" aria-label="${g}등급"><b>${g}</b></span>`; };
const spark = (cls) => `<svg class="${cls}" aria-hidden="true"><use href="#spark" width="100%" height="100%"/></svg>`;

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

const people = read('data/people.json');
const profile = read('data/profile.json');
const dates = fs.readdirSync(path.join(ROOT, 'data/readings')).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .map((f) => f.slice(0, 10)).sort().slice(-7).reverse();
if (!dates.length) throw new Error('data/readings 에 운세가 없습니다.');

// 매일 비슷해지지 않게: 최신 글을 앞 3일 글과 비교해 같은 문장·같은 코너를 경고한다
{
  const all = fs.readdirSync(path.join(ROOT, 'data/readings')).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  const norm = (t) => String(t).replace(/[\s.,!?~ㅋㅎㅠ()'"]/g, '');
  const lines = (r) => {
    const out = [r.title, r.special?.title, r.couple?.nickname, r.couple?.tip, ...(r.couple?.dos ?? []), ...(r.couple?.donts ?? []), ...(r.couple?.sections ?? []).flatMap((x) => [x.line, ...(x.tips ?? [])])];
    for (const p of Object.values(r.people ?? {})) out.push(p.nickname, p.best, p.trap, p.caution, ...(p.dos ?? []), ...(p.donts ?? []), ...(p.sections ?? []).flatMap((x) => [x.line, ...(x.tips ?? [])]));
    return out.filter(Boolean);
  };
  const latest = read(`data/readings/${all.at(-1)}`), prev = all.slice(-4, -1).map((f) => read(`data/readings/${f}`));
  const seen = new Map(prev.flatMap((r) => lines(r).map((t) => [norm(t), r.date])));
  for (const t of lines(latest)) if (seen.has(norm(t))) console.warn(`! 반복: "${t}" (${seen.get(norm(t))} 에도 있음)`);
  if (latest.version >= 3) {
    if (!latest.special) console.warn('! special(오늘의 코너)이 없음');
    else if (prev.some((r) => r.special?.kind === latest.special.kind)) console.warn(`! 오늘의 코너 종류 "${latest.special.kind}" 가 최근 3일 안에 또 나옴`);
  }
}

// 엔진이 계산한 오전 7시 ~ 밤 11시 여덟 칸
const hoursOf = (f, id) => f.people[id].today.hours.slice(4, 12).map((h, i) => {
  const s = AX[0] + i * 2;
  return { s, e: s + 2, time: slotTime(s, s + 2), score: h.outlook.score, tone: h.outlook.tone, why: h.outlook.why };
});
const pick = (list, head) => (list ?? []).find((x) => x.startsWith(head))?.replace(/^[^:]+:\s*/, '') ?? '';
const goodTimes = (hrs, n = 2) => [...hrs].filter((h) => h.tone === 'good').sort((a, b) => b.score - a.score).slice(0, n);
const careTimes = (hrs, n = 2) => [...hrs].filter((h) => h.tone === 'care').sort((a, b) => a.score - b.score).slice(0, n);

// 두 사람의 흐름 그래프: 데이터만 심어 두고 그림은 페이지 스크립트가 폭에 맞춰 그린다
function flow(hrsBy) {
  const series = IDS.map((id) => ({ id, name: people[id].name, pts: hrsBy[id].map((h) => ({ s: h.s, e: h.e, time: h.time, score: h.score, tone: h.tone })) }));
  const summary = IDS.map((id) => `${people[id].name} 좋은 시간 ${goodTimes(hrsBy[id]).map((h) => h.time).join(', ') || '없음'}, 조심 ${careTimes(hrsBy[id]).map((h) => h.time).join(', ') || '없음'}`).join('. ');
  const chips = (id) => {
    const g = goodTimes(hrsBy[id]), c = careTimes(hrsBy[id]);
    return `<li><span class="sw s-${id}"></span><b>${esc(people[id].name)}</b>${g.map((h) => `<span class="chip c-good">${icon('star')}${esc(h.time)}</span>`).join('')}${c.map((h) => `<span class="chip c-care">${esc(h.time)}</span>`).join('')}</li>`;
  };
  return `<figure class="flow card">
  <figcaption><span class="cap">오늘의 흐름</span><span class="legend">${IDS.map((id) => `<span><i class="sw s-${id}"></i>${esc(people[id].name)}</span>`).join('')}</span></figcaption>
  <div class="plot" role="img" aria-label="${esc(`시간대별 점수. ${summary}`)}" data-series="${esc(JSON.stringify(series))}"><svg></svg><div class="tip" hidden></div></div>
  <ul class="when">${IDS.map(chips).join('')}</ul>
</figure>`;
}

function statGrid(r) {
  return `<ul class="stats">${SCORE_LABELS.map(([k, l]) => `<li><span class="sl">${l}</span><span class="sv">${badge(r.scores[k], 'xs')}<strong>${r.scores[k]}</strong></span><span class="meter" role="img" aria-label="${l} ${r.scores[k]}점"><i style="width:${r.scores[k]}%"></i></span>${r.scoreNotes?.[k] ? `<span class="sn">${esc(r.scoreNotes[k])}</span>` : ''}</li>`).join('')}</ul>`;
}

function hourList(rows, legacy) {
  return `<section class="card list"><header class="lh"><h3>시간표</h3><span>오전 7시 → 밤 11시</span></header>
  <ol class="hours">${rows.map((x) => {
    const r = parseRange(x.time);
    return `<li class="t-${esc(x.tone)}"><span class="hc">${r ? num(r[0]) : ''}</span><span class="hb"><b>${esc(x.note)}</b><small>${esc(x.time)} · ${TONE[x.tone] ?? ''}</small></span><span class="hs">${x.score ?? ''}</span></li>`;
  }).join('')}</ol>
  ${legacy ? '<p class="fine">이 날은 예전 방식으로 쓴 글이라, 위 그래프(새 계산)와 시간표 결이 다를 수 있어.</p>' : ''}
</section>`;
}

const todo = (r) => `<div class="pair">
  <section class="card tasks do"><h3>오늘 하면 좋은 것</h3><ul>${(r.dos ?? []).map((x) => `<li><span>${esc(x)}</span><i aria-hidden="true"></i></li>`).join('')}</ul></section>
  <section class="card tasks dont"><h3>오늘은 참을 것</h3><ul>${(r.donts ?? []).map((x) => `<li><span>${esc(x)}</span><i aria-hidden="true"></i></li>`).join('')}</ul></section>
</div>`;

const topics = (list) => {
  const xs = (list ?? []).filter((s) => !DROP.has(s.title));
  if (!xs.length) return '';
  return `<div class="topics">${xs.map((s) => {
    const t = RENAME[s.title] ?? s.title;
    return `<article class="card topic"><header>${icon(t)}<h3>${esc(t)}</h3></header>${s.line ? `<p class="line">${esc(s.line)}</p>` : ''}<div class="tb">${paras(s.body)}</div>${
      (s.tips ?? s.examples)?.length ? `<ul class="tips">${(s.tips ?? s.examples).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</article>`;
  }).join('')}</div>`;
};

function personPanel(id, r, hrs, hidden, latest, version) {
  const v2 = !!r.timeline && version >= 2;
  const rows = v2 ? hrs.map((h, i) => ({ ...h, note: r.timeline[i]?.note ?? '' })) : (r.timeline ?? []).map((x) => ({ time: x.time, tone: x.tone, note: x.note }));
  if (v2) hrs.forEach((h, i) => { if (r.timeline[i]?.tone !== h.tone) console.warn(`! ${id} ${h.time}: 글은 ${r.timeline[i]?.tone}, 계산은 ${h.tone}`); });
  const best = r.best ?? pick(r.points, '오늘의 1등'), trap = r.trap ?? pick(r.points, '오늘의 함정');
  return `<div class="panel" data-panel="${id}"${hidden ? ' hidden' : ''}>
<header class="me">
  <span class="seal s-${id}" aria-hidden="true">${SEAL[id]}</span>
  <div><p class="who">${esc(people[id].fullName ?? people[id].name)}</p><h2>${esc(r.nickname ?? r.keywords?.[0] ?? '')}</h2></div>
</header>
<section class="card balance">
  <p class="bl">오늘의 기운</p>
  <p class="big">${badge(r.scores.total, 'md')}<strong>${r.scores.total}</strong><span>/ 100</span></p>
  ${r.scoreNotes?.total ? `<p class="bn">${esc(r.scoreNotes.total)}</p>` : ''}
  ${statGrid(r)}
</section>
<p class="lede">${esc(r.summary)}</p>
<div class="flags">${best ? `<div class="f-good"><span>${icon('star')}오늘의 1등</span><p>${esc(best)}</p></div>` : ''}${trap ? `<div class="f-care"><span>오늘의 함정</span><p>${esc(trap)}</p></div>` : ''}</div>
${latest ? `<!--REGEN:${id}-->` : ''}
${hourList(rows, !v2)}
${todo(r)}
${topics(r.sections)}
${r.caution ? `<p class="omen"><b>딱 하나만 조심</b>${esc(r.caution)}</p>` : ''}
${latest ? `<!--ASK:${id}-->` : ''}
</div>`;
}

function couplePanel(c) {
  return `<div class="panel" data-panel="couple" hidden>
<header class="me">
  <span class="seal s-couple" aria-hidden="true">榮伸</span>
  <div><p class="who">김영지 · 전신혁</p><h2>${esc(c.nickname ?? '오늘 두 사람')}</h2></div>
</header>
<section class="card balance">
  <p class="bl">오늘 부부의 기운</p>
  <p class="big">${badge(c.score, 'md')}<strong>${c.score}</strong><span>/ 100</span></p>
  ${c.scoreNote ? `<p class="bn">${esc(c.scoreNote)}</p>` : ''}
</section>
<p class="lede">${esc(c.summary)}</p>
${todo(c)}
${topics(c.sections)}
${c.tip ? `<p class="omen"><b>오늘의 한마디</b>${esc(c.tip)}</p>` : ''}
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
  return `<details class="card whybox"><summary>시간 점수는 어떻게 나왔어? <span>계산 근거</span></summary>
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
  // 등급 카드: 큰 배지 + 아래 세부 항목 배지
  const card = (key, name, score, nick, items) => `<button type="button" class="pc pc-${key}" data-go="${key}">
    <span class="pc-top"><span class="pn">${esc(name)}</span><span class="psc">${score}점</span></span>
    ${badge(score, 'lg')}
    <span class="pk">${esc(nick ?? '')}</span>
    <span class="pgs">${items.map(([l, v]) => `<span class="pg"><i>${esc(l)}</i>${badge(v, 'sm')}</span>`).join('')}</span>${key === 'couple' ? spark('pc-spark') : ''}</button>`;
  const occ = (f.occasions?.list ?? []).filter((o) => o.kind !== 'month').map((o) => o.name);
  const items = (x) => SCORE_LABELS.map(([k, l]) => [l, x.scores[k]]);
  const together = Math.max(...hrsBy.yeongji.map((h, k) => Math.min(h.score, hrsBy.shinhyuk[k]?.score ?? 0)));
  const coupleItems = [['둘 사이', r.couple.score], ['영지 마음', r.people.yeongji.scores.love], ['신혁 마음', r.people.shinhyuk.scores.love], ['같이 시간', together]];
  return `<article class="day" data-date="${date}"${i ? ' hidden' : ''}>
<section class="hero band"><div class="in">
  <div class="orb" aria-hidden="true">${spark('rays')}<span class="o-gz">${esc(f.today.day.stem + f.today.day.branch)}</span></div>
  <p class="dl">${+m}월 ${+d}일 ${esc(f.weekday)} · ${esc(f.today.day.ko)}일</p>
  ${occ.length ? `<p class="occ">${occ.map((o) => `<span>${esc(o)}</span>`).join('')}</p>` : ''}
  <h1 class="${r.title ? '' : 'long'}">${esc(title)}</h1>
  ${sub ? `<p class="sub">${esc(sub)}</p>` : ''}
  <div class="pcs">
    ${card('yeongji', '영지', r.people.yeongji.scores.total, r.people.yeongji.nickname ?? r.people.yeongji.keywords?.[0], items(r.people.yeongji))}
    ${card('couple', '부부', r.couple.score, r.couple.nickname ?? '', coupleItems)}
    ${card('shinhyuk', '신혁', r.people.shinhyuk.scores.total, r.people.shinhyuk.nickname ?? r.people.shinhyuk.keywords?.[0], items(r.people.shinhyuk))}
  </div>
</div></section>
<section class="band flowband"><div class="in">
  ${specialCard(r.special)}
  ${flow(hrsBy)}
  ${r.dayNote ? `<p class="note">${esc(r.dayNote)}</p>` : ''}
</div></section>
<section class="band main"><div class="in">
${personPanel('yeongji', r.people.yeongji, hrsBy.yeongji, false, !i, r.version)}
${personPanel('shinhyuk', r.people.shinhyuk, hrsBy.shinhyuk, true, !i, r.version)}
${couplePanel(r.couple)}
${whyBlock(f, hrsBy)}
</div></section>
</article>`;
}

// 오늘의 코너: 날마다 형식이 바뀌는 특집 카드 (크리스마스 선물, 새해 다짐, 오늘의 메뉴 등)
function specialCard(x) {
  if (!x) return '';
  return `<section class="card special">
  <header><span class="sp-k">${esc(x.label ?? '오늘의 코너')}</span>${spark('spk')}</header>
  <h2>${esc(x.title)}</h2>
  ${x.line ? `<p class="sp-line">${esc(x.line)}</p>` : ''}
  ${x.body ? `<div class="tb">${paras(x.body)}</div>` : ''}
  ${x.items?.length ? `<ol class="sp-items">${x.items.map((it) => `<li><b>${esc(it.head ?? '')}</b><span>${esc(it.text ?? '')}</span></li>`).join('')}</ol>` : ''}
</section>`;
}

function regenBlock(id) {
  const nm = people[id].name;
  const ex = ['10시 팀 회의 발표', '오후 3시까지 보고서 마감', '저녁에 친구 약속', '퇴근하고 운동', '주말 장보기'];
  return `<section class="card regen" data-who="${id}" hidden>
  ${spark('rg-orb')}
  <h3>${esc(nm)}, 오늘 뭐 해?</h3>
  <p class="fine">할 일이나 약속을 적으면 오늘 시간표에 맞춰 언제 뭘 하면 좋을지 다시 짜 줘.</p>
  <textarea id="regen-${id}" rows="3" maxlength="1200" aria-label="${esc(nm)}의 오늘 할 일과 상황" placeholder="오늘 할 일을 적어 줘…"></textarea>
  <div class="sugg">${ex.map((x) => `<button type="button" class="sg">${esc(x)}</button>`).join('')}</div>
  <div class="regen-actions"><button type="button" class="btn regen-go">내 일정으로 다시 뽑기</button><span class="regen-status" role="status" aria-live="polite"></span></div>
  <p class="fine">적은 내용과 결과는 저장돼서 이 페이지를 여는 사람(영지·신혁)에게 같이 보여.</p>
  <div class="regen-out" hidden></div>
</section>`;
}
function askBlock(id) {
  const nm = people[id].name, c = nm.charCodeAt(nm.length - 1), ga = (c - 0xac00) % 28 ? nm + '이가' : nm + '가';
  const ex = ['오늘 저녁 회식 가기', '퇴근 후 헬스장', '상사한테 휴가 얘기', '주식 조금 사기', '친구한테 돈 빌려주기'];
  return `<section class="card ask" data-who="${id}" hidden>
  <h3>이거 해도 될까?</h3>
  <p class="fine">${esc(ga)} 오늘 하려는 일을 하나 적으면, 오늘 운세로 해도 될지 봐 줄게.</p>
  <textarea id="ask-${id}" rows="2" maxlength="400" aria-label="${esc(ga)} 오늘 하려는 일" placeholder="예: 오늘 저녁 7시에 친구랑 술 약속"></textarea>
  <div class="sugg">${ex.map((x) => `<button type="button" class="sg">${esc(x)}</button>`).join('')}</div>
  <div class="regen-actions"><button type="button" class="btn ask-go">괜찮을까?</button><span class="regen-status" role="status" aria-live="polite"></span></div>
  <div class="ask-out" hidden></div>
</section>`;
}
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

const WD = '일월화수목금토';
const template = fs.readFileSync(path.join(ROOT, 'scripts/template.html'), 'utf8');
const dateNav = `<nav class="dates scroll" aria-label="날짜">${dates.map((d, i) => {
  const wd = WD[new Date(`${d}T00:00:00Z`).getUTCDay()];
  return `<button type="button" data-date="${d}" aria-pressed="${i === 0}" aria-label="${+d.slice(5, 7)}월 ${+d.slice(8)}일"><small>${i === 0 ? '오늘' : wd}</small><b>${+d.slice(8)}</b></button>`;
}).join('')}</nav>`;
const fill = (withRegen) => template
  .replace('{{SPARK}}', SPARK)
  .replace('{{DATENAV}}', dateNav)
  .replace('{{DAYS}}', () => dates.map(dayView).join('\n').replace(/<!--REGEN:(\w+)-->/g, (_, id) => withRegen ? regenBlock(id) : '').replace(/<!--ASK:(\w+)-->/g, (_, id) => withRegen ? askBlock(id) : ''))
  .replace('{{REGENDATA}}', () => withRegen ? `<script type="application/json" id="regen-data">${JSON.stringify(regenData()).replace(/</g, '\\u003c')}</script>` : '')
  .replace('{{NOTES}}', profile.notes.map((n) => `<li>${esc(n)}</li>`).join(''));

// 1) 아티팩트용 (다시 뽑기 기능 포함)
// 아티팩트도 완전한 HTML 문서로 올린다 (<!doctype html> 로 시작)
const body = fill(true);
const docHead = '<!doctype html>\n<html lang="ko">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n';
fs.mkdirSync(path.join(ROOT, 'site'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'site/unse.html'), docHead + body + '</html>\n');

// 2) GitHub Pages 용 (docs/index.html)
const head = '<!doctype html>\n<html lang="ko">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="robots" content="noindex, nofollow">\n<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n';
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs/index.html'), head + fill(false) + '</html>\n');
fs.writeFileSync(path.join(ROOT, 'docs/.nojekyll'), '');
console.log(`site/unse.html, docs/index.html ← ${dates.join(', ')} (${(body.length / 1024).toFixed(0)} KB)`);

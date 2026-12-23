# 매일 운세 갱신 절차

영지(榮地)와 신혁(伸爀)의 운세 페이지를 매일 한국 시간 자정(0시)에 새로 쓴다.

1. `git fetch origin claude/relaxed-cerf-ves498 && git checkout claude/relaxed-cerf-ves498 && git pull origin claude/relaxed-cerf-ves498`
2. `node scripts/saju.mjs` — 한국 시간 기준 오늘 날짜의 `data/facts/YYYY-MM-DD.json` 을 만든다.
   - `people.<id>.today.hours[4..11]` (오전 7시 ~ 밤 11시 여덟 칸) 의 `outlook` 에 **엔진이 계산한 시간대 점수·결(tone)·이유(why)** 가 있다.
     그날 바뀌는 요소(오늘 일지·일간과의 관계, 오늘 일간 기준 귀인, 오늘 일주의 공망, 시간 천간)를 크게,
     원국에 고정된 요소(why 의 fixed: true)는 작게 반영한 값이다. 페이지의 막대그래프는 이 값으로 그려진다.
3. facts 를 읽고 `data/readings/YYYY-MM-DD.json` 을 **version 3 형식**으로 쓴다 (가장 최근 version 3 파일과 같은 구조).
   - 맨 위: `version: 3`, `date`, `title`(그날 별명, 15자 안팎), `headline`(한 문장), `dayNote`(2~3문장).
   - `special`(오늘의 코너): `kind`(형식 이름), `label`(카드 위 작은 글씨, 예: '크리스마스 D-3'), `title`, `line`(한 줄), 선택 `body`, `items` 2~4개(`head` + `text`).
   - `people.yeongji` / `people.shinhyuk`: `nickname`(오늘 별명), `summary`(2~3문장), `best`(오늘의 1등 한 줄), `trap`(오늘의 함정 한 줄),
     `scores`(total·love·money·work·health) + `scoreNotes`(각 25자 안쪽), `timeline` 8칸, `dos` 3~4개, `donts` 2~3개,
     `sections` 4개 — 제목은 **회사 / 돈 / 부부 / 건강**, 각각 `line`(한 줄 결론) + `body`(2~3문장) + `tips` 2~3개, `caution` 한 문장.
   - `couple`: `nickname`, `summary`, `score`, `scoreNote`, `dos` 3개, `donts` 3개, `sections` 2개(`오늘 둘 사이`, `오늘 저녁` 등 그날 맞는 제목),
     각각 line·body·tips, `tip` 한 문장.
   - **timeline 의 tone 은 facts 의 `outlook.tone` 을 그대로 쓴다** (다르면 빌드가 경고를 띄운다). time 은 '오전 7–9시', '오전 11–오후 1시',
     '오후 5–7시', '저녁 7–9시', '밤 9–11시' 형식. note 는 20자 안팎으로, 그날 `why` 를 쉬운 말로 풀어 쓴다.
   - **매일 똑같아지는 것은 쓰지 않는다.** 이름 풀이, 이번 달·올해 테마, 타고난 성격 설명, 아기 계획, 행운의 색·숫자,
     '늘 예민한 시간', '늘 지뢰' 같은 고정 문구, 지난 날짜 회상('시즌 N', '12일 전에') 은 넣지 않는다.
     그날의 기운(일진과의 관계, 오늘 그래프의 좋은/조심 시간)에서만 이야기를 만든다.
   - **특별한 날을 먼저 본다.** facts 의 `occasions.list`(크리스마스·이브·새해·설·추석·생일·생일 전날·밸런타인·어버이날·연말 등)가 있으면
     그날을 하루의 주제로 삼는다: title·headline·dayNote·부부 꼭지·special 이 모두 그 날 이야기여야 한다
     (이브=약속·케이크·선물 포장, 크리스마스=늦잠·선물 열기, 12/31=한 해 돌아보기·카운트다운, 1/1=새해 다짐·떡국, 생일=주인공 중심).
     특별한 날이 없으면 `occasions.weekMood`(월요병·불금·주말 등)나 절기(`solarTerm`)·날씨 계절감으로 그날만의 이야기를 만든다.
   - **매일 비슷해지지 않게.**
     - special 의 `kind` 는 최근 3일과 겹치지 않게 돌린다. 예: gift(선물 힌트), menu(오늘 저녁 메뉴), talk(오늘의 대화 주제), mission(둘이 하는 미션),
       date(데이트 코스), office(회의·메신저에서 쓸 한마디), money(지출 챌린지), home(집안일 나누기), quiz(서로 맞히기), letter(한 줄 편지),
       review(한 해 돌아보기), resolution(새해 다짐), weekend(주말 계획), selfcare(나 챙기기).
     - title 모양도 돌린다 ('A엔 B, C엔 D' 꼴을 연달아 쓰지 않기). 질문형, 감탄형, 별명형, 날짜·행사형 등.
     - 반신욕 카운트처럼 매일 이어지는 반복 개그, '밤 11시 전에 눕기'·'커피 하루 한 잔' 같은 단골 팁은 쓰지 않는다.
     - timeline note 를 매번 'N점! ○○' 꼴로 쓰지 말고, 그 시간에 실제로 할 만한 일로 다양하게.
     - 빌드가 최근 3일과 같은 문장이나 같은 코너 종류를 찾으면 `! 반복` 경고를 낸다. 경고가 없어질 때까지 고친다.
   - **쉬운 말로 쓴다.** 본문에 식신·편재·공망·12운성·합·충 같은 사주 용어와 간지 한자를 쓰지 않는다. 촛불, 흙, 나무 같은 일상어로.
   - **친구처럼 유쾌한 반말.** '영지야', '신혁아', ㅋㅋ·ㅠㅠ·ㅎㅎ 는 꼭지마다 한 번 안쪽. 놀리되 깎아내리거나 겁주지 않는다.
   - **짧고 구체적으로.** 문장은 짧게. tips·dos 는 회사원 부부가 오늘 바로 따라 할 행동(메신저 문장, 회의에서 할 말, 저녁 메뉴 등).
   - 근거는 facts 에 있는 것만. 두 사람은 일주가 같으므로(丁亥) 년·월·시주에서 갈리는 차이를 분명히.
   - 점수는 그날 근거로 새로 매긴다. 전날 글을 베끼지 않는다.
   - 다 쓰면 본문에 사주 용어·간지 한자가 없는지 확인한다.
4. `node scripts/build.mjs` — `site/unse.html` (아티팩트용) 과 `docs/index.html` (GitHub Pages 용) 을 다시 만든다. 경고(!)가 나오면 고친다.
5. `site/unse.html` 을 아티팩트에 다시 게시한다 (기존 선언 sample·db·user 는 그대로 유지된다).
   - 아티팩트: https://claude.ai/artifact/FGU9uNogwy9KcggftQx4uu (slug `7388d4ec-3389-4c15-b860-9d7ceaabd150`)
   - claude-artifacts 도구: `get_artifact` 로 현재 version 을 받고, `publish_files` 에 slug, base_version, `shared_live: "public"`,
     `artifact_title: "영지와 신혁의 운세"`, files `[{as: "index.html", path: "/home/user/UNSE/site/unse.html"}]` 를 넘긴다.
   - (예전 Artifact 도구가 있는 세션이면 그 도구로 `url` 지정해서 게시해도 된다.)
6. `data/`, `site/`, `docs/` 변경을 커밋하고 `git push -u origin claude/relaxed-cerf-ves498`. PR 은 만들지 않는다.
   GitHub Pages 는 GitHub Actions(`.github/workflows/pages.yml`)가 푸시마다 배포한다.
7. 푸시 2~3분 뒤 `curl -s "https://shinhyuk.github.io/UNSE/?t=$(date +%s)" | grep -o 'data-date="[0-9-]*"' | head -1` 로 오늘 날짜가 떴는지 확인한다.
   안 떴으면 GitHub Actions 실행 기록과 로그를 보고 원인을 고친 뒤 다시 푸시한다.

## 참고
- 페이지 구성(아이보리 바탕·테라코타 빛살, 클로드풍): 날짜 띠 → 빛살 무늬(가운데 그날 일주)·제목·등급 카드 3장(SS≥90·S≥80·A≥70·B≥60·C≥50·D, 점수로 자동 계산, 아래에 분야별 등급) → 두 사람 흐름 그래프 → 사람별 카드(점수, 오늘 뭐 해?, 시간표, 할 일/참을 일, 분야 카드) → '계산 근거'. 아래에 떠 있는 탭(영지·부부·신혁).
- '내 일정으로 다시 뽑기'는 아티팩트의 최신 날짜에만 붙는다. 결과는 아티팩트 db 의 `custom/{날짜}-{yeongji|shinhyuk}` 에 저장된다.
- version 1 (2026-12-17 이전) 글도 빌드는 되지만, 고정 꼭지는 화면에서 빠진다.

// 그날의 '특별한 날' 정보: 공휴일, 기념일, 두 사람 생일, 연말연시, 요일 분위기.
// 운세 글이 매일 비슷해지지 않도록, 글을 쓸 때 이 정보를 하루의 주제로 삼는다.
// 음력 명절은 계산하지 않고 날짜를 적어 둔다 (해가 바뀌면 여기에 추가).

const FIXED = {
  '01-01': { name: '새해 첫날', kind: 'holiday', note: '새해 다짐, 떡국, 해돋이' },
  '02-14': { name: '밸런타인데이', kind: 'couple', note: '초콜릿, 부부끼리 작은 선물' },
  '03-01': { name: '삼일절', kind: 'holiday', note: '쉬는 날' },
  '03-14': { name: '화이트데이', kind: 'couple', note: '사탕, 답례' },
  '05-05': { name: '어린이날', kind: 'holiday', note: '쉬는 날, 조카·아이 있는 집 챙기기' },
  '05-08': { name: '어버이날', kind: 'family', note: '양가 부모님께 전화·카네이션' },
  '06-06': { name: '현충일', kind: 'holiday', note: '쉬는 날' },
  '08-15': { name: '광복절', kind: 'holiday', note: '쉬는 날' },
  '10-03': { name: '개천절', kind: 'holiday', note: '쉬는 날' },
  '10-09': { name: '한글날', kind: 'holiday', note: '쉬는 날' },
  '10-31': { name: '핼러윈', kind: 'fun', note: '분장, 사탕' },
  '11-11': { name: '빼빼로데이', kind: 'couple', note: '과자 하나로 생색내기' },
  '12-24': { name: '크리스마스 이브', kind: 'season', note: '설렘, 케이크, 선물 포장, 약속' },
  '12-25': { name: '크리스마스', kind: 'holiday', note: '선물 열기, 늦잠, 따뜻한 하루' },
  '12-31': { name: '올해 마지막 날', kind: 'season', note: '한 해 돌아보기, 제야의 종, 카운트다운' },
};
// 음력 명절 (양력 날짜)
const LUNAR = {
  '2027-02-05': { name: '설 연휴 시작', kind: 'holiday', note: '귀성길, 양가 일정 정하기' },
  '2027-02-06': { name: '설날', kind: 'holiday', note: '세배, 떡국, 양가 방문' },
  '2027-02-07': { name: '설 연휴', kind: 'holiday', note: '양가 방문 마무리, 쉬기' },
  '2027-02-20': { name: '정월대보름', kind: 'season', note: '부럼, 오곡밥, 보름달 소원' },
  '2027-09-14': { name: '추석 연휴', kind: 'holiday', note: '귀성길, 양가 일정' },
  '2027-09-15': { name: '추석', kind: 'holiday', note: '송편, 양가 방문, 보름달' },
  '2027-09-16': { name: '추석 연휴', kind: 'holiday', note: '쉬기, 남은 음식' },
};
const BIRTH = { '01-17': '신혁', '09-14': '영지' };

const md = (d) => d.toISOString().slice(5, 10);
const addDays = (d, n) => new Date(d.getTime() + n * 864e5);

export function occasionsOf(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`), key = md(d), wd = d.getUTCDay(), out = [];
  const push = (o) => out.push(o);
  if (FIXED[key]) push(FIXED[key]);
  if (LUNAR[dateStr]) push(LUNAR[dateStr]);
  if (BIRTH[key]) push({ name: `${BIRTH[key]} 생일`, kind: 'birthday', note: '하루 전체를 생일 주인공 중심으로' });
  const tomorrow = md(addDays(d, 1));
  if (BIRTH[tomorrow]) push({ name: `${BIRTH[tomorrow]} 생일 전날`, kind: 'birthday', note: '선물·케이크 준비, 깜짝 계획' });
  // 연말연시 분위기
  const [mm, dd] = key.split('-').map(Number);
  if (mm === 12 && dd >= 18 && dd <= 23) push({ name: `크리스마스 ${25 - dd}일 전`, kind: 'season', note: '선물 고르기, 연말 약속, 회사 송년회 시즌' });
  if (mm === 12 && dd >= 26 && dd <= 30) push({ name: `올해 ${31 - dd + 1}일 남음`, kind: 'season', note: '한 해 마무리, 연차 소진, 송년회' });
  if (mm === 1 && dd >= 2 && dd <= 7 && wd >= 1 && wd <= 5) {
    const firstWork = [...Array(dd - 1)].every((_, i) => { const w = addDays(d, -(i + 1)).getUTCDay(); return md(addDays(d, -(i + 1))) === '01-01' || w === 0 || w === 6; });
    if (firstWork) push({ name: '새해 첫 출근', kind: 'season', note: '새해 인사, 올해 목표, 다이어리 첫 장' });
  }
  if (md(addDays(d, 1)).endsWith('-01')) push({ name: '이번 달 마지막 날', kind: 'month', note: '이번 달 정산, 다음 달 계획' });
  // 요일 분위기 (특별한 날이 없을 때 주제로 쓰기 좋다)
  const WEEK = ['일요일 저녁 우울 주의', '월요병', '화요일', '수요일, 한 주의 반환점', '목요일, 주말 냄새', '불금', '토요일, 늦잠'];
  return { list: out, weekMood: WEEK[wd] };
}

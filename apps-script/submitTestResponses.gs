/**
 * 제주 여행자 불편 사항 설문지 — 가상의 여행자 50명 응답을 만들어 제출합니다. (테스트용)
 *
 * 사용법 (구글폼 편집 화면 → ⋮ → Apps Script 에 붙여 넣기)
 *   1) previewResponses  : 제출하지 않고, 만들어질 응답 50개를 [실행 로그]에 미리 보여 줍니다.
 *   2) submitResponses   : 실제로 50개를 제출합니다. (폼이 '게시'되어 응답을 받는 상태여야 해요)
 *   3) deleteAllResponses: 시험이 끝나면 응답을 모두 지웁니다. (실제 설문을 받기 전에 꼭 실행하세요)
 *
 * 같은 SEED 면 항상 같은 50명이 만들어집니다. 다른 응답이 필요하면 SEED 를 바꾸세요.
 * ※ 이 응답들은 지어낸 테스트 데이터입니다. 실제 조사 결과로 쓰면 안 돼요.
 */

var COUNT = 50;
var SEED = 20261215;

/* ---------------------------------------------------------------------------
 * 여행자 유형 (count 합계 = 50)
 *   선택지는 폼의 선택지 '앞부분'만 적어도 됩니다. (예: '렌터카' → '렌터카')
 *   숫자는 고를 확률의 비율(가중치)입니다.
 * ------------------------------------------------------------------------- */
var PERSONAS = [
  {
    name: '20대 커플', count: 10,
    age: { '20대': 9, '30대': 1 },
    with: { '연인·배우자': 1 },
    move: { '렌터카': 7, '버스·택시': 2, '자전거·전동 킥보드': 1 },
    pains: { '식당·카페': 6, '바가지': 5, '이동': 4, '관광지 정보': 3, '숙소': 2, '날씨': 2 },
    info: { 'SNS': 8, '블로그': 5, '포털·지도': 4, '여행 플랫폼': 3 },
    need: { '관광지·식당의 실시간 혼잡도': 6, '로컬 정보': 5, '믿을 만한 가격': 4, '실시간 날씨': 2 },
    app: { '쉽고 빠른 사용': 4, '일정 자동 추천': 4, '정확한 최신 정보': 2, '예약·결제': 2 },
    delay: { '예상보다 긴 대기': 5, '날씨': 3, '없다': 2, '휴무·마감': 2 },
    comments: [
      '인스타에서 본 카페에 갔는데 웨이팅이 1시간이라 일정이 다 밀렸어요. 실시간 대기 현황이랑 근처 대체 카페 추천이 있으면 좋겠어요.',
      '흑돼지집 가격이 블로그랑 달라서 당황했어요. 최신 가격이랑 진짜 후기만 모아 주는 기능이 필요해요.',
      '커플 여행 코스를 짜는 게 제일 힘들었어요. 동선까지 고려한 데이트 코스 자동 추천이 있으면 좋겠어요.',
      '주차할 곳 찾느라 바다 보는 시간보다 차에 있는 시간이 더 길었어요. 관광지 주변 주차장 빈자리 정보가 필요해요.',
      '휴무일을 모르고 갔다가 문 닫힌 가게 앞에서 돌아왔어요. 영업 정보가 정확했으면 좋겠어요.',
      '노을 명소를 찾고 싶었는데 정보가 흩어져 있었어요. 시간대별 사진 명소 알림이 있으면 좋겠어요.'
    ]
  },
  {
    name: '아이 동반 가족', count: 10,
    age: { '30대': 5, '40대': 5 },
    with: { '아이를 동반한 가족': 1 },
    move: { '렌터카': 9, '자가용': 1 },
    pains: { '이동': 6, '날씨': 5, '숙소': 4, '식당·카페': 4, '관광지 정보': 3 },
    info: { '포털·지도': 7, '블로그': 7, '여행 플랫폼': 4, 'SNS': 3, '지인 추천': 2 },
    need: { '실시간 날씨와 대체': 7, '주변 주차장·화장실': 6, '코스별 이동 시간': 4, '관광지·식당의 실시간 혼잡도': 2 },
    app: { '정확한 최신 정보': 4, '예약·결제': 3, '일정 자동 추천': 3 },
    delay: { '날씨': 6, '이동 시간이': 3, '예상보다 긴 대기': 2, '없다': 1 },
    comments: [
      '비가 와서 야외 일정이 다 취소됐는데, 아이랑 갈 만한 실내 장소를 급하게 찾기 어려웠어요. 날씨에 따른 실내 대체 코스 추천이 필요해요.',
      '아이 기저귀 갈 곳과 유아 의자 있는 식당 정보가 부족했어요. 가족 편의시설 필터가 있으면 좋겠어요.',
      '동쪽에서 서쪽으로 이동하는 데 생각보다 오래 걸려서 아이들이 지쳤어요. 이동 시간까지 계산한 코스 짜기 기능이 필요해요.',
      '키즈 체험 예약을 여기저기서 따로 해야 해서 번거로웠어요. 숙소·체험 예약을 한 번에 하고 싶어요.',
      '바람이 너무 강해서 배가 결항됐는데 우도 대신 갈 곳을 바로 알려 주면 좋겠어요.',
      '아이 낮잠 시간에 맞춰 일정을 조정하는 게 힘들었어요. 쉬는 시간을 넣어 주는 일정 추천이 있으면 좋겠어요.'
    ]
  },
  {
    name: '부모님 모신 가족', count: 5,
    age: { '40대': 2, '50대': 3 },
    with: { '부모님 등 어른을 모신 가족': 1 },
    move: { '렌터카': 4, '투어 상품': 1 },
    pains: { '이동': 5, '관광지 정보': 4, '식당·카페': 3, '날씨': 3 },
    info: { '포털·지도': 5, '블로그': 4, '지인 추천': 4, '안내소·현지인': 2 },
    need: { '주변 주차장·화장실': 7, '코스별 이동 시간': 5, '실시간 날씨와 대체': 3 },
    app: { '쉽고 빠른 사용': 5, '정확한 최신 정보': 4 },
    delay: { '이동 시간이': 4, '날씨': 3, '없다': 2 },
    comments: [
      '부모님이 오래 걷기 힘드셔서 걷는 거리가 짧은 관광지를 찾기 어려웠어요. 난이도·걷는 거리 정보가 있으면 좋겠어요.',
      '어르신이 쉴 만한 벤치나 화장실 위치를 미리 알 수 있으면 좋겠어요.',
      '오름에 올라가고 싶었는데 부모님이 가능한 곳인지 판단이 안 됐어요. 경사·소요 시간을 보기 쉽게 알려 주면 좋겠어요.',
      '부모님 입맛에 맞는 식당을 찾기 어려웠어요. 연령대별 후기 필터가 있으면 좋겠어요.'
    ]
  },
  {
    name: '혼자 여행', count: 10,
    age: { '20대': 5, '30대': 4, '40대': 1 },
    with: { '혼자': 1 },
    move: { '버스·택시': 6, '자전거·전동 킥보드': 2, '렌터카': 2 },
    pains: { '이동': 8, '날씨': 4, '식당·카페': 3, '관광지 정보': 3, '숙소': 2 },
    info: { 'SNS': 5, '블로그': 6, '포털·지도': 6, '안내소·현지인': 2 },
    need: { '코스별 이동 시간': 8, '로컬 정보': 6, '실시간 날씨와 대체': 3 },
    app: { '인터넷이 불안정해도': 4, '정확한 최신 정보': 4, '일정 자동 추천': 2 },
    delay: { '이동 시간이': 6, '날씨': 3, '휴무·마감': 2, '없다': 1 },
    comments: [
      '버스 배차 간격이 길어서 한 대 놓치면 한 시간을 기다려야 했어요. 실시간 버스 위치랑 막차 알림이 꼭 필요해요.',
      '혼자 가기 좋은 식당(1인분 주문 가능한 곳)을 찾기 어려웠어요. 1인 여행자 필터가 있으면 좋겠어요.',
      '중산간 지역에서 데이터가 잘 안 터져서 지도를 못 봤어요. 오프라인 지도와 저장 기능이 있으면 좋겠어요.',
      '오름 입구를 찾느라 헤맸어요. 탐방로 입구 위치와 주차·버스 정류장 정보를 같이 보여 주면 좋겠어요.',
      '뚜벅이로 다니니 동선 짜기가 제일 어려웠어요. 대중교통만으로 가능한 코스 추천이 있으면 좋겠어요.',
      '혼자라 밤길이 조금 무서웠어요. 숙소까지 안전한 귀가 경로 안내가 있으면 좋겠어요.'
    ]
  },
  {
    name: '친구 여행', count: 6,
    age: { '20대': 4, '30대': 2 },
    with: { '친구': 1 },
    move: { '렌터카': 5, '버스·택시': 1 },
    pains: { '바가지': 5, '식당·카페': 5, '숙소': 3, '이동': 3 },
    info: { 'SNS': 7, '블로그': 4, '여행 플랫폼': 3 },
    need: { '믿을 만한 가격': 6, '로컬 정보': 5, '관광지·식당의 실시간 혼잡도': 3 },
    app: { '예약·결제': 4, '쉽고 빠른 사용': 4, '일정 자동 추천': 2 },
    delay: { '예상보다 긴 대기': 4, '없다': 3, '날씨': 2 },
    comments: [
      '친구들끼리 비용 나누는 게 번거로웠어요. 여행 경비 정산 기능이 있으면 좋겠어요.',
      '렌터카 보험이랑 추가 요금이 업체마다 달라서 비교하기 어려웠어요.',
      '다 같이 가고 싶은 곳이 달라서 의견 모으기가 힘들었어요. 함께 일정 짜는 공유 기능이 있으면 좋겠어요.',
      '관광지 근처 식당 가격이 너무 비쌌어요. 현지인이 가는 가성비 맛집 정보가 필요해요.'
    ]
  },
  {
    name: '외국인 여행자', count: 7,
    age: { '20대': 4, '30대': 3 },
    with: { '혼자': 3, '친구': 2, '연인·배우자': 2 },
    move: { '버스·택시': 4, '투어 상품': 2, '렌터카': 1 },
    pains: { '언어·소통': 9, '이동': 5, '식당·카페': 3, '관광지 정보': 2 },
    info: { '포털·지도': 6, 'SNS': 6, '여행 플랫폼': 3, '블로그': 1 },
    need: { '코스별 이동 시간': 6, '로컬 정보': 4, '믿을 만한 가격': 3 },
    app: { '다국어 지원': 9, '쉽고 빠른 사용': 2 },
    delay: { '이동 시간이': 4, '날씨': 3, '휴무·마감': 2 },
    comments: [
      'Google Maps did not show bus routes well in Jeju. An English app with real-time bus info would help a lot.',
      'Many restaurant menus were only in Korean. A menu translation feature with photos would be great.',
      'I could not book some places because they needed a Korean phone number. Booking without a local number is needed.',
      '대중교통 안내가 영어로 충분하지 않았어요. 버스 정류장 이름을 영어로도 보여 주면 좋겠어요. (일본인 여행자)',
      'Taxi drivers did not understand my destination. Showing the address in Korean with one tap would help.',
      'It was hard to know which places were open in winter. Clear opening hours in English, please.'
    ]
  },
  {
    name: '60대 이상 부부', count: 2,
    age: { '60대 이상': 1 },
    with: { '연인·배우자': 1 },
    move: { '투어 상품': 1 },
    pains: { '관광지 정보': 4, '이동': 3, '날씨': 2 },
    info: { '지인 추천': 5, '안내소·현지인': 4, '포털·지도': 1 },
    need: { '주변 주차장·화장실': 5, '코스별 이동 시간': 3 },
    app: { '쉽고 빠른 사용': 6, '정확한 최신 정보': 2 },
    delay: { '날씨': 3, '없다': 2 },
    comments: [
      '글씨가 작고 메뉴가 복잡한 앱은 쓰기 어려워요. 큰 글씨로 꼭 필요한 정보만 보여 주면 좋겠어요.',
      '투어 버스가 출발 시간을 바꿨는데 연락을 늦게 받았어요. 일정 변경 알림을 문자로 받을 수 있으면 좋겠어요.'
    ]
  }
];

// '기타' 직접 입력으로 답할 사람 (어느 유형의 몇 번째 사람인지, 문항 번호, 적을 내용)
var OTHER_ANSWERS = [
  { persona: '친구 여행', nth: 2, q: 2, text: '직장 동료 (워크숍)' },
  { persona: '아이 동반 가족', nth: 3, q: 4, text: '렌터카 반납·셔틀버스 대기' },
  { persona: '아이 동반 가족', nth: 5, q: 7, text: '우도 배편 결항' },
  { persona: '외국인 여행자', nth: 2, q: 4, text: '현금만 받는 가게가 많음' }
];

/* =========================================================================
 * 아래는 수정하지 않아도 됩니다.
 * ======================================================================= */

function previewResponses() {
  var form = FormApp.getActiveForm();
  var people = buildPeople_(form);
  people.forEach(function (p, i) {
    Logger.log((i + 1) + '. [' + p.persona + '] ' + p.answers.map(function (a) {
      return 'Q' + a.no + '=' + (Array.isArray(a.value) ? a.value.join('+') : String(a.value).slice(0, 20));
    }).join(' | '));
  });
  logSummary_(people);
  Logger.log('미리 보기만 했어요. 실제로 제출하려면 submitResponses 를 실행하세요.');
}

function submitResponses() {
  var form = FormApp.getActiveForm();
  if (!form.isAcceptingResponses()) {
    throw new Error('폼이 응답을 받지 않는 상태예요. [설정 > 응답] 에서 응답 받기를 켜 주세요.');
  }
  if (typeof form.isPublished === 'function' && !form.isPublished()) {
    throw new Error('폼이 아직 게시되지 않았어요. 편집 화면 오른쪽 위 [게시] 를 누른 뒤 다시 실행해 주세요.');
  }
  var before = form.getResponses().length;
  var people = buildPeople_(form);
  people.forEach(function (p, i) {
    var res = form.createResponse();
    p.answers.forEach(function (a) { res.withItemResponse(a.itemResponse); });
    res.submit();
    if ((i + 1) % 10 === 0) Logger.log((i + 1) + '명 제출');
  });
  logSummary_(people);
  Logger.log('제출 완료: ' + people.length + '명 (전체 응답 ' + before + ' → ' + form.getResponses().length + ')');
}

function deleteAllResponses() {
  var form = FormApp.getActiveForm();
  var n = form.getResponses().length;
  form.deleteAllResponses();
  Logger.log('응답 ' + n + '개를 지웠어요.');
}

/* ---------- 응답 만들기 ---------- */

function buildPeople_(form) {
  var total = PERSONAS.reduce(function (s, p) { return s + p.count; }, 0);
  if (total !== COUNT) throw new Error('여행자 유형의 count 합계(' + total + ')가 COUNT(' + COUNT + ')와 달라요.');

  var items = findItems_(form);
  var rnd = makeRandom_(SEED);

  // 유형 순서대로 만들지 않고 섞어서, 응답 시트에서 자연스럽게 보이게 합니다.
  var slots = [];
  PERSONAS.forEach(function (p) { for (var k = 0; k < p.count; k++) slots.push(p); });
  shuffle_(slots, rnd);

  var seen = {};
  return slots.map(function (persona) {
    var nth = seen[persona.name] = (seen[persona.name] || 0) + 1;   // 이 유형의 몇 번째 사람인지
    var other = function (q) {
      var o = OTHER_ANSWERS.filter(function (x) { return x.persona === persona.name && x.nth === nth && x.q === q; })[0];
      return o ? o.text : null;
    };

    var age = pickOne_(items[1], persona.age, rnd);
    var withWho = other(2) || pickOne_(items[2], persona.with, rnd);
    var move = pickOne_(items[3], persona.move, rnd);
    var pains = pickMany_(items[4], persona.pains, rnd, 1, 3);
    if (other(4)) pains = pains.slice(0, 2).concat([other(4)]);
    var info = pickMany_(items[5], persona.info, rnd, 1, 3);
    var transit = pickTransit_(items[6], move, persona, rnd);
    var delay = other(7) || pickOne_(items[7], persona.delay, rnd);
    var need = pickMany_(items[8], persona.need, rnd, 1, 2);   // 최대 2개 제한 지키기
    var app = pickOne_(items[9], persona.app, rnd);

    // 의견은 사람마다 다른 문장을 씁니다. 준비한 문장이 다 떨어지면 Q10(선택 응답)은 비워 둡니다.
    var comment = persona.comments[nth - 1] || null;

    var answers = [
      [1, age], [2, withWho], [3, move], [4, pains], [5, info],
      [6, transit], [7, delay], [8, need], [9, app], [10, comment]
    ].filter(function (pair) { return pair[1] !== null; }).map(function (pair) {
      var item = items[pair[0]];
      return { no: pair[0], value: pair[1], itemResponse: toResponse_(item, pair[1]) };
    });
    return { persona: persona.name, answers: answers };
  });
}

/** 제목이 "Q1." ~ "Q10." 으로 시작하는 문항을 찾습니다. */
function findItems_(form) {
  var map = {};
  form.getItems().forEach(function (it) {
    var m = String(it.getTitle()).match(/^Q(\d+)\./);
    if (m) map[parseInt(m[1], 10)] = it;
  });
  for (var n = 1; n <= 10; n++) {
    if (!map[n]) throw new Error('폼에서 Q' + n + '. 문항을 찾지 못했어요.');
  }
  return map;
}

// 선택지 목록은 문항마다 한 번만 읽어 둡니다. (매번 읽으면 구글 서버를 수천 번 불러서 몇 분씩 걸려요)
var choiceCache_ = {};
function choicesOf_(item) {
  var id = item.getId();
  if (choiceCache_[id]) return choiceCache_[id];
  var t = item.getType();
  var list = [];
  if (t === FormApp.ItemType.MULTIPLE_CHOICE) list = item.asMultipleChoiceItem().getChoices().map(function (c) { return c.getValue(); });
  else if (t === FormApp.ItemType.CHECKBOX) list = item.asCheckboxItem().getChoices().map(function (c) { return c.getValue(); });
  return (choiceCache_[id] = list);
}

/** 가중치 표의 키(선택지 앞부분)를 폼의 실제 선택지 문장으로 바꿉니다. */
function resolve_(item, key) {
  var found = choicesOf_(item).filter(function (c) { return c.indexOf(key) === 0; })[0];
  if (!found) throw new Error(item.getTitle().slice(0, 4) + ' 에서 "' + key + '" 로 시작하는 선택지를 찾지 못했어요.');
  return found;
}

function pickOne_(item, weights, rnd) {
  return resolve_(item, weighted_(weights, rnd));
}

function pickMany_(item, weights, rnd, min, max) {
  var n = min + Math.floor(rnd() * (max - min + 1));
  var pool = {};
  Object.keys(weights).forEach(function (k) { pool[k] = weights[k]; });
  var out = [];
  while (out.length < n && Object.keys(pool).length) {
    var k = weighted_(pool, rnd);
    delete pool[k];
    out.push(resolve_(item, k));
  }
  // 폼의 선택지 순서대로 정렬
  var order = choicesOf_(item);
  return out.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
}

/** Q6(대중교통 불편 정도)은 주로 쓴 이동 수단에 맞춰 고릅니다. */
function pickTransit_(item, move, persona, rnd) {
  var w;
  if (move.indexOf('버스·택시') === 0) {
    w = persona.name === '외국인 여행자'
      ? { '꽤 불편했다': 4, '매우 불편했다': 4, '보통이다': 1 }
      : { '꽤 불편했다': 5, '매우 불편했다': 3, '보통이다': 2, '약간 불편했다': 2 };
  } else if (move.indexOf('렌터카') === 0 || move.indexOf('자가용') === 0) {
    w = { '이용해 본 적 없다': 6, '보통이다': 2, '약간 불편했다': 2 };
  } else if (move.indexOf('투어 상품') === 0) {
    w = { '전혀 불편하지 않았다': 3, '약간 불편했다': 3, '보통이다': 2 };
  } else {
    w = { '약간 불편했다': 3, '보통이다': 3, '꽤 불편했다': 2 };
  }
  return pickOne_(item, w, rnd);
}

/** 값을 문항 종류에 맞는 응답으로 바꿉니다. 선택지에 없는 값은 '기타' 로 들어갑니다. */
function toResponse_(item, value) {
  var t = item.getType();
  if (t === FormApp.ItemType.MULTIPLE_CHOICE) return item.asMultipleChoiceItem().createResponse(value);
  if (t === FormApp.ItemType.CHECKBOX) return item.asCheckboxItem().createResponse(value);
  if (t === FormApp.ItemType.PARAGRAPH_TEXT) return item.asParagraphTextItem().createResponse(value);
  if (t === FormApp.ItemType.TEXT) return item.asTextItem().createResponse(value);
  throw new Error(item.getTitle().slice(0, 4) + ' 은(는) 지원하지 않는 문항 종류예요: ' + t);
}

function logSummary_(people) {
  var byPersona = {};
  people.forEach(function (p) { byPersona[p.persona] = (byPersona[p.persona] || 0) + 1; });
  Logger.log('여행자 유형: ' + Object.keys(byPersona).map(function (k) { return k + ' ' + byPersona[k] + '명'; }).join(', '));
}

/* ---------- 같은 SEED 면 같은 결과가 나오는 난수 ---------- */

function makeRandom_(seed) {
  var s = seed >>> 0;
  return function () {   // mulberry32
    s = (s + 0x6D2B79F5) >>> 0;
    var t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weighted_(weights, rnd) {
  var keys = Object.keys(weights);
  var sum = keys.reduce(function (s, k) { return s + weights[k]; }, 0);
  var r = rnd() * sum;
  for (var i = 0; i < keys.length; i++) {
    r -= weights[keys[i]];
    if (r < 0) return keys[i];
  }
  return keys[keys.length - 1];
}

function shuffle_(arr, rnd) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(rnd() * (i + 1));
    var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
  return arr;
}

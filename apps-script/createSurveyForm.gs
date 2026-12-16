/**
 * 제주 여행자 불편 사항 설문지를 구글폼으로 한 번에 만드는 Apps Script
 * (docs/설문지.md 와 같은 10문항)
 *
 * 사용법
 *  1) https://script.google.com 에서 새 프로젝트를 만들고 이 코드를 붙여 넣습니다.
 *  2) 함수 선택칸에서 createSurveyForm 을 고르고 [실행]을 누릅니다.
 *  3) 처음 실행하면 Google 계정 권한 승인 창이 뜹니다. 승인하세요.
 *  4) 실행 로그에 나오는 '편집 주소'로 들어가 결과를 확인합니다.
 *
 * 이미 만들어 둔 폼에 다시 채우고 싶다면 아래 EXISTING_FORM_ID 에 폼 ID를 넣으세요.
 * (주의: 그 폼의 기존 질문은 모두 지워지고 새로 만들어집니다.)
 * 비워 두면 새 폼을 만듭니다.
 */
var EXISTING_FORM_ID = '';

var FORM_TITLE = '제주 여행자 불편 사항 설문지';
var FORM_DESCRIPTION =
  '제주를 여행하면서 겪은 불편을 알아보고, 여행자에게 꼭 필요한 앱을 만들기 위한 설문입니다. ' +
  '총 10문항, 약 3분 소요되며 응답은 앱 기획 목적으로만 사용됩니다.';

/**
 * type: 'radio'(객관식) | 'checkbox'(체크박스) | 'paragraph'(장문형)
 * other: true 이면 '기타' 직접 입력 칸을 붙입니다.
 * max: 체크박스에서 고를 수 있는 최대 개수
 * required: 필수 응답 여부
 */
var QUESTIONS = [
  {
    type: 'radio', required: true,
    title: 'Q1. 연령대를 선택해 주세요.',
    choices: ['10대', '20대', '30대', '40대', '50대', '60대 이상']
  },
  {
    type: 'radio', required: true, other: true,
    title: 'Q2. 누구와 함께 제주를 여행하셨(하시)나요?',
    choices: ['혼자', '연인·배우자', '친구', '아이를 동반한 가족', '부모님 등 어른을 모신 가족']
  },
  {
    type: 'radio', required: true,
    title: 'Q3. 제주에서 주로 이용한 이동 수단은 무엇인가요?',
    choices: [
      '렌터카',
      '자가용 (배·비행기로 차량 반입)',
      '버스·택시 등 대중교통',
      '자전거·전동 킥보드',
      '투어 상품 (버스 투어 등)'
    ]
  },
  {
    type: 'checkbox', required: true, other: true,
    title: 'Q4. 여행 중 가장 불편했던 부분을 모두 골라 주세요. (복수 선택 가능)',
    choices: [
      '이동 (길 찾기, 대중교통 배차, 주차)',
      '식당·카페 정보 (맛집 찾기, 대기, 휴무일)',
      '숙소·예약',
      '관광지 정보 (운영 시간, 혼잡도, 입장 방법)',
      '날씨 변화에 따른 일정 조정',
      '언어·소통',
      '바가지 요금·가격 정보'
    ]
  },
  {
    type: 'checkbox', required: true,
    title: 'Q5. 여행 정보는 주로 어디에서 얻으셨나요? (복수 선택 가능)',
    choices: [
      '포털·지도 앱 (네이버, 카카오맵, 구글맵 등)',
      'SNS (인스타그램, 유튜브 등)',
      '블로그·커뮤니티 후기',
      '여행 플랫폼 앱 (숙소·투어 예약 앱 등)',
      '지인 추천',
      '안내소·현지인'
    ]
  },
  {
    type: 'radio', required: true,
    title: 'Q6. 제주의 대중교통이나 이동 방법을 이용하면서 불편함은 어느 정도였나요?',
    choices: ['전혀 불편하지 않았다', '약간 불편했다', '보통이다', '꽤 불편했다', '매우 불편했다', '이용해 본 적 없다']
  },
  {
    type: 'radio', required: true, other: true,
    title: 'Q7. 여행 중 일정이 갑자기 틀어진 경험이 있나요? 있다면 주된 이유는 무엇인가요?',
    choices: [
      '없다',
      '날씨 (비·강풍·안개 등으로 항공편 지연 또는 관광지 통제)',
      '예상보다 긴 대기·혼잡',
      '이동 시간이 예상보다 오래 걸림',
      '휴무·마감 등 운영 정보 오류'
    ]
  },
  {
    type: 'checkbox', required: true, max: 2,
    title: 'Q8. 여행 중 가장 필요하다고 느낀 정보는 무엇인가요? (복수 선택 가능, 최대 2개)',
    choices: [
      '실시간 날씨와 대체 일정 추천',
      '관광지·식당의 실시간 혼잡도·대기 현황',
      '코스별 이동 시간·교통편 안내',
      '믿을 만한 가격·후기 정보',
      '주변 주차장·화장실·편의시설 위치',
      '로컬 정보 (숨은 명소, 오름·올레길 등 탐방 정보)'
    ]
  },
  {
    type: 'radio', required: true,
    title: 'Q9. 여행 앱에서 가장 중요하게 생각하는 점은 무엇인가요?',
    choices: [
      '정확한 최신 정보',
      '쉽고 빠른 사용',
      '일정 자동 추천·관리',
      '예약·결제까지 한 번에',
      '인터넷이 불안정해도 쓸 수 있는 오프라인 기능',
      '다국어 지원'
    ]
  },
  {
    type: 'paragraph', required: false,
    title: 'Q10. 제주 여행 중 겪은 가장 큰 불편과, 그 불편을 해결해 줄 앱이 있다면 어떤 기능이 있으면 좋을지 자유롭게 적어 주세요.'
  }
];

function createSurveyForm() {
  var form = EXISTING_FORM_ID ? FormApp.openById(EXISTING_FORM_ID) : FormApp.create(FORM_TITLE);

  // 기존 폼을 다시 채우는 경우, 이전 질문을 모두 지웁니다.
  if (EXISTING_FORM_ID) {
    form.getItems().forEach(function (item) {
      form.deleteItem(item);
    });
  }

  form.setTitle(FORM_TITLE);
  form.setDescription(FORM_DESCRIPTION);

  QUESTIONS.forEach(function (q) {
    addQuestion_(form, q);
  });

  Logger.log('질문 %s개를 만들었습니다.', form.getItems().length);
  Logger.log('편집 주소: %s', form.getEditUrl());
  Logger.log('응답자 주소: %s', form.getPublishedUrl());
}

function addQuestion_(form, q) {
  var item;

  if (q.type === 'paragraph') {
    item = form.addParagraphTextItem();
    item.setTitle(q.title).setRequired(q.required);
    return item;
  }

  if (q.type === 'checkbox') {
    item = form.addCheckboxItem();
  } else {
    item = form.addMultipleChoiceItem();
  }

  item.setTitle(q.title).setChoiceValues(q.choices).setRequired(q.required);

  if (q.other) {
    item.showOtherOption(true);
  }

  if (q.type === 'checkbox' && q.max) {
    var validation = FormApp.createCheckboxValidation()
      .setHelpText('최대 ' + q.max + '개까지만 선택할 수 있어요.')
      .requireSelectAtMost(q.max)
      .build();
    item.setValidation(validation);
  }

  return item;
}

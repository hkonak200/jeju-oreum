/**
 * 설문지.md 를 구글폼에 넣기 좋은 구조로 바꿉니다.
 *
 * 지원하는 마크다운 모양 (docs/설문지.md 와 같은 형식)
 *   # 설문 제목                         → 폼 제목
 *   (제목 아래 ~ 첫 --- 또는 ## 전까지)   → 폼 설명
 *   **Q1. 질문 내용**                    → 질문 (### Q1. 질문 내용 도 가능)
 *   - [ ] 선택지                         → 선택지 (선택지가 없으면 장문형)
 *   - [ ] 기타 (직접 입력: ____)          → '기타' 직접 입력 칸
 *
 * 질문 유형은 제목으로 정합니다.
 *   "복수", "모두 골라", "최대 N개" 가 있으면 체크박스, 아니면 객관식, 선택지가 없으면 장문형.
 *   "최대 N개" 는 체크박스의 선택 개수 제한(N)으로도 쓰입니다.
 */
function parseSurveyMarkdown(markdown) {
  var lines = String(markdown).replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');

  var title = '';
  var descriptionLines = [];
  var descriptionDone = false;
  var questions = [];
  var current = null;

  function finishQuestion() {
    if (!current) return;
    current.type = decideType(current);
    var m = current.title.match(/최대\s*(\d+)\s*개/);
    current.max = current.type === 'checkbox' && m ? parseInt(m[1], 10) : 0;
    questions.push(current);
    current = null;
  }

  function decideType(q) {
    if (q.choices.length === 0 && !q.other) return 'paragraph';
    if (/복수|모두\s*(골라|선택)|최대\s*\d+\s*개|중복/.test(q.title)) return 'checkbox';
    return 'radio';
  }

  lines.forEach(function (raw) {
    var line = raw.trim();

    if (!title && /^#\s+/.test(line)) {
      title = line.replace(/^#\s+/, '').trim();
      return;
    }

    var q = line.match(/^\*\*\s*(Q?\d+\s*[.)].+?)\s*\*\*$/) || line.match(/^#{3,4}\s*(Q?\d+\s*[.)].+)$/);
    if (q) {
      finishQuestion();
      descriptionDone = true;
      // required: null → 팝업의 '필수 응답 켜기' 설정을 따릅니다. (엑셀 양식은 질문마다 O/X 로 정할 수 있어요)
      current = { title: q[1].trim(), choices: [], other: false, type: 'radio', max: 0, required: null };
      return;
    }

    if (!descriptionDone) {
      if (/^---+$/.test(line) || /^##\s+/.test(line)) {
        descriptionDone = true;
      } else if (title && line && !/^#/.test(line)) {
        descriptionLines.push(line);
      }
      return;
    }

    if (!current) return;

    var opt = line.match(/^[-*]\s*\[[ xX]?\]\s*(.+)$/) || line.match(/^[-*]\s+(.+)$/);
    if (opt) {
      var text = opt[1].trim();
      if (/^기타(\s|\(|$)/.test(text)) {
        current.other = true;
      } else if (text) {
        current.choices.push(text);
      }
    }
  });
  finishQuestion();

  return {
    title: title,
    description: descriptionLines.join(' '),
    questions: questions
  };
}

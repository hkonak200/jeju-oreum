/**
 * 구글폼 편집 화면(한국어)에 제목·질문·선택지를 자동으로 입력합니다.
 * popup.js 가 이 파일을 넣은 뒤 window.__jejuFormFill(survey, options) 를 호출합니다.
 *
 * 구글폼은 입력할 때마다 질문 칸을 다시 그리기 때문에, 한 번 잡아 둔 요소를 계속 쓰지 않고
 * getCard() 로 그때그때 현재 질문 칸을 다시 찾아서 씁니다.
 */
(function () {
  'use strict';
  // 같은 버전이 이미 들어 있으면 다시 넣지 않습니다. (확장프로그램을 업데이트하면 새 버전으로 바뀜)
  var VERSION = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest)
    ? chrome.runtime.getManifest().version : 'dev';
  if (window.__jejuFormFill && window.__jejuFormFillVersion === VERSION) return;
  window.__jejuFormFillVersion = VERSION;

  // 구글폼 한국어 화면의 요소 이름(aria-label)
  var L = {
    addQuestion: '질문 추가',
    optionValue: '옵션 값',
    addOption: '옵션 추가',
    addOther: "'기타' 추가",
    required: '필수',
    typeList: '질문 유형',
    moreOptions: '옵션 더보기',
    validation: '응답 확인',
    validationAction: '응답 확인 작업',
    validationNumber: '숫자',
    validationError: '맞춤 오류 텍스트',
    maxCount: '최대 선택 개수',
    docTitle: '문서 제목'
  };
  var TYPE_LABEL = { radio: '객관식 질문', checkbox: '체크박스', paragraph: '장문형' };

  var cancelled = false;

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function waitFor(fn, timeout, step) {
    var end = Date.now() + (timeout || 4000);
    while (Date.now() < end) {
      var v = fn();
      if (v) return v;
      await sleep(step || 80);
    }
    return null;
  }

  function checkCancel() {
    if (cancelled) throw new Error('입력을 중단했어요.');
  }

  function isVisible(el) {
    return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  }

  function byLabel(label, root, tag) {
    return Array.prototype.slice.call((root || document).querySelectorAll((tag || '') + '[aria-label="' + label + '"]'));
  }

  function realClick(el) {
    el.scrollIntoView({ block: 'center' });
    var o = { bubbles: true, cancelable: true, view: window };
    ['mousedown', 'mouseup', 'click'].forEach(function (t) { el.dispatchEvent(new MouseEvent(t, o)); });
  }

  function selectContents(el) {
    var r = document.createRange();
    r.selectNodeContents(el);
    var s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }

  /** 입력칸의 내용을 text 로 바꿉니다. (실제로 타이핑한 것과 같은 이벤트가 발생하도록 execCommand 사용) */
  function setText(el, text) {
    el.scrollIntoView({ block: 'center' });
    el.focus();
    var isInput = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA';
    if (isInput) el.select(); else selectContents(el);

    var ok = text === '' ? document.execCommand('delete', false, null) : document.execCommand('insertText', false, text);
    var now = isInput ? el.value : el.innerText;

    if (!ok || now.trim() !== text.trim()) {
      if (isInput) {
        var proto = el.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, text);
      } else {
        el.textContent = text;
      }
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // 일반 입력칸은 '입력 확정(change) + 포커스 해제'를 해야 구글폼이 값을 저장합니다.
    // 이걸 빼면 화면에는 글자가 보여도 다음 화면 갱신 때 기본값("옵션 1")으로 되돌아가요.
    if (isInput) {
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.blur();
    }
  }

  /* ---------- 화면에 뜨는 진행 상황 ---------- */
  function createOverlay() {
    var old = document.getElementById('jeju-form-filler');
    if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'jeju-form-filler';
    box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;width:280px;padding:14px 16px;' +
      'background:#095a63;color:#fff;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.3);' +
      'font:14px/1.5 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;';
    var msg = document.createElement('div');
    msg.style.cssText = 'font-weight:700;';
    var bar = document.createElement('div');
    bar.style.cssText = 'height:6px;margin:10px 0;border-radius:99px;background:rgba(255,255,255,.3);overflow:hidden;';
    var fillBar = document.createElement('i');
    fillBar.style.cssText = 'display:block;height:100%;width:0;background:#f08a1c;transition:width .3s;';
    bar.appendChild(fillBar);
    var sub = document.createElement('div');
    sub.style.cssText = 'font-size:12px;opacity:.9;min-height:18px;';
    var btn = document.createElement('button');
    btn.textContent = '중단';
    btn.style.cssText = 'margin-top:8px;padding:5px 12px;border:0;border-radius:8px;background:#fff;color:#095a63;font-weight:700;cursor:pointer;';
    btn.addEventListener('click', function () { cancelled = true; });
    box.appendChild(msg); box.appendChild(bar); box.appendChild(sub); box.appendChild(btn);
    document.body.appendChild(box);

    return {
      progress: function (text, ratio, detail) {
        msg.textContent = text;
        fillBar.style.width = Math.round(ratio * 100) + '%';
        sub.textContent = detail || '';
      },
      finish: function (text, detail, isError) {
        msg.textContent = text;
        sub.textContent = detail || '';
        if (!isError) fillBar.style.width = '100%';
        if (isError) box.style.background = '#a33a1d';
        btn.textContent = '닫기';
        btn.addEventListener('click', function () { box.remove(); });
      }
    };
  }

  /* ---------- 구글폼 요소 찾기 ---------- */
  function headerBoxes() {
    return Array.prototype.slice.call(document.querySelectorAll('div[role="textbox"]')).slice(0, 2);
  }
  /** 질문 제목 칸들. (각 질문에는 숨겨진 '설명' 칸도 있어서 화면에 보이는 것만 고릅니다.) */
  function titleBoxes() {
    return Array.prototype.slice.call(document.querySelectorAll('div[role="textbox"]')).slice(2).filter(isVisible);
  }
  /** 새 질문에 기본으로 들어 있는 비어 있는 제목인지 */
  function isBlankTitle(text) {
    var t = text.trim();
    return t === '' || t === '제목 없는 질문';
  }
  function addQuestionButton() {
    return byLabel(L.addQuestion).filter(isVisible)[0] || byLabel(L.addQuestion)[0];
  }
  /** 제목 칸을 감싼 질문 칸 전체. (유형 선택칸과 '필수' 스위치가 함께 들어 있는 가장 작은 상위 요소) */
  function cardOf(titleBox) {
    var n = titleBox;
    while (n && n.parentElement) {
      if (n.querySelector('[role="listbox"][aria-label="' + L.typeList + '"]') &&
          n.querySelector('[aria-label="' + L.required + '"]')) {
        return n;
      }
      n = n.parentElement;
    }
    return null;
  }
  function optionInputs(card) {
    return byLabel(L.optionValue, card, 'input');
  }

  async function ensureFocus(ui) {
    if (document.hasFocus()) return;
    ui.progress('이 화면을 한 번 클릭해 주세요', 0, '팝업이 닫힌 뒤 자동으로 이어집니다.');
    var ok = await waitFor(function () { return document.hasFocus(); }, 15000, 200);
    if (!ok) throw new Error('화면에 포커스가 없어서 입력할 수 없어요. 구글폼 화면을 클릭한 뒤 다시 시도해 주세요.');
  }

  async function addQuestion() {
    var before = titleBoxes().length;
    var btn = addQuestionButton();
    if (!btn) throw new Error('구글폼 편집 화면(한국어)이 아니에요. 주소 끝에 ?hl=ko 를 붙여 다시 열어 주세요.');
    btn.click();
    var grown = await waitFor(function () { return titleBoxes().length > before; }, 4000);
    if (!grown) throw new Error('질문을 추가하지 못했어요.');
    await sleep(250);
    var boxes = titleBoxes();
    var active = document.activeElement;
    return boxes.indexOf(active) !== -1 ? active : boxes[boxes.length - 1];
  }

  /** 제목이 title 인 질문 칸을 지금 화면에서 다시 찾습니다. */
  function makeCardFinder(title) {
    return function () {
      var matches = titleBoxes().filter(function (b) { return b.innerText.trim() === title.trim(); });
      var box = matches[matches.length - 1];
      return box ? cardOf(box) : null;
    };
  }

  function pressKey(el, key) {
    var code = { Enter: 13, ArrowDown: 40, ArrowUp: 38 }[key];
    ['keydown', 'keyup'].forEach(function (t) {
      el.dispatchEvent(new KeyboardEvent(t, { key: key, code: key, keyCode: code, which: code, bubbles: true, cancelable: true }));
    });
  }

  /**
   * 드롭다운(listbox)에서 label 항목을 고릅니다.
   * 먼저 클릭해 보고, 선택이 바뀌지 않으면 키보드(방향키 + Enter)로 고릅니다.
   * getList 는 그때그때 listbox 를 다시 찾아 주는 함수입니다.
   */
  async function pickFromListbox(getList, label) {
    var selectedText = function () {
      var l = getList();
      var s = l && l.querySelector('[role="option"][aria-selected="true"]');
      return s ? s.innerText.trim() : '';
    };
    if (selectedText() === label) return true;

    var list = getList();
    if (!list) return false;
    if (list.getAttribute('aria-expanded') !== 'true') { realClick(list); await sleep(350); }

    // 1) 클릭으로 시도
    var opt = await waitFor(function () {
      var l = getList();
      var all = Array.prototype.slice.call(document.querySelectorAll('[role="option"]')).filter(function (o) {
        return isVisible(o) && o.innerText.trim() === label;
      });
      return all.filter(function (o) { return !(l && l.contains(o)); })[0] || all[0];
    }, 2500);
    if (opt) {
      realClick(opt);
      // 반영이 늦을 수 있어서 잠시 기다리며 확인합니다.
      var changed = await waitFor(function () { return selectedText() === label; }, 2000, 100);
      if (changed) return true;
    }

    // 2) 키보드로 시도
    list = getList();
    if (!list) return false;
    if (selectedText() === label) return true;
    var options = Array.prototype.slice.call(list.querySelectorAll('[role="option"]'));
    var from = options.findIndex(function (o) { return o.getAttribute('aria-selected') === 'true'; });
    var to = options.findIndex(function (o) { return o.innerText.trim() === label; });
    if (to < 0) return false;
    if (list.getAttribute('aria-expanded') !== 'true') { list.focus(); pressKey(list, 'Enter'); await sleep(350); }
    var steps = to - Math.max(from, 0);
    for (var i = 0; i < Math.abs(steps); i++) {
      pressKey(document.activeElement || list, steps > 0 ? 'ArrowDown' : 'ArrowUp');
      await sleep(120);
    }
    pressKey(document.activeElement || list, 'Enter');
    await sleep(500);
    return selectedText() === label;
  }

  async function ensureType(getCard, wanted) {
    var label = TYPE_LABEL[wanted];
    var current = function () {
      var card = getCard();
      var list = card && card.querySelector('[role="listbox"][aria-label="' + L.typeList + '"]');
      var sel = list && list.querySelector('[role="option"][aria-selected="true"]');
      return { list: list, text: sel ? sel.innerText.trim() : '' };
    };
    var cur = current();
    if (!cur.list) throw new Error('질문 유형 선택칸을 찾지 못했어요.');
    if (cur.text === label) return;

    var ok = await pickFromListbox(function () { return current().list; }, label);
    if (!ok) throw new Error('질문 유형 "' + label + '" 을(를) 고르지 못했어요.');
    await sleep(400);
  }

  async function fillOptions(getCard, q) {
    if (!optionInputs(getCard())[0]) throw new Error('선택지 입력칸을 찾지 못했어요.');

    // 1) 먼저 선택지 칸을 필요한 개수만큼 전부 만듭니다.
    //    (문구를 넣은 직후에 칸을 추가하면, 아직 저장되지 않은 문구가 기본값으로 되돌아가요.)
    while (optionInputs(getCard()).length < q.choices.length) {
      checkCancel();
      var before = optionInputs(getCard()).length;
      var adder = byLabel(L.addOption, getCard(), 'input')[0];
      if (!adder) throw new Error('"옵션 추가" 칸을 찾지 못했어요.');
      adder.scrollIntoView({ block: 'center' });
      adder.focus();
      realClick(adder);
      var added = await waitFor(function () { return optionInputs(getCard()).length > before; }, 3000);
      if (!added) throw new Error('선택지를 추가하지 못했어요. (' + q.choices[before] + ')');
      await sleep(120);
    }

    // 2) 칸이 다 만들어진 뒤에 문구를 채웁니다.
    for (var k = 0; k < q.choices.length; k++) {
      checkCancel();
      var inputs = optionInputs(getCard());
      if (!inputs[k]) throw new Error('선택지 칸이 모자라요. (' + q.choices[k] + ')');
      setText(inputs[k], q.choices[k]);
      await sleep(120);
    }

    // 3) 구글폼이 저장할 시간을 줍니다. (바로 다음 단계로 가면 마지막 값이 사라질 수 있어요.)
    await sleep(1500);
  }

  async function addOther(getCard) {
    var found = byLabel(L.addOther, getCard());
    var btn = found.filter(isVisible)[0] || found[0];
    if (!btn) return false;
    btn.click();
    await sleep(300);
    return true;
  }

  async function setRequired(getCard, wanted) {
    var find = function () {
      var card = getCard();
      return card && (byLabel(L.required, card, '[role="checkbox"]')[0] || byLabel(L.required, card)[0]);
    };
    var cb = find();
    if (!cb) return;
    if ((cb.getAttribute('aria-checked') === 'true') !== wanted) {
      cb.click();
      await sleep(250);
    }
  }

  async function setMaxSelection(getCard, max) {
    var mores = byLabel(L.moreOptions, getCard());
    var more = mores.filter(isVisible)[0] || mores[0];
    if (!more) throw new Error('"더보기" 메뉴를 찾지 못했어요.');
    realClick(more);
    var findItem = function () {
      return Array.prototype.slice.call(document.querySelectorAll('[role="menuitemcheckbox"], [role="menuitem"]')).filter(function (e) {
        return isVisible(e) && e.innerText.indexOf(L.validation) !== -1;
      })[0];
    };
    var item = await waitFor(findItem, 3000);
    if (!item) throw new Error('"응답 확인" 메뉴를 찾지 못했어요.');
    await sleep(400);   // 메뉴가 열리는 동안에는 클릭이 먹히지 않을 수 있어요.

    // 켜질 때까지(체크 또는 설정칸이 나타날 때까지) 최대 4번 눌러 봅니다.
    var isOn = function () {
      var it = findItem();
      if (it && it.getAttribute('aria-checked') === 'true') return true;
      var card = getCard();
      return !!(card && byLabel(L.validationAction, card).filter(isVisible)[0]);
    };
    for (var t = 0; t < 4 && !isOn(); t++) {
      var target = findItem();
      if (!target) break;
      if (t % 2 === 0) realClick(target); else target.click();
      await waitFor(isOn, 1200, 100);
    }

    var getAction = function () {
      var card = getCard();
      var all = card ? byLabel(L.validationAction, card) : [];
      return all.filter(isVisible)[0] || null;
    };
    var action = await waitFor(getAction, 3000);
    if (!action) throw new Error('응답 확인 설정칸을 찾지 못했어요.');
    var picked = await pickFromListbox(getAction, L.maxCount);
    if (!picked) throw new Error('"최대 선택 개수" 를 고르지 못했어요.');
    await sleep(350);

    var num = byLabel(L.validationNumber, getCard(), 'input')[0];
    if (!num) throw new Error('개수 입력칸을 찾지 못했어요.');
    setText(num, String(max));
    await sleep(200);
    var err = byLabel(L.validationError, getCard(), 'input')[0];
    if (err) setText(err, '최대 ' + max + '개까지만 선택할 수 있어요.');
    await sleep(200);
  }

  async function fillQuestion(q, index, options) {
    var boxes = titleBoxes();
    var box;
    if (index === 0 && boxes.length === 1 && isBlankTitle(boxes[0].innerText)) {
      box = boxes[0];               // 새 폼에 기본으로 있는 빈 질문을 그대로 사용
      box.click();
      await sleep(300);
    } else {
      box = await addQuestion();
    }
    if (!cardOf(box)) throw new Error('질문 칸을 찾지 못했어요.');

    setText(box, q.title);
    // 제목에 "복수 선택" 같은 말이 있으면 구글폼이 잠시 뒤 스스로 유형을 바꿔요. 그게 끝나길 기다립니다.
    await sleep(1500);

    var getCard = makeCardFinder(q.title);
    if (!getCard()) throw new Error('입력한 질문 제목을 화면에서 찾지 못했어요. (' + q.title.slice(0, 20) + ')');

    await ensureType(getCard, q.type);

    if (q.type !== 'paragraph') {
      await fillOptions(getCard, q);
      if (q.other) await addOther(getCard);
    }
    // 엑셀에 O/X 로 적었으면 그대로, 비어 있으면 팝업의 '필수 응답 켜기' 설정(장문형 제외)을 따릅니다.
    var required = q.required === true || q.required === false
      ? q.required
      : !!options.required && q.type !== 'paragraph';
    await setRequired(getCard, required);
    if (q.type === 'checkbox' && q.max > 0) {
      await setMaxSelection(getCard, q.max);
    }
    await sleep(1200);   // 마지막 변경이 저장되도록 잠시 기다린 뒤 다음 질문으로 넘어갑니다.
  }

  async function fill(survey, options) {
    if (window.__jejuFormFillRunning) {
      alert('이미 입력하는 중이에요. 오른쪽 아래 상자에서 끝나거나 중단한 뒤 다시 시도해 주세요.');
      return;
    }
    window.__jejuFormFillRunning = true;
    try {
      await runFill(survey, options);
    } finally {
      window.__jejuFormFillRunning = false;
    }
  }

  function sameText(a, b) {
    return String(a || '').replace(/\s+/g, ' ').trim() === String(b || '').replace(/\s+/g, ' ').trim();
  }

  /**
   * 폼 제목과 설명을 넣습니다.
   * 설명은 넣은 직후에 다른 곳(문서 제목, 질문 추가 등)을 건드리면 저장되기 전에 이전 값으로 되돌아가요.
   * 그래서 ① 문서 제목을 먼저 바꾸고 ② 제목·설명을 넣은 뒤 ③ 포커스를 빼서 확정하고 ④ 저장될 때까지 기다린 다음
   * ⑤ 값이 그대로인지 확인해서, 사라졌으면 다시 넣습니다.
   */
  async function fillHeader(survey) {
    // ① 문서 제목 (드라이브에 보이는 파일 이름)
    var docTitle = byLabel(L.docTitle, document, 'input')[0];
    if (survey.title && docTitle && docTitle.value !== survey.title) {
      setText(docTitle, survey.title);
      docTitle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
      docTitle.blur();
      await sleep(1500);
    }

    var wanted = [survey.title, survey.description];
    for (var attempt = 0; attempt < 3; attempt++) {
      var changed = false;
      for (var i = 0; i < 2; i++) {
        if (!wanted[i]) continue;
        var box = headerBoxes()[i];
        if (!box || sameText(box.innerText, wanted[i])) continue;
        setText(box, wanted[i]);      // ② 제목·설명 입력
        changed = true;
        await sleep(300);
      }
      if (!changed) return;            // 이미 원하는 값이면 끝

      // ③ 포커스를 빼서 확정 → ④ 저장될 때까지 대기
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      await sleep(2000);

      // ⑤ 확인
      var head = headerBoxes();
      var ok = (!wanted[0] || sameText(head[0] && head[0].innerText, wanted[0])) &&
               (!wanted[1] || sameText(head[1] && head[1].innerText, wanted[1]));
      if (ok) return;
    }
    throw new Error('설문 제목·설명이 저장되지 않았어요. 잠시 뒤 다시 시도해 주세요.');
  }

  async function runFill(survey, options) {
    options = options || { required: true };
    cancelled = false;
    var ui = createOverlay();
    try {
      await ensureFocus(ui);
      if (!addQuestionButton()) {
        throw new Error('구글폼 편집 화면(한국어)이 아니에요. 주소 끝에 ?hl=ko 를 붙여 다시 열어 주세요.');
      }

      ui.progress('제목과 설명 입력 중…', 0);
      await fillHeader(survey);

      var n = survey.questions.length;
      for (var i = 0; i < n; i++) {
        checkCancel();
        var q = survey.questions[i];
        ui.progress('질문 입력 중 (' + (i + 1) + '/' + n + ')', i / n, q.title.slice(0, 40));
        await fillQuestion(q, i, options);
      }
      ui.finish('입력을 마쳤어요! (' + n + '문항)', '내용을 한 번 훑어보고 확인해 주세요.', false);
    } catch (e) {
      ui.finish('중간에 멈췄어요', e && e.message ? e.message : String(e), true);
    }
  }

  window.__jejuFormFill = fill;
})();

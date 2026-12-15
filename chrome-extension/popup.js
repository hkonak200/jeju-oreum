/* 팝업: 엑셀 양식을 내려받게 하고, 올린 파일(.xlsx / .md)을 읽어 미리 보여 준 뒤 구글폼 탭에 입력을 시작시킵니다. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var survey = null;

  var TYPE_NAME = { radio: '객관식', checkbox: '체크박스', paragraph: '장문형' };

  // 버전 표시
  try { $('version').textContent = 'v' + chrome.runtime.getManifest().version; } catch (e) { /* 미리보기용 */ }

  function setMsg(text, isError) {
    $('msg').textContent = text || '';
    $('msg').className = isError ? 'error' : '';
  }

  /* ---------- 양식 내려받기 ---------- */
  // 팝업 안에서도 확실히 저장되도록 파일을 받아 blob 으로 내려받게 합니다.
  Array.prototype.forEach.call(document.querySelectorAll('.downloads a'), function (a) {
    a.addEventListener('click', async function (e) {
      e.preventDefault();
      try {
        var res = await fetch(a.getAttribute('href'));
        if (!res.ok) throw new Error(res.status);
        var url = URL.createObjectURL(await res.blob());
        var tmp = document.createElement('a');
        tmp.href = url;
        tmp.download = a.getAttribute('download');
        document.body.appendChild(tmp);
        tmp.click();
        tmp.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
        setMsg('"' + a.getAttribute('download') + '" 을(를) 내려받았어요. 다운로드 폴더를 확인해 주세요.');
      } catch (err) {
        setMsg('양식을 내려받지 못했어요: ' + err.message, true);
      }
    });
  });

  /* ---------- 미리 보기 ---------- */
  function render(s) {
    $('summary').textContent = '「' + (s.title || '제목 없음') + '」 · 질문 ' + s.questions.length + '개';
    var ul = $('list');
    ul.textContent = '';
    s.questions.forEach(function (q) {
      var li = document.createElement('li');
      var tag = document.createElement('span');
      tag.className = 'tag ' + q.type;
      tag.textContent = TYPE_NAME[q.type] + (q.max ? ' 최대 ' + q.max : '');
      li.appendChild(tag);
      if (q.required === true) {
        var req = document.createElement('span');
        req.className = 'req';
        req.textContent = '* ';
        li.appendChild(req);
      }
      var count = q.type === 'paragraph' ? '' : ' (' + (q.choices.length + (q.other ? 1 : 0)) + '개 선택지' + (q.other ? ', 기타 포함' : '') + ')';
      li.appendChild(document.createTextNode(q.title + count));
      ul.appendChild(li);
    });
    $('preview').style.display = 'block';
  }

  function show(parsed, fileName) {
    if (!parsed.questions.length) {
      survey = null;
      $('preview').style.display = 'none';
      setMsg('질문을 찾지 못했어요. 양식의 [질문] 시트 2행부터 질문을 적었는지 확인해 주세요.', true);
      return;
    }
    survey = parsed;
    $('fileName').textContent = fileName;
    render(parsed);
    setMsg('');
  }

  function readAs(file, kind) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error('파일을 읽지 못했어요.')); };
      if (kind === 'buffer') reader.readAsArrayBuffer(file); else reader.readAsText(file, 'utf-8');
    });
  }

  async function loadFile(file) {
    if (!file) return;
    setMsg('파일을 읽는 중…');
    try {
      var name = file.name.toLowerCase();
      if (/\.xls$/.test(name)) throw new Error('옛 엑셀 형식(.xls)은 읽을 수 없어요. 엑셀에서 "다른 이름으로 저장 → .xlsx" 로 저장해 주세요.');
      if (/\.xlsx$/.test(name)) {
        show(await parseSurveyXlsx(await readAs(file, 'buffer')), file.name);
      } else {
        show(parseSurveyMarkdown(String(await readAs(file, 'text'))), file.name);
      }
    } catch (e) {
      survey = null;
      $('preview').style.display = 'none';
      setMsg(e.message, true);
    }
  }

  $('file').addEventListener('change', function (e) { loadFile(e.target.files[0]); e.target.value = ''; });

  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (t) {
    drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('over'); });
  });
  ['dragleave', 'drop'].forEach(function (t) {
    drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove('over'); });
  });
  drop.addEventListener('drop', function (e) { loadFile(e.dataTransfer.files[0]); });

  /* ---------- 입력 시작 ---------- */
  $('run').addEventListener('click', async function () {
    if (!survey) return;
    $('run').disabled = true;
    try {
      var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      var tab = tabs[0];
      if (!tab || !/^https:\/\/docs\.google\.com\/forms\/(u\/\d+\/)?d\/[^/]+\/edit/.test(tab.url || '')) {
        setMsg('구글폼 "편집" 화면(docs.google.com/forms/d/…/edit)을 연 탭에서 눌러 주세요.', true);
        $('run').disabled = false;
        return;
      }
      var options = { required: $('required').checked };
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      // 입력은 오래 걸리므로 끝나기를 기다리지 않고 시작만 시킵니다. (진행 상황은 폼 화면 오른쪽 아래에 표시)
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: function (s, o) { window.__jejuFormFill(s, o); return true; },
        args: [survey, options]
      });
      setMsg('입력을 시작했어요. 구글폼 화면 오른쪽 아래를 확인해 주세요.');
      setTimeout(function () { window.close(); }, 600);
    } catch (e) {
      setMsg('시작하지 못했어요: ' + e.message, true);
      $('run').disabled = false;
    }
  });
})();

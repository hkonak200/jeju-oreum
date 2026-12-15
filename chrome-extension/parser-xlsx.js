/**
 * 엑셀 양식(.xlsx)을 읽어 parseSurveyMarkdown 과 같은 구조로 바꿉니다.
 * 외부 라이브러리 없이 크롬 내장 기능(DecompressionStream, DOMParser)만 씁니다.
 *
 * 양식 (tools/template-data.json 참고)
 *   [설문 정보] 시트: A열 "설문 제목"/"설문 설명", B열 값
 *   [질문] 시트: 1행 머리글 → 질문 | 유형 | 필수 | 최대 선택 개수 | 기타 칸 | 선택지1 … 선택지N
 *
 * 결과: { title, description, questions: [{ title, choices, other, type, max, required }] }
 *   required: true(O) / false(X) / null(비어 있음 → 팝업 설정을 따름)
 */
(function (global) {
  'use strict';

  /* ---------- zip 읽기 ---------- */
  function u16(v, o) { return v.getUint16(o, true); }
  function u32(v, o) { return v.getUint32(o, true); }

  async function inflateRaw(bytes) {
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /** zip 안의 파일 목록을 { 이름: 읽기함수 } 로 돌려줍니다. */
  function readZip(buffer) {
    var v = new DataView(buffer);
    var bytes = new Uint8Array(buffer);
    var eocd = -1;
    for (var i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i--) {
      if (u32(v, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('엑셀(.xlsx) 파일이 아니거나 파일이 손상됐어요.');

    var count = u16(v, eocd + 10);
    var p = u32(v, eocd + 16);
    var dec = new TextDecoder('utf-8');
    var files = {};
    for (var n = 0; n < count; n++) {
      if (u32(v, p) !== 0x02014b50) throw new Error('엑셀 파일 구조를 읽지 못했어요.');
      var method = u16(v, p + 10);
      var csize = u32(v, p + 20);
      var nameLen = u16(v, p + 28);
      var extraLen = u16(v, p + 30);
      var commentLen = u16(v, p + 32);
      var local = u32(v, p + 42);
      var name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
      (function (method, csize, local) {
        files[name] = async function () {
          var start = local + 30 + u16(v, local + 26) + u16(v, local + 28);
          var raw = bytes.subarray(start, start + csize);
          if (method === 0) return raw;
          if (method === 8) return inflateRaw(raw);
          throw new Error('지원하지 않는 압축 방식이에요. (' + method + ')');
        };
      })(method, csize, local);
      p += 46 + nameLen + extraLen + commentLen;
    }
    return files;
  }

  async function readXml(files, path) {
    var f = files[path];
    if (!f) return null;
    var text = new TextDecoder('utf-8').decode(await f());
    return new DOMParser().parseFromString(text, 'application/xml');
  }

  /* ---------- 엑셀 XML 해석 ---------- */
  // 네임스페이스와 상관없이 태그 이름(접두사 제외)으로 찾습니다.
  function kids(el, tag) {
    return Array.prototype.filter.call(el.getElementsByTagName('*'), function (e) { return e.localName === tag; });
  }

  function textOf(el) {
    // <si> / <is> 안의 <t> 들을 이어 붙입니다. (서식이 섞인 글자 <r><t> 도 포함, 발음 표기 <rPh> 는 제외)
    return kids(el, 't').filter(function (t) {
      var p = t.parentNode;
      return !(p && p.localName === 'rPh');
    }).map(function (t) { return t.textContent; }).join('');
  }

  function colIndex(ref) {   // "C12" → 2
    var letters = String(ref).replace(/[^A-Z]/gi, '').toUpperCase();
    var n = 0;
    for (var i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n - 1;
  }

  /** 시트를 2차원 배열(문자열)로 읽습니다. */
  function sheetToRows(doc, shared) {
    var rows = [];
    kids(doc, 'row').forEach(function (rowEl, idx) {
      var r = parseInt(rowEl.getAttribute('r'), 10);
      var ri = isNaN(r) ? idx : r - 1;
      var row = rows[ri] = rows[ri] || [];
      var next = 0;
      kids(rowEl, 'c').forEach(function (c) {
        var ref = c.getAttribute('r');
        var ci = ref ? colIndex(ref) : next;
        next = ci + 1;
        var t = c.getAttribute('t');
        var vEl = kids(c, 'v')[0];
        var val = '';
        if (t === 's') val = shared[parseInt(vEl ? vEl.textContent : '-1', 10)] || '';
        else if (t === 'inlineStr') val = textOf(c);
        else if (t === 'b') val = vEl && vEl.textContent === '1' ? 'TRUE' : 'FALSE';
        else val = vEl ? vEl.textContent : '';
        row[ci] = String(val).trim();
      });
    });
    for (var i = 0; i < rows.length; i++) rows[i] = rows[i] || [];
    return rows;
  }

  async function readWorkbook(buffer) {
    var files = readZip(buffer);
    var wb = await readXml(files, 'xl/workbook.xml');
    if (!wb) throw new Error('엑셀(.xlsx) 파일이 아니에요. (.xls 옛 형식이면 엑셀에서 .xlsx 로 다시 저장해 주세요.)');
    var rels = await readXml(files, 'xl/_rels/workbook.xml.rels');
    var target = {};
    if (rels) kids(rels, 'Relationship').forEach(function (r) { target[r.getAttribute('Id')] = r.getAttribute('Target'); });

    var sst = await readXml(files, 'xl/sharedStrings.xml');
    var shared = sst ? kids(sst, 'si').map(textOf) : [];

    var sheets = [];
    for (var i = 0, list = kids(wb, 'sheet'); i < list.length; i++) {
      var s = list[i];
      var rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      var t = target[rid] || ('worksheets/sheet' + (i + 1) + '.xml');
      var path = t.charAt(0) === '/' ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
      var doc = await readXml(files, path);
      sheets.push({ name: s.getAttribute('name'), rows: doc ? sheetToRows(doc, shared) : [] });
    }
    return sheets;
  }

  /* ---------- 양식 → 설문 구조 ---------- */
  function norm(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }

  function yesNo(s) {
    var v = norm(s);
    if (!v) return null;
    if (/^(o|ㅇ|y|yes|예|네|true|필수|1|●|○|v|✔|✓)$/.test(v)) return true;
    if (/^(x|n|no|아니오|아니요|false|0|선택)$/.test(v)) return false;
    return null;
  }

  function typeOf(s, hasChoices, title) {
    var v = norm(s);
    if (/체크|복수|다중|checkbox/.test(v)) return 'checkbox';
    if (/장문|주관|서술|단답|paragraph|text/.test(v)) return 'paragraph';
    if (/객관|단일|라디오|radio/.test(v)) return 'radio';
    if (!hasChoices) return 'paragraph';
    return /복수|모두\s*(골라|선택)|최대\s*\d+\s*개|중복/.test(title || '') ? 'checkbox' : 'radio';
  }

  function findSheet(sheets, names) {
    for (var i = 0; i < sheets.length; i++) {
      if (names.indexOf(norm(sheets[i].name)) !== -1) return sheets[i];
    }
    return null;
  }

  /** 머리글 줄에서 "질문" 열이 있는 시트를 찾습니다. */
  function findQuestionSheet(sheets) {
    var byName = findSheet(sheets, ['질문', '문항', 'questions']);
    if (byName) return byName;
    for (var i = 0; i < sheets.length; i++) {
      var head = (sheets[i].rows[0] || []).map(norm);
      if (head.indexOf('질문') !== -1 || head.indexOf('문항') !== -1) return sheets[i];
    }
    return null;
  }

  function parseRows(sheets) {
    var qSheet = findQuestionSheet(sheets);
    if (!qSheet) throw new Error('[질문] 시트를 찾지 못했어요. 양식을 내려받아 그 파일에 적어 주세요.');

    var head = (qSheet.rows[0] || []).map(norm);
    var col = function (names) {
      for (var i = 0; i < head.length; i++) if (names.indexOf(head[i]) !== -1) return i;
      return -1;
    };
    var cQ = col(['질문', '문항', '질문내용']);
    var cType = col(['유형', '질문유형', '종류']);
    var cReq = col(['필수', '필수응답', '필수여부']);
    var cMax = col(['최대선택개수', '최대선택', '최대개수', '최대']);
    var cOther = col(['기타칸', '기타', '기타입력']);
    var cChoices = [];
    head.forEach(function (h, i) { if (/^(선택지|보기|옵션)\d*$/.test(h)) cChoices.push(i); });
    if (cQ < 0) throw new Error('[질문] 시트 1행에 "질문" 머리글이 없어요.');

    var questions = [];
    qSheet.rows.slice(1).forEach(function (row) {
      var title = (row[cQ] || '').trim();
      if (!title) return;
      var choices = [];
      var other = cOther >= 0 && yesNo(row[cOther]) === true;
      cChoices.forEach(function (i) {
        var c = (row[i] || '').trim();
        if (!c) return;
        if (/^기타(\s|\(|$)/.test(c)) { other = true; return; }   // 선택지 칸에 "기타" 를 적어도 기타 칸으로 처리
        choices.push(c);
      });
      var type = typeOf(cType >= 0 ? row[cType] : '', choices.length > 0 || other, title);
      if (type === 'paragraph') { choices = []; other = false; }
      if (type !== 'paragraph' && choices.length === 0) {
        throw new Error('"' + title.slice(0, 30) + '" 질문에 선택지가 없어요. 선택지를 적거나 유형을 장문형으로 바꿔 주세요.');
      }
      var max = 0;
      if (type === 'checkbox') {
        var m = parseInt(cMax >= 0 ? row[cMax] : '', 10);
        if (!m) { var t = title.match(/최대\s*(\d+)\s*개/); m = t ? parseInt(t[1], 10) : 0; }
        max = m > 0 ? m : 0;
      }
      questions.push({
        title: title,
        choices: choices,
        other: other,
        type: type,
        max: max,
        required: cReq >= 0 ? yesNo(row[cReq]) : null
      });
    });

    var info = findSheet(sheets, ['설문정보', '기본정보', '정보', 'info']);
    var title = '', description = '';
    if (info) {
      info.rows.forEach(function (row) {
        var k = norm(row[0]);
        if (/제목/.test(k)) title = (row[1] || '').trim();
        else if (/설명/.test(k)) description = (row[1] || '').trim();
      });
    }
    // 양식에 들어 있던 안내 문구를 그대로 두었으면 비웁니다.
    if (/^여기에/.test(title)) title = '';
    if (/^여기에/.test(description)) description = '';

    return { title: title, description: description, questions: questions };
  }

  async function parseSurveyXlsx(arrayBuffer) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('이 브라우저는 엑셀 읽기를 지원하지 않아요. 크롬을 최신 버전으로 업데이트해 주세요.');
    }
    return parseRows(await readWorkbook(arrayBuffer));
  }

  global.parseSurveyXlsx = parseSurveyXlsx;
})(typeof window !== 'undefined' ? window : this);

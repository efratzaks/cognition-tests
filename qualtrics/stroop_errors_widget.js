/* סטרופ – דף ניקוד אינטראקטיבי בתוך טופס הבודקת (שאלה stroop_err, Text Entry Form עם 6 שדות).
   תא בלי סימן = נכון · לחיצה = X טעות · לחיצה שנייה = ✓ תיקון עצמי · שלישית = מחיקה.
   הקוד ממלא בעצמו את 6 השדות (מספר הטעויות בכל מסך). מסך שסומן "לא הועבר" נשאר ריק.
   לחזרה לגרסה הקודמת (שדות רגילים + דף ניקוד נפרד): מוחקים את ה-JavaScript של השאלה. */
Qualtrics.SurveyEngine.addOnReady(function () {
  var q = this, box = q.getQuestionContainer();
  var S = [{"key":"Cn1","slide":6,"rows":[["ירוק","אדום","כחול","ירוק","אדום","ירוק"],["אדום","כחול","אדום","אדום","כחול","כחול"],["כחול","אדום","ירוק","כחול","אדום","ירוק"],["כחול","כחול","אדום","אדום","כחול","ירוק"],["ירוק","ירוק","ירוק","ירוק","ירוק","כחול"],["אדום","כחול","אדום","ירוק","כחול","אדום"]]},{"key":"Cn2","slide":10,"rows":[["אדום","כחול","ירוק","ירוק","אדום","ירוק"],["ירוק","אדום","כחול","אדום","ירוק","אדום"],["כחול","כחול","אדום","ירוק","אדום","כחול"],["ירוק","ירוק","כחול","כחול","ירוק","אדום"],["אדום","כחול","ירוק","ירוק","כחול","ירוק"],["כחול","אדום","כחול","אדום","אדום","כחול"]]},{"key":"Ci1","slide":21,"rows":[["כחול|אדום","אדום|כחול","כחול|אדום","כחול|אדום","אדום|ירוק","ירוק|כחול"],["אדום|ירוק","ירוק|אדום","ירוק|כחול","אדום|ירוק","כחול|ירוק","אדום|ירוק"],["ירוק|כחול","כחול|ירוק","כחול|ירוק","ירוק|אדום","אדום|כחול","כחול|אדום"],["כחול|אדום","כחול|אדום","אדום|כחול","אדום|ירוק","ירוק|אדום","אדום|כחול"],["אדום|כחול","אדום|ירוק","ירוק|כחול","ירוק|אדום","כחול|ירוק","ירוק|אדום"],["ירוק|כחול","ירוק|אדום","כחול|ירוק","אדום|כחול","ירוק|כחול","כחול|ירוק"]]},{"key":"Ci2","slide":25,"rows":[["ירוק|כחול","אדום|כחול","ירוק|כחול","ירוק|אדום","אדום|ירוק","אדום|כחול"],["כחול|אדום","כחול|אדום","אדום|ירוק","אדום|ירוק","ירוק|כחול","ירוק|אדום"],["אדום|ירוק","ירוק|כחול","כחול|ירוק","כחול|אדום","כחול|אדום","כחול|ירוק"],["ירוק|אדום","כחול|ירוק","ירוק|אדום","ירוק|אדום","אדום|כחול","ירוק|אדום"],["אדום|כחול","כחול|אדום","אדום|ירוק","אדום|כחול","אדום|ירוק","ירוק|כחול"],["כחול|ירוק","אדום|כחול","ירוק|כחול","כחול|ירוק","כחול|אדום","כחול|ירוק"]]},{"key":"Rn1","slide":36,"rows":[["שתים","ארבע","שתים","שלוש","שלוש","שתים"],["ארבע","שתים","ארבע","ארבע","שתים","שלוש"],["שתים","שלוש","שתים","ארבע","ארבע","ארבע"],["שלוש","שתים","שלוש","שתים","שתים","שלוש"],["ארבע","שתים","שלוש","ארבע","שלוש","ארבע"],["שלוש","ארבע","ארבע","שלוש","שתים","שלוש"]]},{"key":"Rn2","slide":40,"rows":[["שתים","ארבע","ארבע","ארבע","שתים","שלוש"],["ארבע","שתים","שלוש","ארבע","שתים","ארבע"],["ארבע","שלוש","שתים","שלוש","שלוש","שתים"],["שתים","שתים","ארבע","שתים","שתים","שתים"],["שלוש","שלוש","שלוש","ארבע","שתים","ארבע"],["ארבע","שלוש","ארבע","שלוש","שלוש","שלוש"]]}];
  var NAMES = { Cn: 'צבעים (XXXXX)', Ci: 'מילים בצבע לא תואם', Rn: 'קריאת מילים' };
  var KEY = 'efratlab_stroop_' + '${e://Field/ResponseID}';
  var st; try { st = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
  st.m = st.m || {}; st.na = st.na || {};

  var css = document.createElement('style');
  css.textContent =
    '.stw{direction:rtl;font-family:Arial,sans-serif;margin-top:8px}' +
    '.stw .help{background:#dff1fb;border:1px solid #8cc7e6;border-radius:6px;padding:6px 10px;font-size:14px;line-height:1.5;margin-bottom:10px}' +
    '.stw .scr{margin-bottom:16px}.stw .cap{font-size:15px;margin:4px 0;display:flex;gap:14px;align-items:center;flex-wrap:wrap}' +
    '.stw .cap label{font-size:13px;color:#555;cursor:pointer}' +
    '.stw table{border-collapse:collapse;width:100%;user-select:none}' +
    '.stw th,.stw td{border:1px solid #888;text-align:center;font-size:15px;padding:2px;height:34px}' +
    '.stw th{background:#eee;font-size:11px;height:auto}' +
    '.stw td{cursor:pointer;position:relative}.stw td:hover{background:#f3f6ff}' +
    '.stw .w{font-size:10px;color:#888}' +
    '.stw td.err{background:#fde2e2}.stw td.cor{background:#e3f6e3}' +
    '.stw td::after{position:absolute;top:1px;left:4px;font-size:14px;font-weight:bold}' +
    '.stw td.err::after{content:"X";color:#b00020}.stw td.cor::after{content:"✓";color:#1b7a1b}' +
    '.stw .na table{opacity:.35;pointer-events:none}' +
    '.stw .sum{border-collapse:collapse;margin:4px 0 12px}.stw .sum td,.stw .sum th{cursor:default;height:auto;padding:3px 10px}';
  box.appendChild(css);

  var w = document.createElement('div'); w.className = 'stw';
  var html = '<div class="help"><b>תא בלי סימן = תשובה נכונה.</b> לחיצה אחת על תא = <b style="color:#b00020">X</b> טעות (כולל קריאת המילה ב-Ci) · ' +
    'לחיצה שנייה = <b style="color:#1b7a1b">✓</b> המשתתף תיקן את עצמו · לחיצה שלישית = מחיקה. טור 1 = הטור הימני; קוראים מלמעלה למטה. ' +
    'מספר הטעויות בכל מסך נרשם לבד. מסך שלא הועבר – מסמנים "לא הועבר".</div><table class="sum"></table>';
  S.forEach(function (s) {
    var cid = s.key.slice(0, 2), n = s.key.slice(2);
    html += '<div class="scr" data-k="' + s.key + '"><div class="cap"><b>' + NAMES[cid] + ' – מסך ' + n + '</b>' +
      '<span>טעויות: <b data-c="err">0</b> · תיקונים: <b data-c="cor">0</b></span>' +
      '<label><input type="checkbox" class="na-box"> לא הועבר</label></div><table><tr>';
    for (var c = 0; c < s.rows[0].length; c++) html += '<th>טור ' + (c + 1) + '</th>';
    html += '</tr>';
    s.rows.forEach(function (r, ri) {
      html += '<tr>' + r.map(function (cell, ci) {
        var p = cell.split('|');
        return '<td data-cell="' + ri + '_' + ci + '">' + p[0] + (p[1] ? '<div class="w">' + p[1] + '</div>' : '') + '</td>';
      }).join('') + '</tr>';
    });
    html += '</table></div>';
  });
  w.innerHTML = html;
  box.appendChild(w);

  /* מסתירים את 6 השדות המקוריים – הם נשארים רק לשמירת הנתונים */
  var hide = document.createElement('style'), sel = '[id="' + box.id + '"]';
  hide.textContent = sel + ' .question-content,' + sel + ' .ChoiceStructure{display:none!important}';
  box.appendChild(hide);

  var fields = box.querySelectorAll('.question-content input[type=text], .question-content textarea, .ChoiceStructure input[type=text], .ChoiceStructure textarea');
  var choices = q.getChoices();
  function setField(i, val) {
    var el = fields[i];
    if (el && el.value !== val) {
      var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    try { q.setChoiceValue(choices[i], val); } catch (e) {}
  }

  function update() {
    var sum = '<tr><th></th>' + S.map(function (s) { return '<th dir="ltr">' + s.key + '</th>'; }).join('') + '</tr>', re = '', rc = '';
    S.forEach(function (s, i) {
      var b = w.querySelector('.scr[data-k="' + s.key + '"]'), na = !!st.na[s.key];
      var e = b.querySelectorAll('td.err').length, c = b.querySelectorAll('td.cor').length;
      b.querySelector('[data-c="err"]').textContent = e; b.querySelector('[data-c="cor"]').textContent = c;
      b.classList.toggle('na', na); b.querySelector('.na-box').checked = na;
      re += '<td>' + (na ? '—' : e) + '</td>'; rc += '<td>' + (na ? '—' : c) + '</td>';
      setField(i, na ? '' : String(e));
    });
    w.querySelector('.sum').innerHTML = sum + '<tr><th>טעויות</th>' + re + '</tr><tr><th>תיקונים</th>' + rc + '</tr>';
    try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
  }
  /* שחזור סימונים (אחרי חזרה לעמוד) */
  Object.keys(st.m).forEach(function (k) {
    var p = k.split('#'), td = w.querySelector('.scr[data-k="' + p[0] + '"] td[data-cell="' + p[1] + '"]');
    if (td) td.className = st.m[k];
  });
  w.addEventListener('click', function (e) {
    var td = e.target.closest('td[data-cell]');
    if (td) {
      var k = td.closest('.scr').dataset.k + '#' + td.dataset.cell;
      var next = td.classList.contains('err') ? 'cor' : td.classList.contains('cor') ? '' : 'err';
      td.className = next; if (next) st.m[k] = next; else delete st.m[k];
      update(); return;
    }
    var nb = e.target.closest('.na-box');
    if (nb) { st.na[nb.closest('.scr').dataset.k] = nb.checked; update(); }
  });
  update();
});

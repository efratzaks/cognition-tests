/* WHOTO חלק א׳ – מודבק ב-JavaScript של השאלה WHOTO_rel (Form field עם 6 שדות).
   השמות נשמרים רק בדפדפן של המשתתף (sessionStorage) ולא נשלחים ל-Qualtrics.
   בשדות נשמר רק סוג הקשר לכל שאלה. */
Qualtrics.SurveyEngine.addOnReady(function () {
  var q = this, box = q.getQuestionContainer();
  var ITEMS = ['מיהו האדם שאיתו הכי סביר שתבלה/י את זמנך?', 'ממי אינך אוהב/ת להימצא רחוק?',
    'למי תרצה/י לפנות כאשר את/ה חש/ה מדוכדך/ת או מודאג/ת?', 'על עצתו/ה של מי את/ה סומך/ת?',
    'למי תרצה/י לספר ראשון/ה על הצלחה או על דבר טוב שקרה לך?', 'על מי את/ה יכול/ה לסמוך תמיד?'];
  var REL = ['בן/בת זוג', 'ילד/ה', 'נכד/ה', 'הורה', 'אח/ות', 'חבר/ה', 'מטפל/ת', 'אחר (פרט/י)'];
  var KEY = 'efratlab_whoto_' + '${e://Field/ResponseID}';
  var st; try { st = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
  st.names = st.names || []; st.rel = st.rel || []; st.other = st.other || [];
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  var css = document.createElement('style');
  css.textContent = '.wh{direction:rtl;font-family:Arial,sans-serif}.wh .it{border:1px solid #ccc;border-radius:8px;padding:10px 12px;margin:10px 0;background:#fafafa}' +
    '.wh .qq{font-size:1.15em;font-weight:bold;margin-bottom:8px}.wh .row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}' +
    '.wh label{font-size:.95em;color:#444}.wh input[type=text],.wh select{font-size:1.05em;padding:6px 8px;border:1px solid #999;border-radius:6px;min-width:190px}' +
    '.wh .note{font-size:.9em;color:#555;margin-top:6px}';
  box.appendChild(css);
  var hide = document.createElement('style'), sel = '[id="' + box.id + '"]';
  hide.textContent = sel + ' .question-content,' + sel + ' .ChoiceStructure{display:none!important}';
  box.appendChild(hide);

  var w = document.createElement('div'); w.className = 'wh';
  w.innerHTML = ITEMS.map(function (t, i) {
    return '<div class="it"><div class="qq">שאלה ' + (i + 1) + ': ' + t + '</div><div class="row">' +
      '<label>שם פרטי או כינוי: <input type="text" autocomplete="off" data-n="' + i + '"></label>' +
      '<label>סוג הקשר: <select data-r="' + i + '"><option value="">בחר/י</option>' +
      REL.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</select></label>' +
      '<label class="oth" style="display:none">פרט/י: <input type="text" autocomplete="off" data-o="' + i + '"></label>' +
      '</div></div>';
  }).join('') + '<div class="note">השמות שתכתוב/י לא נשמרים במחקר. הם מוצגים רק כדי שתוכל/י לבחור אדם בשאלה הבאה.</div>';
  box.appendChild(w);

  var fields = box.querySelectorAll('.question-content input[type=text], .question-content textarea, .ChoiceStructure input[type=text], .ChoiceStructure textarea');
  function setField(i, val) {
    var el = fields[i]; if (!el || el.value === val) return;
    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, val);
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function sync(i) {
    var r = st.rel[i] || '', o = (st.other[i] || '').trim();
    w.querySelectorAll('.oth')[i].style.display = r === 'אחר (פרט/י)' ? '' : 'none';
    setField(i, r === 'אחר (פרט/י)' ? 'אחר: ' + o : r);
    save();
  }
  ITEMS.forEach(function (t, i) {
    var n = w.querySelector('[data-n="' + i + '"]'), r = w.querySelector('[data-r="' + i + '"]'), o = w.querySelector('[data-o="' + i + '"]');
    n.value = st.names[i] || ''; r.value = st.rel[i] || ''; o.value = st.other[i] || '';
    n.addEventListener('input', function () { st.names[i] = n.value; save(); });
    r.addEventListener('change', function () { st.rel[i] = r.value; sync(i); });
    o.addEventListener('input', function () { st.other[i] = o.value; sync(i); });
    sync(i);
  });
});

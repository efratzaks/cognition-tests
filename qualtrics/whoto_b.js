/* WHOTO חלק ב׳ – מודבק ב-JavaScript של השאלה WHOTO_pick (Form field עם 3 שדות:
   attachment_figure, attachment_relationship, attachment_items).
   מציג רשימה ייחודית של האנשים מחלק א׳ (בלי כפילויות). בנתונים נשמר קוד אנונימי (P1, P2...), לא השם. */
Qualtrics.SurveyEngine.addOnReady(function () {
  var q = this, box = q.getQuestionContainer();
  var KEY = 'efratlab_whoto_' + '${e://Field/ResponseID}';
  var st; try { st = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
  var names = st.names || [], rel = st.rel || [], other = st.other || [];
  function relLabel(i) { var r = rel[i] || ''; return r === 'אחר (פרט/י)' ? 'אחר: ' + (other[i] || '').trim() : r; }
  var people = [], idx = {};
  names.forEach(function (n, i) {
    n = (n || '').trim(); if (!n) return;
    var k = n.toLowerCase().replace(/\s+/g, ' ');
    if (!(k in idx)) { idx[k] = people.length; people.push({ name: n, rel: '', items: [] }); }
    var p = people[idx[k]]; p.items.push(i + 1); if (!p.rel && relLabel(i)) p.rel = relLabel(i);
  });

  var css = document.createElement('style');
  css.textContent = '.wp{direction:rtl;font-family:Arial,sans-serif;margin-top:8px}.wp label{display:block;font-size:1.15em;padding:10px 12px;margin:8px 0;border:1px solid #ccc;border-radius:8px;cursor:pointer;background:#fafafa}' +
    '.wp label.on{border-color:#1a5fb4;background:#e8f0fb}.wp input{margin-left:10px;transform:scale(1.3)}.wp .none{font-size:1.1em;padding:10px;background:#fff6d6;border-radius:8px}';
  box.appendChild(css);
  var hide = document.createElement('style'), sel = '[id="' + box.id + '"]';
  hide.textContent = sel + ' .question-content,' + sel + ' .ChoiceStructure{display:none!important}';
  box.appendChild(hide);
  var fields = box.querySelectorAll('.question-content input[type=text], .question-content textarea, .ChoiceStructure input[type=text], .ChoiceStructure textarea');
  function setField(i, val) {
    var el = fields[i]; if (!el || el.value === val) return;
    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, val);
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  var w = document.createElement('div'); w.className = 'wp';
  if (!people.length) {
    w.innerHTML = '<div class="none">לא ציינת אנשים בשאלות הקודמות. בשאלון הבא, אנא חשוב/חשבי על האדם הקרוב אליך ביותר.</div>';
    st.chosen = ''; setField(0, 'none'); setField(1, ''); setField(2, '');
  } else {
    w.innerHTML = people.map(function (p, j) {
      return '<label><input type="radio" name="whopick" value="' + j + '">' + p.name.replace(/</g, '&lt;') + (p.rel ? ' (' + p.rel + ')' : '') + '</label>';
    }).join('');
    w.addEventListener('change', function (e) {
      var j = +e.target.value, p = people[j];
      Array.prototype.forEach.call(w.querySelectorAll('label'), function (l, k) { l.classList.toggle('on', k === j); });
      st.chosen = p.name; st.chosenRel = p.rel;
      setField(0, 'P' + (j + 1)); setField(1, p.rel); setField(2, p.items.join(','));
      try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e2) {}
    });
    var prev = people.findIndex(function (p) { return p.name === st.chosen; });
    if (prev >= 0) { var r = w.querySelectorAll('input')[prev]; r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  box.appendChild(w);
});

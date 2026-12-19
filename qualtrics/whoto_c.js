/* ECR-RS – מודבק ב-JavaScript של שתי שאלות ECR-RS. מציג למשתתף את האדם שבחר בחלק ב׳ (מהדפדפן, לא מהנתונים). */
Qualtrics.SurveyEngine.addOnReady(function () {
  var box = this.getQuestionContainer();
  var st; try { st = JSON.parse(sessionStorage.getItem('efratlab_whoto_' + '${e://Field/ResponseID}')) || {}; } catch (e) { st = {}; }
  var d = document.createElement('div');
  d.style.cssText = 'direction:rtl;font-size:1.15em;padding:8px 12px;margin:4px 0 10px;background:#e8f0fb;border-radius:8px';
  d.innerHTML = st.chosen ? 'האדם שבחרת: <b>' + String(st.chosen).replace(/</g, '&lt;') + (st.chosenRel ? ' (' + st.chosenRel + ')' : '') + '</b>'
    : 'אנא חשוב/חשבי על <b>האדם הקרוב אליך ביותר</b>.';
  var t = box.querySelector('.question-display, .QuestionText');
  if (t && t.parentNode) t.parentNode.insertBefore(d, t.nextSibling); else box.insertBefore(d, box.firstChild);
});

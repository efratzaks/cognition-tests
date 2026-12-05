/* ===== להדביק ב-JavaScript של השאלה (Add JavaScript), להחליף את כל מה שיש שם =====
   לשנות רק את השורה הבאה: 'stroop' / 'nback2' / 'gonogo' – לפי המשימה שבעמוד הזה. */
var TASK = '__TASK__';

Qualtrics.SurveyEngine.addOnload(function () {
  var q = this, done = false;
  try { q.hideNextButton(); } catch (e) {}
  /* קוולטריקס מוחק את allow="fullscreen" מה-iframe; מחזירים אותו כדי שהמשימה תוכל לעבור למסך מלא */
  try { var fr = q.getQuestionContainer().querySelector('iframe'); if (fr && fr.getAttribute('allow') !== 'fullscreen') { fr.setAttribute('allow', 'fullscreen'); fr.src = fr.src; } } catch (e) {}

  function save(k, v) {
    v = (v === null || v === undefined) ? '' : String(v);
    /* בפריסה Simple נשמר בשם __js_<שם>; בפריסות האחרות בשם עצמו. קוראים לשתיהן ליתר ביטחון. */
    try { if (Qualtrics.SurveyEngine.setJSEmbeddedData) Qualtrics.SurveyEngine.setJSEmbeddedData(k, v); } catch (e) {}
    try { if (Qualtrics.SurveyEngine.setEmbeddedData) Qualtrics.SurveyEngine.setEmbeddedData(k, v); } catch (e) {}
  }

  function onMsg(e) {
    var d = e.data;
    if (done || !d || d.source !== 'efratlab' || d.task !== TASK) return;
    done = true;
    for (var k in d.fields) if (Object.prototype.hasOwnProperty.call(d.fields, k)) save(k, d.fields[k]);
    window.removeEventListener('message', onMsg);
    setTimeout(function () { try { q.clickNextButton(); } catch (e) { try { q.showNextButton(); } catch (e2) {} } }, 400);
  }
  window.addEventListener('message', onMsg);
  Qualtrics.SurveyEngine.addOnUnload(function () { window.removeEventListener('message', onMsg); });
});

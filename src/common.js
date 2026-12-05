/* ===================== קוד משותף לכל המשימות =====================
   המשימות רצות בשני מצבים:
   1. בתוך JATOS (למשל MindProbe): הנתונים נשלחים לשרת, והמעבר בין המשימות נעשה דרך JATOS.
   2. כקבצים במחשב (לבדיקה או למעבדה): הנתונים יורדים כקובץ CSV לתיקיית ההורדות. */

/* ----- הגדרות המחקר ----- */
const STUDY = {
  /* קישור לשאלונים בקוולטריקס (חלק 2). הקוד מתווסף לקישור אוטומטית: ...?code=4567DC
     אם נשאר ריק – המשתתף מתבקש לחכות לקישור מהבודקת. */
  questionnairesUrl: ''
};

const STEPS = [
  { id: 'consent', label: 'טופס הסכמה' },
  { id: 'digits', label: 'משימת זכירת מספרים, עם הבודקת בזום' },
  { id: 'stroop', label: 'משימת צבעים ומילים', file: 'stroop.html' },
  { id: 'nback2', label: 'משימת ספרות', file: 'nback2.html' },
  { id: 'gonogo', label: 'משימת אותיות', file: 'gonogo.html' },
  { id: 'questionnaires', label: 'שאלונים' }
];

const LAB_PREFIX = 'efratlab_v2_';
const CODE_RE = /^\d{4}[A-Z]{2}$/;
const CONTINUE = 'לחצו על מקש הרווח כדי להמשיך';
const $ = s => document.querySelector(s);

/* מוטמע בתוך סקר קוולטריקס (iframe): התוצאות נשלחות לעמוד הקוולטריקס ונשמרות כ-Embedded Data */
const EMBED = (() => { try { return window.parent !== window; } catch (e) { return true; } })();
const FIELD_PREFIX = { stroop: 'stroop_', nback2: 'nb_', gonogo: 'gng_' };

function inJatos() { return typeof window.jatos !== 'undefined' && /^https?:$/.test(location.protocol); }
function whenReady(cb) { if (inJatos()) jatos.onLoad(cb); else cb(); }

function show(html, bodyClass) {
  document.body.className = bodyClass || '';
  document.getElementById('screen').innerHTML = html;
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

/* מחולל מספרים אקראיים עם "זרע" קבוע: כל המשתתפים מקבלים בדיוק אותם רצפים */
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rnd) {
  rnd = rnd || Math.random;
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* ---------- מקלדת: לפי מיקום המקש (e.code), כך שזה עובד גם כשהמקלדת בעברית ---------- */
let onKey = null;
document.addEventListener('keydown', e => {
  const inInput = e.target && e.target.tagName === 'INPUT';
  if (!inInput && ['Space', 'Enter', 'Escape', 'Backspace', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (onKey) onKey(e);
});
/* מחכה למקש. minMs: לחיצות בזמן הזה לא נקלטות (כדי שלא ידלגו על מסך בטעות). */
function waitKey(codes, minMs) {
  const t0 = performance.now();
  return new Promise(res => {
    onKey = e => {
      if (e.target && e.target.tagName === 'INPUT') return;
      if (performance.now() - t0 < (minMs || 0)) return;
      if (codes.includes(e.code)) { onKey = null; enterFullscreen(); res(e.code); }
    };
  });
}
/* מסך טקסט למשתתף: ממשיכים במקש הרווח */
function textScreen(html, hint, minMs) {
  show(`<div class="panel instr">${html}</div><div class="hint">${hint || CONTINUE}</div>`);
  return waitKey(['Space'], minMs === undefined ? 800 : minMs);
}

/* ---------- מסך מלא ---------- */
let fullscreenExits = 0;
function enterFullscreen() {
  const d = document.documentElement;
  if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen().catch(() => {});
}
function exitFullscreen() {
  if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) fullscreenExits++; });

/* ---------- שמירת נתונים ---------- */
const META_COLS = ['mode', 'screen_w', 'screen_h', 'window_w', 'window_h', 'user_agent'];
const Session = {
  task: null, code: null, key: null, rows: [], cols: [], startedAt: null, t0: 0, meta: {},
  complete: false, downloaded: false,
  start(task, code, cols) {
    const now = new Date();
    Object.assign(this, { task, code, cols: cols.concat(META_COLS), rows: [], complete: false, downloaded: false,
      startedAt: now.toISOString(), t0: performance.now(),
      key: LAB_PREFIX + task + '_' + code + '_' + now.getTime(),
      meta: { mode: inJatos() ? 'jatos' : 'local', screen_w: screen.width, screen_h: screen.height,
        window_w: innerWidth, window_h: innerHeight, user_agent: navigator.userAgent } });
    this.save();
  },
  add(row) {
    const full = Object.assign({ code: this.code, task: this.task, session_start: this.startedAt }, row, this.meta);
    this.rows.push(full); this.save(); return this.rows.length - 1;
  },
  update(i, fields) { Object.assign(this.rows[i], fields); this.save(); },
  csv() { return toCSV(this.cols, this.rows); },
  finish() { this.complete = true; this.save(); },
  /* במצב מקומי: גיבוי בדפדפן אחרי כל צעד. ב-JATOS לא שומרים כלום על מחשב המשתתף. */
  save() {
    if (inJatos() || EMBED) return;
    try {
      localStorage.setItem(this.key, JSON.stringify({ task: this.task, code: this.code, startedAt: this.startedAt,
        cols: this.cols, rows: this.rows, complete: this.complete, downloaded: this.downloaded }));
    } catch (e) { console.warn('save failed', e); }
  },
  /* שליחה לשרת (JATOS) – אחרי כל בלוק ובסוף. כל שליחה מחליפה את הקודמת בגרסה המלאה. */
  async flush() {
    if (!inJatos()) return;
    try { await jatos.submitResultData(this.csv().replace(/^﻿/, '')); }
    catch (e) { console.warn('submit failed', e); }
  },
  download() {
    downloadCSV(fileName(this.code, this.task, this.startedAt, this.complete), this.cols, this.rows);
    this.downloaded = true; this.save();
  }
};
function fileName(code, task, iso, complete) {
  const d = new Date(iso), p = n => String(n).padStart(2, '0');
  const stamp = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes());
  return code + '_' + task + '_' + stamp + (complete ? '' : '_PARTIAL') + '.csv';
}
function toCSV(cols, rows) {
  const q = v => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  /* BOM בהתחלה: כך אקסל פותח עברית נכון */
  return '﻿' + [cols.join(','), ...rows.map(r => cols.map(c => q(r[c])).join(','))].join('\r\n');
}
function downloadCSV(name, cols, rows) {
  const blob = new Blob([toCSV(cols, rows)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* נתונים שלא הורדו (מצב מקומי בלבד, למשל אם הדפדפן נסגר באמצע) */
function pendingSessions(task) {
  const out = [];
  if (inJatos() || EMBED) return out;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k.startsWith(LAB_PREFIX + task + '_')) continue;
      const d = JSON.parse(localStorage.getItem(k));
      if (d && !d.downloaded && d.rows && d.rows.length) out.push({ key: k, ...d });
    }
  } catch (e) {}
  return out.sort((a, b) => a.startedAt < b.startedAt ? -1 : 1);
}
function recoveryHTML(task) {
  const list = pendingSessions(task);
  if (!list.length) return '';
  return '<div class="recover"><b>לבודקת:</b> נמצאו במחשב נתונים שלא הורדו:' +
    list.map((s, i) => `<div>קוד <bdi dir="ltr">${esc(s.code)}</bdi> · <bdi dir="ltr">${new Date(s.startedAt).toLocaleString('he-IL')}</bdi> · ${s.rows.length} שורות · ${s.complete ? 'הושלם' : '<span style="color:#f87171">לא הושלם</span>'}
      <button data-dl="${i}">הורדה</button><button class="sec" data-del="${i}">מחיקה</button></div>`).join('') + '</div>';
}
function wireRecovery(task) {
  const list = pendingSessions(task);
  document.querySelectorAll('[data-dl]').forEach(b => b.onclick = () => {
    const s = list[+b.dataset.dl];
    downloadCSV(fileName(s.code, s.task, s.startedAt, s.complete), s.cols, s.rows);
    s.downloaded = true; const { key, ...rest } = s;
    try { localStorage.setItem(key, JSON.stringify(rest)); } catch (e) {}
    b.textContent = 'הורד ✓'; b.disabled = true;
  });
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const s = list[+b.dataset.del];
    if (confirm('למחוק לצמיתות את הנתונים של ' + s.code + '? כדאי להוריד קודם.')) {
      localStorage.removeItem(s.key); b.parentElement.remove();
    }
  });
}

/* ---------- קוד המשתתף ---------- */
function codeFromURL() {
  const c = (new URLSearchParams(location.search).get('code') || '').toUpperCase();
  return CODE_RE.test(c) ? c : null;
}
/* הקוד שכבר הוזן בתחילת המפגש (ב-JATOS נשמר בנתוני המפגש, במצב מקומי עובר בקישור) */
function sessionCode() {
  if (inJatos() && jatos.studySessionData && CODE_RE.test(jatos.studySessionData.code || '')) return jatos.studySessionData.code;
  return codeFromURL();
}
async function rememberCode(code) {
  if (!inJatos()) return;
  try {
    const d = Object.assign({}, jatos.studySessionData || {}, { code });
    if (jatos.setStudySessionData) await jatos.setStudySessionData(d);
    else jatos.studySessionData.code = code;
  } catch (e) { jatos.studySessionData.code = code; }
}
/* המשתתף מקליד את הקוד בעצמו, ואז מאשר אותו */
function askCode(task, title) {
  const pre = codeFromURL();
  return new Promise(res => {
    const form = (d, l, err) => {
      show(`<div class="panel">
        ${title ? `<h1>${title}</h1>` : ''}
        ${recoveryHTML(task)}
        <h2>הקוד האישי שלכם</h2>
        <p class="lead">הקוד בנוי מ-4 הספרות האחרונות של תעודת הזהות, ומראשי התיבות של השם שלכם באותיות באנגלית.</p>
        <div class="code-row">
          <label>4 הספרות האחרונות<br>של תעודת הזהות<br><input id="cd" maxlength="4" inputmode="numeric" autocomplete="off" value="${esc(d)}"></label>
          <label>ראשי התיבות באנגלית:<br>קודם שם פרטי, אחר כך שם משפחה<br><input id="cl" maxlength="2" autocomplete="off" value="${esc(l)}"></label>
        </div>
        <p class="lead small">למשל: דנה כהן, שתעודת הזהות שלה מסתיימת בספרות <bdi dir="ltr">4567</bdi>, מקלידה <bdi dir="ltr">4567</bdi> ובשדה השני <bdi dir="ltr">DC</bdi>.</p>
        <div id="cerr" class="err">${err || ''}</div>
        <button id="cgo">המשך</button>
      </div>`);
      wireRecovery(task);
      const cd = $('#cd'), cl = $('#cl');
      /* באותיות: מקבלים את האות לפי מיקום המקש, גם אם המקלדת על עברית */
      cl.addEventListener('keydown', e => {
        const m = /^Key([A-Z])$/.exec(e.code);
        if (m && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (cl.value.length < 2) cl.value += m[1]; }
        else if (e.key === 'Enter') go();
      });
      cd.addEventListener('keydown', e => { if (e.key === 'Enter') cl.focus(); });
      cd.addEventListener('input', () => { cd.value = cd.value.replace(/\D/g, ''); if (cd.value.length === 4) cl.focus(); });
      onKey = null;
      function go() {
        const dd = cd.value.trim(), ll = cl.value.trim().toUpperCase();
        if (!/^\d{4}$/.test(dd)) { $('#cerr').textContent = 'צריך להקליד בדיוק 4 ספרות.'; cd.focus(); return; }
        if (!/^[A-Z]{2}$/.test(ll)) { $('#cerr').textContent = 'צריך להקליד 2 אותיות באנגלית.'; cl.focus(); return; }
        confirmScreen(dd, ll);
      }
      $('#cgo').onclick = go;
      (d.length < 4 ? cd : cl).focus();
    };
    const confirmScreen = (d, l) => {
      show(`<div class="panel">
        <h2>הקוד שלכם הוא:</h2>
        <div class="codebig"><bdi dir="ltr">${d}${l}</bdi></div>
        <p class="lead">שימו לב: בסוף המפגש תתבקשו להקליד את אותו קוד גם בשאלונים.</p>
        <button id="ok">נכון, להמשיך</button><button id="fix" class="sec">לתקן</button>
      </div>`);
      $('#ok').onclick = () => res(d + l);
      $('#fix').onclick = () => form(d, l);
      $('#ok').focus();
    };
    form(pre ? pre.slice(0, 4) : '', pre ? pre.slice(4) : '');
  });
}

/* ---------- סדר המפגש (המסך שהמשתתף רואה בין המשימות) ---------- */
function stepsHTML(currentId) {
  const cur = STEPS.findIndex(s => s.id === currentId);
  return '<ol class="steps">' + STEPS.map((s, i) => {
    const st = i < cur ? 'done' : i === cur ? 'now' : 'later';
    const mark = st === 'done' ? '✓' : st === 'now' ? '◀' : '';
    return `<li class="${st}"><span class="num">${i + 1}</span><span class="lbl">${s.label}</span><span class="mark">${mark}</span></li>`;
  }).join('') + '</ol>';
}
function goNext(nextId, code) {
  const step = STEPS.find(s => s.id === nextId);
  if (step && step.file) {
    if (inJatos()) jatos.startNextComponent();
    else location.href = step.file + '?code=' + code;
  } else goQuestionnaires(code);
}
function goQuestionnaires(code) {
  const u = STUDY.questionnairesUrl;
  if (!u) {
    show(`<div class="panel"><h1>כמעט סיימנו!</h1>${stepsHTML('questionnaires')}
      <p class="lead">הבודקת תשלח לכם עכשיו בזום קישור לשאלונים.</p>
      <p class="lead">בשאלונים תתבקשו להקליד שוב את הקוד שלכם: <bdi dir="ltr"><b>${esc(code)}</b></bdi></p></div>`);
    if (inJatos()) jatos.endStudy(true);
    return;
  }
  const url = u + (u.includes('?') ? '&' : '?') + 'code=' + encodeURIComponent(code);
  if (inJatos()) jatos.endStudyAndRedirect(url);
  else location.href = url;
}

/* ---------- סוף משימה: שמירה, ומסך "מה הלאה" למשתתף ---------- */
async function finishTask(doneLabel, nextId) {
  Session.finish();
  if (EMBED) {
    exitFullscreen();
    const P = FIELD_PREFIX[Session.task] || (Session.task + '_');
    const fields = {};
    fields[P + 'version'] = (typeof CFG !== 'undefined' && CFG.version) || '';
    fields[P + 'start'] = Session.startedAt;
    fields[P + 'dur_s'] = Math.round((performance.now() - Session.t0) / 1000);
    fields[P + 'screen'] = screen.width + 'x' + screen.height;
    fields[P + 'window'] = innerWidth + 'x' + innerHeight;
    fields[P + 'fs_exits'] = fullscreenExits;
    Object.assign(fields, typeof qualtricsFields === 'function' ? qualtricsFields() : {});
    show(`<div class="panel"><h1>סיימתם את ${doneLabel}. תודה!</h1><p class="lead">עוברים לשלב הבא…</p></div>`);
    window.parent.postMessage({ source: 'efratlab', task: Session.task, fields }, '*');
    return;
  }
  show('<div class="panel"><h1>שומרים את הנתונים…</h1></div>');
  if (inJatos()) await Session.flush();
  else Session.download();
  exitFullscreen();
  const next = STEPS.find(s => s.id === nextId);
  show(`<div class="panel">
    <h1>סיימתם את ${doneLabel}. תודה!</h1>
    ${stepsHTML(nextId)}
    <p class="lead">${next && next.file ? 'כשאתם מוכנים, אפשר להמשיך למשימה הבאה.' : 'נשארו רק השאלונים.'}</p>
    <button id="next">${next && next.file ? 'להמשך' : 'מעבר לשאלונים'}</button>
  </div>`);
  $('#next').onclick = () => { $('#next').disabled = true; goNext(nextId, Session.code); };
}

/* ---------- צעד בתזמון מדויק (2-back, Go/No-Go) ----------
   הגירוי מוצג stimDur מ"ש, הצעד נמשך soa מ"ש מתחילת הגירוי, ותגובה נקלטת לאורך כל הצעד.
   הזמנים נמדדים לפי רענון המסך (requestAnimationFrame) ונשמרים בפועל לכל צעד. */
function runTimedTrial({ el, stim, stimDur, soa, keyMap }) {
  return new Promise(resolve => {
    let onset = null, shown = false, resp = null, rt = null, stimOff = null;
    const fsStart = !!document.fullscreenElement;
    onKey = e => {
      if (onset === null || resp !== null) return;
      const r = keyMap[e.code];
      if (r === undefined) return;
      rt = performance.now() - onset; resp = r;
    };
    requestAnimationFrame(() => {
      el.textContent = stim; shown = true;
      onset = performance.now();
      requestAnimationFrame(tick);
    });
    function tick() {
      const t = performance.now() - onset;
      if (shown && t >= stimDur - 4) { el.textContent = ''; shown = false; stimOff = t; }
      if (t >= soa - 4) {
        onKey = null; el.textContent = '';
        resolve({ resp, rt: rt === null ? null : Math.round(rt * 10) / 10,
          stim_ms: stimOff === null ? null : Math.round(stimOff), soa_ms: Math.round(t),
          onset_ms: Math.round(onset - Session.t0), fullscreen: fsStart && !!document.fullscreenElement ? 1 : 0 });
      } else requestAnimationFrame(tick);
    }
  });
}

/* במצב מוטמע: כפתור התחלה (נותן למשימה את המקלדת ופותח מסך מלא) */
function startGate(title) {
  return new Promise(res => {
    show(`<div class="panel"><h1>${title}</h1>
      <p class="lead">כשאתם מוכנים, לחצו על הכפתור. המשימה תיפתח על כל המסך.</p>
      <button id="st">התחלה</button></div>`);
    $('#st').onclick = () => { enterFullscreen(); window.focus(); res(); };
  });
}
/* הקוד שמגיע מקוולטריקס בקישור (?code=...). לא חובה: הנתונים נשמרים ממילא באותה שורה של המשתתף. */
function embeddedCode() {
  const c = (new URLSearchParams(location.search).get('code') || '').toUpperCase().replace(/\s/g, '');
  return c || 'NA';
}

/* ---------- סטטיסטיקה קטנה לסיכום ---------- */
function mean(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; }
function sd(a) { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); }
function rnd(x, d) { return x === null || x === undefined || isNaN(x) ? '' : Number(Number(x).toFixed(d || 0)); }
/* ציון z הפוך (Acklam) לחישוב d' */
function qnorm(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239],
        b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
        c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783],
        d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  const q = p - 0.5, r = q * q;
  return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
}
/* d' עם תיקון log-linear (Hautus, 1995), כדי שלא יתקבל אינסוף ב-0% או 100% */
function dprime(hits, nTargets, fas, nNon) {
  if (!nTargets || !nNon) return null;
  return qnorm((hits + 0.5) / (nTargets + 1)) - qnorm((fas + 0.5) / (nNon + 1));
}

/* ===================== קוד משותף לכל המשימות =====================
   המשימות רצות בשלושה מצבים:
   1. מוטמעות בסקר קוולטריקס (iframe): התוצאות נשלחות לסקר ונשמרות כ-Embedded Data.
   2. כקבצים / מהאתר ישירות: הנתונים יורדים כקובץ CSV לתיקיית ההורדות.
   3. בתוך JATOS (ישן, נשאר לתאימות).
   בכל המצבים (חוץ מ-JATOS) ההתקדמות נשמרת בזיכרון הדפדפן אחרי כל צעד,
   כך שאם המשתתף יצא באמצע – אפשר להמשיך מאותה נקודה ושום תוצאה לא הולכת לאיבוד. */

/* ----- הגדרות המחקר ----- */
const STUDY = {
  /* קישור לשאלונים בקוולטריקס (חלק 2). הקוד מתווסף לקישור אוטומטית: ...?code=4567DC
     אם נשאר ריק – בסוף מוצג מסך שמסביר איך להגיע לצ'אט בזום, שם הבודקת שולחת את הקישורים. */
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

/* ---------- עצירה באמצע (Esc) ----------
   המשימה מחולקת ליחידות (הוראות, תרגול, בלוק, מסך מבחן). לחיצה על Esc, יציאה ממסך מלא או מעבר לחלון אחר
   עוצרים את היחידה הנוכחית ומציגים תפריט: להמשיך (היחידה מתחילה מחדש) או לדלג על המשימה. */
class Aborted extends Error {}
const Flow = { active: false, pausing: false, token: 0, abortP: null, abortRej: null, reason: '' };
function newAbort() {
  Flow.abortP = new Promise((_, rej) => { Flow.abortRej = rej; });
  Flow.abortP.catch(() => {});
}
newAbort();
function abortable(p) { return Promise.race([p, Flow.abortP]); }
function requestPause(reason) {
  if (!Flow.active || Flow.pausing) return;
  Flow.pausing = true; Flow.reason = reason; Flow.token++; onKey = null;
  Flow.abortRej(new Aborted(reason));
}
function sleep(ms) { return abortable(new Promise(r => setTimeout(r, ms))); }

/* ---------- מקלדת: לפי מיקום המקש (e.code), כך שזה עובד גם כשהמקלדת בעברית ---------- */
let onKey = null;
document.addEventListener('keydown', e => {
  const inInput = e.target && e.target.tagName === 'INPUT';
  if (!inInput && ['Space', 'Enter', 'Escape', 'Backspace', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape' && Flow.active) { requestPause('esc'); return; }
  if (onKey) onKey(e);
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) { fullscreenExits++; requestPause('fullscreen'); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) requestPause('hidden'); });

/* מחכה למקש. minMs: לחיצות בזמן הזה לא נקלטות (כדי שלא ידלגו על מסך בטעות). */
function waitKey(codes, minMs) {
  const t0 = performance.now();
  return abortable(new Promise(res => {
    onKey = e => {
      if (e.target && e.target.tagName === 'INPUT') return;
      if (performance.now() - t0 < (minMs || 0)) return;
      if (codes.includes(e.code)) { onKey = null; enterFullscreen(); res(e.code); }
    };
  }));
}
/* מסך טקסט למשתתף: ממשיכים במקש הרווח */
function textScreen(html, hint, minMs) {
  show(`<div class="panel instr">${html}</div><div class="hint">${hint || CONTINUE}</div>`);
  return waitKey(['Space'], minMs === undefined ? 800 : minMs);
}
/* מסך עם כפתורים גדולים. אפשר ללחוץ עם העכבר, או במקש שכתוב על הכפתור, או Enter על הכפתור המסומן. */
function choiceScreen(html, buttons, minMs) {
  show(`<div class="panel">${html}<div class="btns">${buttons.map(b =>
    `<button id="b_${b.id}" class="${b.cls || ''}">${b.label}${b.keyLabel ? `<small>${b.keyLabel}</small>` : ''}</button>`).join('')}</div></div>`);
  return new Promise(res => {
    const t0 = performance.now();
    const done = id => { onKey = null; res(id); };
    buttons.forEach(b => { $('#b_' + b.id).onclick = () => done(b.id); });
    onKey = e => {
      if (performance.now() - t0 < (minMs === undefined ? 400 : minMs)) return;
      const a = document.activeElement;
      if (e.code === 'Enter' && a && a.id && a.id.startsWith('b_')) return done(a.id.slice(2));
      const b = buttons.find(x => x.key === e.code);
      if (b) done(b.id);
    };
    $('#b_' + buttons[0].id).focus();
  });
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

/* ---------- שמירת נתונים ---------- */
const META_COLS = ['mode', 'pauses', 'screen_w', 'screen_h', 'window_w', 'window_h', 'user_agent'];
const Session = {
  task: null, code: null, key: null, rows: [], cols: [], startedAt: null, t0: 0, meta: {},
  complete: false, skipped: false, downloaded: false, unit: 0, unitRow: 0, pauses: 0, version: '', resumed: 0,
  start(task, code, cols, version) {
    const now = new Date();
    Object.assign(this, { task, code, cols: cols.concat(META_COLS), rows: [], complete: false, skipped: false, downloaded: false,
      startedAt: now.toISOString(), t0: performance.now(), unit: 0, unitRow: 0, pauses: 0, version: version || '', resumed: 0,
      key: LAB_PREFIX + task + '_' + code + '_' + now.getTime() });
    this.setMeta();
    this.save();
  },
  /* ממשיכים מאיפה שעצרו: אותו קובץ, אותן שורות. היחידה שהופסקה מתחילה מחדש. */
  resume(saved) {
    Object.assign(this, { task: saved.task, code: saved.code, cols: saved.cols, rows: saved.rows.slice(0, saved.unitRow || 0),
      complete: false, skipped: false, downloaded: false, startedAt: saved.startedAt, t0: performance.now(),
      unit: saved.unit || 0, unitRow: saved.unitRow || 0, pauses: saved.pauses || 0, version: saved.version || '',
      resumed: (saved.resumed || 0) + 1, key: saved.key });
    this.setMeta();
    this.save();
  },
  setMeta() {
    this.meta = { mode: EMBED ? 'qualtrics' : inJatos() ? 'jatos' : 'local', screen_w: screen.width, screen_h: screen.height,
      window_w: innerWidth, window_h: innerHeight, user_agent: navigator.userAgent };
  },
  add(row) {
    const full = Object.assign({ code: this.code, task: this.task, session_start: this.startedAt }, row, this.meta, { pauses: this.pauses });
    this.rows.push(full); this.save(); return this.rows.length - 1;
  },
  update(i, fields) { Object.assign(this.rows[i], fields); this.save(); },
  setUnit(i) { this.unit = i; this.unitRow = this.rows.length; this.save(); },
  csv() { return toCSV(this.cols, this.rows); },
  finish() { this.complete = !this.skipped; this.save(); },
  /* גיבוי בדפדפן אחרי כל צעד (לא ב-JATOS) */
  save() {
    if (inJatos() || !this.key) return;
    try {
      localStorage.setItem(this.key, JSON.stringify({ task: this.task, code: this.code, startedAt: this.startedAt,
        cols: this.cols, rows: this.rows, complete: this.complete, skipped: this.skipped, downloaded: this.downloaded,
        unit: this.unit, unitRow: this.unitRow, pauses: this.pauses, version: this.version, resumed: this.resumed,
        superseded: false, mode: this.meta.mode }));
    } catch (e) { console.warn('save failed', e); }
  },
  forget() { try { localStorage.removeItem(this.key); } catch (e) {} },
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

/* כל מה שנשמר בדפדפן עבור קוד מסוים */
function savedSessions(task, code) {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k.startsWith(LAB_PREFIX + (task ? task + '_' : ''))) continue;
      const d = JSON.parse(localStorage.getItem(k));
      if (d && (!code || d.code === code)) out.push({ key: k, ...d });
    }
  } catch (e) {}
  return out.sort((a, b) => a.startedAt < b.startedAt ? -1 : 1);
}
/* משימה שהתחילה ולא הסתיימה, באותו דפדפן ובאותו קוד */
function unfinished(task, code, version) {
  return savedSessions(task, code).filter(s => !s.complete && !s.skipped && !s.superseded &&
    (s.version || '') === (version || '') && ((s.unit || 0) > 0 || (s.rows && s.rows.length))).pop() || null;
}
function markSuperseded(s) {
  try { const { key, ...rest } = s; rest.superseded = true; localStorage.setItem(key, JSON.stringify(rest)); } catch (e) {}
}
/* האם המשימה כבר הסתיימה (או דולגה) עם הקוד הזה – כדי לדעת מאיפה להמשיך את המפגש */
function taskDone(task, code) { return savedSessions(task, code).some(s => s.complete || s.skipped); }

/* ---------- קוד המשתתף ---------- */
function codeFromURL() {
  const c = (new URLSearchParams(location.search).get('code') || '').toUpperCase();
  return CODE_RE.test(c) ? c : null;
}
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
        confirmCode(dd, ll);
      }
      $('#cgo').onclick = go;
      (d.length < 4 ? cd : cl).focus();
    };
    const confirmCode = async (d, l) => {
      const c = await choiceScreen(`<h2>הקוד שלכם הוא:</h2>
        <div class="codebig"><bdi dir="ltr">${d}${l}</bdi></div>
        <p class="lead">שימו לב: בסוף המפגש תתבקשו להקליד את אותו קוד גם בשאלונים.</p>`,
        [{ id: 'ok', label: 'נכון, להמשיך', key: 'Space', keyLabel: 'מקש הרווח' }, { id: 'fix', label: 'לתקן', cls: 'sec' }]);
      if (c === 'ok') res(d + l); else form(d, l);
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
  if (!u) { if (inJatos()) jatos.endStudy(true); finalScreen(code); return; }
  const url = u + (u.includes('?') ? '&' : '?') + 'code=' + encodeURIComponent(code);
  if (inJatos()) jatos.endStudyAndRedirect(url);
  else location.href = url;
}

/* ---------- מסך הסיום: איך מגיעים לצ'אט בזום ----------
   אפשר להחליף את האיור בצילום מסך אמיתי: שמים קובץ בשם zoom_chat.png בתיקייה img באתר. */
const ZOOM_SVG = `<svg id="zsvg" viewBox="0 0 900 230" class="zoomfig" role="img" aria-label="סרגל הכפתורים בתחתית חלון הזום, והכפתור צ'אט מסומן">
  <rect x="0" y="0" width="900" height="150" rx="10" fill="#2b2b2b"/>
  <text x="450" y="70" fill="#888" font-size="22" text-anchor="middle" font-family="Arial">חלון הזום (הווידאו של הבודקת)</text>
  <rect x="0" y="110" width="900" height="80" fill="#1a1a1a"/>
  <g font-family="Arial" font-size="15" fill="#ddd" text-anchor="middle">
    <g transform="translate(60,0)"><rect x="-9" y="124" width="18" height="28" rx="9" fill="none" stroke="#ddd" stroke-width="3"/><path d="M-15 146 q15 18 30 0" fill="none" stroke="#ddd" stroke-width="3"/><text y="180">Audio</text></g>
    <g transform="translate(150,0)"><rect x="-18" y="128" width="26" height="22" rx="4" fill="none" stroke="#ddd" stroke-width="3"/><path d="M8 134 l12 -6 v22 l-12 -6z" fill="#ddd"/><text y="180">Video</text></g>
    <g transform="translate(330,0)"><circle cx="-6" cy="133" r="7" fill="none" stroke="#ddd" stroke-width="3"/><circle cx="10" cy="133" r="7" fill="none" stroke="#ddd" stroke-width="3"/><path d="M-20 154 q14 -18 28 0 M-4 154 q14 -18 28 0" fill="none" stroke="#ddd" stroke-width="3"/><text y="180">Participants</text></g>
    <g transform="translate(450,0)">
      <rect x="-48" y="116" width="96" height="72" rx="10" fill="#3a3205" stroke="#fde047" stroke-width="4"/>
      <path d="M-18 125 h36 a6 6 0 0 1 6 6 v18 a6 6 0 0 1 -6 6 h-20 l-12 10 v-10 h-4 a6 6 0 0 1 -6 -6 v-18 a6 6 0 0 1 6 -6z" fill="#fde047"/>
      <text y="180" fill="#fde047" font-weight="bold" font-size="17">Chat</text></g>
    <g transform="translate(570,0)"><rect x="-17" y="127" width="34" height="24" rx="4" fill="none" stroke="#4ade80" stroke-width="3"/><path d="M0 146 v-12 m-6 6 l6 -6 6 6" fill="none" stroke="#4ade80" stroke-width="3"/><text y="180">Share</text></g>
    <g transform="translate(680,0)"><circle cx="-12" cy="140" r="3.5" fill="#ddd"/><circle cx="0" cy="140" r="3.5" fill="#ddd"/><circle cx="12" cy="140" r="3.5" fill="#ddd"/><text y="180">More</text></g>
    <g transform="translate(820,0)"><rect x="-38" y="128" width="76" height="30" rx="6" fill="#dc2626"/><text y="149" fill="#fff" font-weight="bold">Leave</text></g>
  </g>
  <path d="M450 228 v-26" stroke="#fde047" stroke-width="6"/><path d="M436 206 l14 -16 14 16z" fill="#fde047"/>
</svg>`;
function finalScreen(code) {
  Flow.active = false;
  const isMac = /Mac/i.test(navigator.platform || navigator.userAgent);
  show(`<div class="panel final">
    <h1>סיימתם את כל המשימות במחשב. תודה רבה!</h1>
    <p class="lead">נשארו עוד שני דברים קטנים, דרך הצ'אט בזום:</p>
    <ol class="howto">
      <li><b>עברו לחלון של הזום</b> ולחצו על הכפתור <b>צ'אט (Chat)</b> בשורת הכפתורים שבתחתית החלון.
        <img id="zimg" src="img/zoom_chat.png" alt="" style="display:none" onload="this.style.display='block';var s=document.getElementById('zsvg');if(s)s.style.display='none'">
        ${ZOOM_SVG}
        <span class="note">לא רואים את שורת הכפתורים? הזיזו את העכבר לתחתית חלון הזום. אין כפתור צ'אט? לחצו על <b>More</b> (שלוש נקודות).
        אפשר גם ללחוץ על <bdi dir="ltr"><b>${isMac ? 'Cmd + Shift + H' : 'Alt + H'}</b></bdi>.</span></li>
      <li><b>העלו את קובצי התוצאות</b> בקישור הראשון שהבודקת שלחה בצ'אט.
        <span class="note">הקבצים נמצאים בתיקייה <b>הורדות (Downloads)</b>, ושמם מתחיל בקוד שלכם: <bdi dir="ltr"><b>${esc(code || '')}</b></bdi></span></li>
      <li><b>מלאו את השאלונים</b> בקישור השני. שם תתבקשו להקליד שוב את הקוד שלכם: <bdi dir="ltr"><b>${esc(code || '')}</b></bdi></li>
    </ol>
    <p class="lead small">אם משהו לא ברור – פשוט אמרו לבודקת בזום, והיא תעזור.</p>
  </div>`, 'scroll');
}

/* ---------- קונפטי בסוף משימה ---------- */
function confetti(ms) {
  ms = ms || 2600;
  const cv = document.createElement('canvas');
  cv.className = 'confetti'; cv.width = innerWidth; cv.height = innerHeight;
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const colors = ['#fde047', '#4ade80', '#60a5fa', '#f472b6', '#fb923c', '#a78bfa'];
  const P = Array.from({ length: 170 }, () => ({
    x: cv.width / 2 + (Math.random() - 0.5) * cv.width * 0.3, y: cv.height * 0.35,
    vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 5, r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3, w: 8 + Math.random() * 8, h: 5 + Math.random() * 6,
    c: colors[Math.floor(Math.random() * colors.length)] }));
  const t0 = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    P.forEach(p => {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    });
    if (t - t0 < ms) requestAnimationFrame(frame); else cv.remove();
  })(t0);
  return new Promise(r => setTimeout(r, ms));
}

/* ---------- הרצת משימה: יחידות, עצירה, דילוג והמשך ---------- */
function pauseMenu() {
  exitFullscreen();
  return (async () => {
    while (true) {
      const c = await choiceScreen(`<h1>המשימה נעצרה</h1>
        <p class="lead">אפשר להמשיך מאותה נקודה. החלק האחרון יתחיל מההתחלה.</p>`,
        [{ id: 'cont', label: 'להמשיך במשימה', key: 'Space', keyLabel: 'מקש הרווח' },
         { id: 'skip', label: 'לדלג על המשימה הזו', cls: 'sec' }], 600);
      if (c === 'cont') return 'cont';
      const s = await choiceScreen(`<h1>לדלג על המשימה?</h1>
        <p class="lead">אם תדלגו, לא תוכלו לחזור למשימה הזו.</p>`,
        [{ id: 'back', label: 'לא, לחזור למשימה', key: 'Space', keyLabel: 'מקש הרווח' },
         { id: 'yes', label: 'כן, לדלג', cls: 'warn' }], 600);
      if (s === 'yes') return 'skip';
    }
  })();
}
/* units: [{ id, run: async () => {} }, ...]. ההתקדמות נשמרת אחרי כל יחידה ואחרי כל צעד. */
async function runTask({ title, cols, units, doneLabel, nextId }) {
  const code = EMBED ? embeddedCode() : (sessionCode() || await askCode(CFG.task, title));
  if (EMBED) await startGate(title);
  const old = unfinished(CFG.task, code, CFG.version);
  let resume = false;
  if (old) {
    resume = 'cont' === await choiceScreen(`<h1>${title}</h1>
      <p class="lead">כבר התחלתם את המשימה הזו קודם, ולא סיימתם.</p>`,
      [{ id: 'cont', label: 'להמשיך מאיפה שעצרתי', key: 'Space', keyLabel: 'מקש הרווח' },
       { id: 'new', label: 'להתחיל את המשימה מההתחלה', cls: 'sec' }]);
    if (!resume) markSuperseded(old);
  }
  if (resume) Session.resume(old); else Session.start(CFG.task, code, cols, CFG.version);

  let i = Session.unit;
  if (resume && i > 0 && i < units.length) {
    await textScreen(`<h1>ממשיכים מאיפה שעצרתם</h1>`, 'כשאתם מוכנים, לחצו על מקש הרווח', 600).catch(() => {});
  }
  while (i < units.length) {
    Session.setUnit(i);
    newAbort(); Flow.pausing = false; Flow.active = true;
    try {
      await units[i].run();
      Flow.active = false; i++;
    } catch (e) {
      Flow.active = false;
      if (!(e instanceof Aborted)) throw e;
      Session.rows.length = Session.unitRow; Session.pauses++; Session.save();
      newAbort();
      if (await pauseMenu() === 'skip') { Session.skipped = true; break; }
    }
  }
  Session.setUnit(i);
  await finishTask(doneLabel, nextId);
}

/* ---------- סוף משימה: שמירה, ומסך "מה הלאה" למשתתף ---------- */
async function finishTask(doneLabel, nextId) {
  Flow.active = false;
  Session.finish();
  exitFullscreen();
  const skipped = Session.skipped;
  show(`<div class="panel"><h1>${skipped ? 'דילגתם על ' + doneLabel + '.' : 'כל הכבוד! סיימתם את ' + doneLabel + '.'}</h1>
    ${EMBED ? '<p class="lead">עוברים לשלב הבא…</p>' : ''}</div>`);
  if (!skipped) await confetti(EMBED ? 2000 : 2600);
  if (EMBED) {
    const P = FIELD_PREFIX[Session.task] || (Session.task + '_');
    const fields = {};
    fields[P + 'version'] = (typeof CFG !== 'undefined' && CFG.version) || '';
    fields[P + 'status'] = skipped ? 'skipped' : 'complete';
    fields[P + 'pauses'] = Session.pauses;
    fields[P + 'start'] = Session.startedAt;
    fields[P + 'dur_s'] = Math.round((performance.now() - Session.t0) / 1000);
    fields[P + 'screen'] = screen.width + 'x' + screen.height;
    fields[P + 'window'] = innerWidth + 'x' + innerHeight;
    fields[P + 'fs_exits'] = fullscreenExits;
    Object.assign(fields, typeof qualtricsFields === 'function' ? qualtricsFields() : {});
    window.parent.postMessage({ source: 'efratlab', task: Session.task, fields }, '*');
    Session.forget();   // התוצאות כבר בקוולטריקס, לא משאירים אותן על המחשב של המשתתף
    return;
  }
  if (inJatos()) await Session.flush();
  else Session.download();
  const next = STEPS.find(s => s.id === nextId);
  if (!next || !next.file) { goQuestionnaires(Session.code); return; }
  const c = await choiceScreen(`<h1>${skipped ? 'דילגתם על ' + doneLabel : 'סיימתם את ' + doneLabel + '. תודה!'}</h1>
    ${stepsHTML(nextId)}
    <p class="lead">כשאתם מוכנים, אפשר להמשיך למשימה הבאה.</p>`,
    [{ id: 'next', label: 'להמשך', key: 'Space', keyLabel: 'מקש הרווח' }], 800);
  if (c === 'next') { show('<div class="panel"><h1>טוענים…</h1></div>'); goNext(nextId, Session.code); }
}

/* ---------- צעד בתזמון מדויק (2-back, Go/No-Go) ----------
   הגירוי מוצג stimDur מ"ש, הצעד נמשך soa מ"ש מתחילת הגירוי, ותגובה נקלטת לאורך כל הצעד.
   הזמנים נמדדים לפי רענון המסך (requestAnimationFrame) ונשמרים בפועל לכל צעד.
   onResp: נקרא מיד כשנלחץ מקש תגובה (כדי להראות למשתתף שהלחיצה נקלטה). */
function runTimedTrial({ el, stim, stimDur, soa, keyMap, onResp }) {
  const tok = Flow.token;
  return abortable(new Promise(resolve => {
    let onset = null, shown = false, resp = null, rt = null, stimOff = null;
    const fsStart = !!document.fullscreenElement;
    onKey = e => {
      if (onset === null || resp !== null) return;
      const r = keyMap[e.code];
      if (r === undefined) return;
      rt = performance.now() - onset; resp = r;
      if (onResp) onResp(r);
    };
    requestAnimationFrame(() => {
      if (tok !== Flow.token) return;
      el.textContent = stim; shown = true;
      onset = performance.now();
      requestAnimationFrame(tick);
    });
    function tick() {
      if (tok !== Flow.token) return;
      const t = performance.now() - onset;
      if (shown && t >= stimDur - 4) { el.textContent = ''; shown = false; stimOff = t; }
      if (t >= soa - 4) {
        onKey = null; el.textContent = '';
        resolve({ resp, rt: rt === null ? null : Math.round(rt * 10) / 10,
          stim_ms: stimOff === null ? null : Math.round(stimOff), soa_ms: Math.round(t),
          onset_ms: Math.round(onset - Session.t0), fullscreen: fsStart && !!document.fullscreenElement ? 1 : 0 });
      } else requestAnimationFrame(tick);
    }
  }));
}
/* מסך של בלוק: מונה למעלה, הגירוי והמשוב באותו מקום, והמקשים למטה (נדלקים כשלוחצים) */
function blockScreen(keysHTMLStr) {
  show(`<div class="counter" id="cnt"></div>
    <div class="stimbox"><div class="stim" id="stim"></div><div class="fb" id="fb"></div></div>
    <div class="keys live">${keysHTMLStr}</div>`, 'trial');
  return { el: $('#stim'), fb: $('#fb'), cnt: $('#cnt') };
}
function lightKey(r) {
  document.querySelectorAll('.keys.live .key').forEach(k => k.classList.toggle('pressed', k.dataset.r === r));
}

/* במצב מוטמע: כפתור התחלה (נותן למשימה את המקלדת ופותח מסך מלא) */
function startGate(title) {
  return new Promise(res => {
    show(`<div class="panel"><h1>${title}</h1>
      <p class="lead">כשאתם מוכנים, לחצו על הכפתור. המשימה תיפתח על כל המסך.</p>
      <div class="btns"><button id="st">התחלה</button></div></div>`);
    $('#st').onclick = () => { enterFullscreen(); window.focus(); res(); };
    $('#st').focus();
  });
}
/* הקוד שמגיע מקוולטריקס בקישור (?code=...). לא חובה: הנתונים נשמרים ממילא באותה שורה של המשתתף. */
function embeddedCode() {
  const c = (new URLSearchParams(location.search).get('code') || '').toUpperCase().replace(/\s/g, '');
  return c || 'NA';
}
/* כמה זמן בערך ייקח חלק, בניסוח למשתתף */
function aboutMinutes(ms) {
  const m = Math.max(1, Math.round(ms / 30000) / 2);
  return m === 1 ? 'כדקה' : m === 1.5 ? 'כדקה וחצי' : m === 2 ? 'כשתי דקות' : 'כ-' + m + ' דקות';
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

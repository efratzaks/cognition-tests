"""Build the self-contained task pages from src/ into the repository root (served by GitHub Pages).

Usage:  python3 tools/build.py
Each output HTML file contains everything it needs (shared CSS/JS and the Stroop layout are inlined),
so a task works as a single file. The Qualtrics snippets in qualtrics/ are regenerated with SITE_URL.
"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'
SITE_URL = 'https://efratzaks.github.io/cognition-tests'   # GitHub Pages address of this repository
PAGES = ['index.html', 'stroop.html', 'nback2.html', 'gonogo.html', 'examiner_stroop_sheet.html', 'recover.html']
TASKS = ['stroop', 'nback2', 'gonogo']

css = (SRC / 'common.css').read_text(encoding='utf-8')
js = (SRC / 'common.js').read_text(encoding='utf-8')
ppt = json.dumps(json.loads((SRC / 'stroop_ppt_layout.json').read_text(encoding='utf-8')), ensure_ascii=False, indent=1)

for name in PAGES:
    s = (SRC / name).read_text(encoding='utf-8')
    s = s.replace('/*COMMON_CSS*/', css).replace('/*COMMON_JS*/', js).replace('/*PPT_LAYOUT*/', ppt)
    (ROOT / name).write_text(s, encoding='utf-8')

q = ROOT / 'qualtrics'
template = (q / 'question_js_template.js').read_text(encoding='utf-8')
for t in TASKS:
    (q / f'js_{t}.js').write_text(template.replace('__TASK__', t), encoding='utf-8')
    (q / f'iframe_{t}.html').write_text(
        f'<iframe src="{SITE_URL}/{t}.html" style="width:100%;height:85vh;border:0;" allow="fullscreen"></iframe>\n', encoding='utf-8')
print('built', len(PAGES), 'pages and', len(TASKS), 'Qualtrics snippets')

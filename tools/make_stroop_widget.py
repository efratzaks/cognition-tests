"""Builds qualtrics/stroop_errors_widget.js from src/stroop_ppt_layout.json.
The output is pasted into the JavaScript of the stroop_err question (Text Entry Form, 6 fields) in the examiner form."""
import json
d = json.load(open('src/stroop_ppt_layout.json', encoding='utf8'))
NAME = {'g': 'ירוק', 'r': 'אדום', 'R': 'אדום', 'b': 'כחול'}
screens = []
for cid in ['Cn', 'Ci', 'Rn']:
    for k, scr in enumerate(d[cid][1:3]):
        rows = []
        for line in scr['rows']:
            row = []
            for tok in line.split(' '):
                if cid == 'Cn':
                    row.append(NAME[tok])
                else:
                    w, c = tok.split(':')
                    row.append(NAME[c] + '|' + w if cid == 'Ci' else w)
            rows.append(row)
        screens.append({'key': cid + str(k + 1), 'slide': scr['slide'], 'rows': rows})
data = json.dumps(screens, ensure_ascii=False, separators=(',', ':'))
js = open('tools/stroop_errors_widget.tpl.js', encoding='utf8').read().replace('/*SCREENS*/', data)
open('qualtrics/stroop_errors_widget.js', 'w', encoding='utf8').write(js)
print('ok', len(js))

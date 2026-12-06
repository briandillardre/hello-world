#!/usr/bin/env python3
"""Extract the Private Pilot Airplane ACS (FAA-S-ACS-6C) into lib/checkride/acs-data.json.

Run when the FAA publishes a new edition:
  curl -sLo /tmp/acs.pdf https://www.faa.gov/training_testing/testing/acs/private_airplane_acs_6.pdf
  pdftotext -layout /tmp/acs.pdf /tmp/acs.txt
  python3 -I scripts/checkride/extract-acs.py /tmp/acs.txt lib/checkride/acs-data.json
then run `node scripts/checkride-test.mjs` (it fails on any task or element the question bank no longer matches).
"""
import json, re, sys

src, out = sys.argv[1], sys.argv[2]
lines = open(src, encoding='utf-8').read().split('\n')

ROMAN = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII']
area_re = re.compile(r'^\s*Area of Operation ([IVX]+)\. (.+?)\s*$')
task_re = re.compile(r'^\s*Task ([A-Z])\. (.+?)\s*$')
elem_re = re.compile(r'^\s*(PA\.([IVX]+)\.([A-Z])\.([KRS])(\d+)([a-z]?))\s+(.*\S)\s*$')
footer_re = re.compile(r'Private Pilot for Airplane Category ACS \(FAA-S-ACS-6C\)')
edition = None
for l in lines[:80]:
    m = re.search(r'(FAA-S-ACS-6[A-Z]?)', l)
    if m: edition = m.group(1); break

# The body starts at the first task heading that is not a table-of-contents row.
body = next(i for i, l in enumerate(lines) if task_re.match(l) and '....' not in l and i + 1 < len(lines) and lines[i + 1].strip().startswith('References'))
body = max(j for j in range(body) if area_re.match(lines[j]))

areas, area, task, last, mode = [], None, None, None, None
started = False
for i, raw in enumerate(lines):
    if i < body:
        continue
    if footer_re.search(raw):
        continue
    if re.match(r'^\s*Appendix 1', raw) and started:
        break
    m = area_re.match(raw)
    if m:
        roman, title = m.group(1), m.group(2)
        if '....' in title:  # table of contents
            continue
        started = True
        if area is None or area['roman'] != roman:
            area = {'roman': roman, 'num': ROMAN.index(roman) + 1, 'title': title, 'tasks': []}
            areas.append(area)
        last = None
        continue
    if not started:
        continue
    m = task_re.match(raw)
    if m and '....' not in raw:
        title = m.group(2)
        # a title can wrap onto the next line
        nxt = lines[i + 1].strip() if i + 1 < len(lines) else ''
        if nxt and not nxt.startswith('References') and not elem_re.match(lines[i + 1]):
            title = title + ' ' + nxt
        cls = re.search(r'\(([A-Z, ]+)\)\s*$', title)
        classes = [c.strip() for c in cls.group(1).split(',')] if cls and re.fullmatch(r'[A-Z, ]+', cls.group(1)) and any(c.strip() in ('ASEL','AMEL','ASES','AMES') for c in cls.group(1).split(',')) else ['ASEL','AMEL','ASES','AMES']
        task = {'letter': m.group(1), 'title': re.sub(r'\s*\((ASEL|AMEL|ASES|AMES)[^)]*\)\s*$', '', title).strip(),
                'classes': classes, 'references': '', 'objective': '', 'notes': [], 'elements': []}
        area['tasks'].append(task)
        last, mode = None, None
        continue
    if task is None:
        continue
    s = raw.strip()
    if s.startswith('References:'):
        task['references'] = s[len('References:'):].strip(); last = 'ref'; continue
    if s.startswith('Objective:'):
        task['objective'] = s[len('Objective:'):].strip(); last = 'obj'; continue
    if s.startswith('Note:'):
        task['notes'].append(s[len('Note:'):].strip()); last = 'note'; continue
    if s.startswith('Knowledge:') or s.startswith('Skills:') or s in ('Risk', 'Management: The applicant is able to identify, assess, and mitigate risk associated with:') or s.startswith('Management:'):
        last = None; continue
    m = elem_re.match(raw)
    if m:
        code, _, _, kind, n, sub, text = m.groups()
        text = re.sub(r'^[a-z]\.\s+', '', text) if sub else text
        task['elements'].append({'code': code, 'kind': kind, 'n': int(n), 'sub': sub or None, 'text': text})
        last = 'el'; continue
    if not s:
        continue
    if area_re.match(raw):
        continue
    # continuation line
    if last == 'el' and task['elements']:
        task['elements'][-1]['text'] += ' ' + s
    elif last == 'obj':
        task['objective'] += ' ' + s
    elif last == 'ref':
        task['references'] += ' ' + s
    elif last == 'note' and task['notes']:
        task['notes'][-1] += ' ' + s

for a in areas:
    for t in a['tasks']:
        for e in t['elements']:
            e['text'] = re.sub(r'\s+', ' ', e['text']).strip()
        t['objective'] = re.sub(r'\s+', ' ', t['objective']).strip()
        t['references'] = re.sub(r'\s+', ' ', t['references']).strip()

json.dump({'edition': edition, 'source': 'https://www.faa.gov/training_testing/testing/acs/private_airplane_acs_6.pdf', 'areas': areas}, open(out, 'w'), indent=1, ensure_ascii=False)
asel = sum(1 for a in areas for t in a['tasks'] if 'ASEL' in t['classes'])
print(edition, len(areas), 'areas', sum(len(a['tasks']) for a in areas), 'tasks', asel, 'ASEL tasks', sum(len(t['elements']) for a in areas for t in a['tasks']), 'elements')

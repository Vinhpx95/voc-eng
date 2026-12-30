"""Đưa góp ý đã duyệt vào bài học.
Chạy: python scripts/apply-review.py <file góp ý .json> <thư mục bài học>. Dừng nếu chữ hiện tại không còn khớp."""
import json, sys
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8')
review, folder = Path(sys.argv[1]), Path(sys.argv[2])
items = [x for x in json.loads(review.read_text(encoding='utf-8'))['items'] if x['decision'] != 'bo']
files = {f: json.loads(f.read_text(encoding='utf-8')) for f in folder.glob('*.json')}
phrases = {p['id']: p for l in files.values() for p in l['phrases']}; lessons = {l['id']: l for l in files.values()}
for x in items:
    f = x['field']
    if '/' in x['key']:
        i, v, n = x['key'].split('/'); at, k = lessons[i]['talk2' if v == '2' else 'talk'][int(n) - 1], 'vi' if f == 'line_vi' else 'en'
    elif x['key'] in lessons and f in ('who', 'name', 'place', 'free'): at, k = lessons[x['key']], f
    else:
        p = phrases[x['key']]; at, k = (p['word'], 'en') if f == 'word' else (p, 'en' if f == 'stress' else f)
    assert at[k] == x['current'], (x['key'], f, at[k])
    at[k] = x['suggest']; at.update(x.get('also', {}))
for f, l in files.items(): f.write_text(json.dumps(l, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')
print('Đã áp', len(items), 'chỗ')

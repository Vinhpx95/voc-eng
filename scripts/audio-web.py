"""Thu giọng cho web: mỗi câu một file MP3 trong public/audio/, đúng bốn giọng và bảng phân vai ở content/voices.json.

  npm run web:audio -- --dem A         # chỉ đếm: số câu, số ký tự Azure sẽ tính
  npm run web:audio -- A               # thu một nhóm: A, B, C hoặc chuyen-de
  npm run web:audio -- chao-hoi        # thu vài bài
  npm run web:audio                    # thu mọi bài

Bài nào chưa thu đủ thì web đọc bằng giọng của máy. Nghe thấy từ nào đọc sai (read, résumé, Hue...) thì ghi phiên âm
đúng vào bảng say ở content/voices.json rồi chạy lại: câu đó tự được thu lại.

Tên file tính từ giọng và chữ của câu, giống hệt clipName() trong src/lib/clip.ts. Sửa chữ thì câu đó đổi tên file,
chạy lại chỉ thu câu mới và xóa file không còn câu nào dùng."""
import json, sys, tempfile, wave
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path
from voice import CAST, HZ, VOICE, azure, body, cache, ease, fixes, key, load, mp3, plain, rate, roles, root

out = root / 'public/audio'; KBPS = 48; CORES = 8

def name(who, slow, text):
    """cyrb53: 53 bit, viết ở hệ 36."""
    M = 0xffffffff; a, b = 0xdeadbeef, 0x41c6ce57; mul = lambda x, y: x * y & M
    for c in f"{who}{'-' if slow else '+'}{text}": n = ord(c); a = mul(a ^ n, 2654435761); b = mul(b ^ n, 1597334677)
    a = mul(a ^ a >> 16, 2246822507) ^ mul(b ^ b >> 13, 3266489909); b = mul(b ^ b >> 16, 2246822507) ^ mul(a ^ a >> 13, 3266489909)
    n = (b & 0x1fffff) << 32 | a; s = ''
    while n: n, r = divmod(n, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
    return s
def clips(l, words):
    """Mọi thứ đọc thành tiếng trong một bài: (giọng, chậm?, câu)."""
    me, one, two = roles(l); w = CAST['word']
    for p in l['phrases']: yield me, False, plain(p['en']); yield me, True, plain(p['en'])
    for t, v in (('talk', one), ('talk2', two)):
        for who, x in zip(v, (x for x in l[t] if 'en' in x), strict=True): yield who, False, x['en']
    for x in words:
        yield w, False, x['en']; yield w, True, x['en']
        for en, _ in x['ex']: yield w, False, en
def seconds(f): return len(load.__wrapped__(f)) / HZ - .07   # trừ phần đệm load() chừa ở hai đầu
def cut(job):
    f, wav = job; a = load.__wrapped__(f)
    with wave.open(str(wav), 'wb') as w: w.setparams((1, 2, HZ, 0, 'NONE', '')); w.writeframes(a.tobytes())
    return len(a) / HZ

def main():
    args = sys.argv[1:]; count = '--dem' in args; want = {a for a in args if a != '--dem'}
    L = {l['id']: l for l in (json.loads(f.read_text(encoding='utf-8')) for f in (root / 'content/lessons').glob('*.json'))}
    group = lambda l: 'chuyen-de' if l.get('pack') else 'AABBC'[l['level'] - 1]
    pick = {i for i, l in L.items() if not want or i in want or group(l) in want}
    if bad := want - set(L) - {group(l) for l in L.values()}: sys.exit(f'Không có bài hay nhóm: {bad}')
    words = {}
    for f in (root / 'content/words').glob('*.json'):
        for x in json.loads(f.read_text(encoding='utf-8')):
            for i in x['lessons']: words.setdefault(i, []).append(x)
    every = {i: set(clips(l, words.get(i, []))) for i, l in L.items()}
    known = {name(*c): c for c in set().union(*every.values())}; assert len(known) == len(set().union(*every.values())), 'Hai câu trùng tên file'
    need = set().union(*(every[i] for i in pick)); names = {n: c for n, c in known.items() if c in need}
    job = lambda c, e=1: (VOICE[c[0]], rate(c[0], c[1], e), c[2])
    said = lambda c: fixes(VOICE[c[0]], c[2]) and not key(*job((c[0], False, c[2]))).exists()   # vừa thêm hay sửa phiên âm
    todo = {c for n, c in names.items() if not (out / f'{n}.mp3').exists() or said(c)}; again = sum((out / f'{name(*c)}.mp3').exists() for c in todo)
    paid = lambda jobs: sum(len(body(*j)) for j in jobs if not key(*j).exists())
    print(f"{len(pick)} bài, {len(need)} đoạn ({sum(len(c[2]) for c in need)} ký tự), còn phải làm {len(todo)}, Azure tính {paid({job(c) for c in todo})} ký tự")
    if count or not todo: return
    cache.mkdir(parents=True, exist_ok=True); fetch = lambda jobs: azure(sorted({j for j in jobs if not key(*j).exists()}))
    with ProcessPoolExecutor(CORES) as pool:
        # Thu bản thường trước để đo: câu nào bị đọc quá nhanh thì cả bản thường lẫn bản chậm đều chậm lại.
        usual = sorted({(w, False, t) for w, _, t in todo}); fetch(map(job, usual))
        slower = {(w, t): e for (w, _, t), s in zip(usual, pool.map(seconds, [key(*job(c)) for c in usual], chunksize=8)) if (e := ease(t, s)) < 1}
        final = {c: job(c, slower.get((c[0], c[2]), 1)) for c in todo}; fetch(final.values())
        out.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as d:
            wavs = [(key(*final[c]), Path(d) / f'{name(*c)}.wav') for c in sorted(todo)]
            total = sum(pool.map(cut, wavs, chunksize=8))
            jobs = [{'wav': str(w), 'dir': d, 'name': f'{w.stem}.mp3'} for _, w in wavs]
            with ThreadPoolExecutor(4) as t: list(t.map(lambda i: mp3(jobs[i::4], KBPS), range(min(4, len(jobs)))))
            for _, w in wavs:
                b = w.with_suffix('.mp3').read_bytes()
                if b[:3] == b'ID3': b = b[10 + sum(x << s for x, s in zip(b[6:10], (21, 14, 7, 0))):]
                (out / f'{w.stem}.mp3').write_bytes(b)
    if slower: print('Đã thu chậm lại vì giọng đọc quá nhanh:', *(f'  {w} ×{e}  {t}' for (w, t), e in sorted(slower.items())), sep='\n')
    if again: print(f'Đã thay {again} bản thu vì sửa phiên âm. Bản cũ nào đã lên web thì đổi CACHE trong public/sw.js để máy người dùng tải bản mới.')
    old = [f for f in out.glob('*.mp3') if f.stem not in known]
    for f in old: f.unlink()
    size = sum((out / f'{n}.mp3').stat().st_size for n in names)
    print(f'Xong {len(todo)} đoạn, {total:.0f} giây. {len(pick)} bài này nặng {size / 1e6:.1f} MB.' + (f' Đã xóa {len(old)} file thừa.' if old else ''))
if __name__ == '__main__': main()

"""Bốn giọng đọc đã duyệt và các hàm thu, cắt, mã hóa. Dùng chung cho audio của web và audio của tài liệu.

Azure cần hai biến môi trường AZURE_SPEECH_KEY và AZURE_SPEECH_REGION. Không ghi khóa vào file trong repo.
Câu đã thu được giữ ở tai-lieu/.dem, chạy lại chỉ gọi Azure cho câu mới hoặc câu đã sửa."""
import array, functools, hashlib, io, json, math, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.request, wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from xml.sax.saxutils import escape

sys.stdout.reconfigure(encoding='utf-8'); sys.stderr.reconfigure(encoding='utf-8')
root = Path(__file__).resolve().parents[1]; cache = root / 'tai-lieu/.dem'
HZ = 24000
plain = lambda s: s.replace('*', '')
CAST = json.loads((root / 'content/voices.json').read_text(encoding='utf-8'))
VOICE = {k: v['azure'] for k, v in CAST['voices'].items()} | {'vi': 'vi-VN-HoaiMyNeural'}
def rate(who, slow=False, ease=1):
    """Tốc độ của một giọng, đã cân cho các giọng nhanh ngang nhau. ease < 1: đọc chậm lại, xem ease()."""
    r = CAST['voices'][who]['rate'] if who in CAST['voices'] else 0
    return round(((1 + r / 100) * ease * (CAST['slow'] if slow else 1) - 1) * 100)
def roles(l):
    """Giọng của người học, rồi giọng từng câu của người kia trong talk và talk2."""
    me, *o = CAST['cast'][l['id']].split()
    n = [sum('en' in x for x in l[t]) for t in ('talk', 'talk2')]
    return me, *(v * k if len(v) == 1 else v for v, k in zip(o, n))

# ---------- Từ giọng máy đọc sai ----------
SAY = dict(CAST.get('say', {}))   # {đoạn chữ trong câu: [từ đọc sai, phiên âm đúng, hệ số đọc chậm nếu cần]}, xem content/voices.json
def fixes(voice, text):
    """Những từ phải gửi kèm phiên âm: (vị trí, từ, phiên âm). Chỉ cho giọng tiếng Anh."""
    if voice[:2] != 'en': return []
    return sorted((m.start() + part.index(w), w, ipa) for part, (w, ipa, *_) in SAY.items() for m in re.finditer(rf'(?<!\w){re.escape(part)}(?!\w)', text))

# ---------- Câu bị đọc quá nhanh ----------
def syllables(text):
    """Đếm gần đúng số âm tiết tiếng Anh, chỉ để so tốc độ."""
    n = 0
    for w in re.findall(r"[a-zé']+|\d+", text.lower().replace('’', "'")):
        if w.isdigit(): n += 2 * len(w); continue
        w = re.sub(r"n't$", 'nt', w).split("'")[0] or 'a'; k = len(re.findall(r'[aeiouyé]+', w))
        if k > 1 and re.search(r'[^aeiouyl]e$|[^aeiouytd]ed$', w): k -= 1
        n += max(1, k)
    return n
def ease(text, secs):
    """Giọng máy hay đọc líu các câu ngắn như "What did you do about it?". So với độ dài thường gặp của một câu
    chừng ấy âm tiết, nhanh hơn hẳn thì trả về hệ số để thu lại chậm hơn. Bình thường thì trả về 1."""
    if own := [x[2] for part, x in SAY.items() if len(x) > 2 and part in text]: return own[0]
    n = syllables(text)
    if n < 4: return 1
    r = secs / (.29 + .19 * n + .5 * len(re.findall(r'[,.?!;:][”"\']?\s', text)))
    return 1 if r >= .78 else round(max(.8, r / .86), 2)

# ---------- Giọng đọc ----------
def key(voice, rate, text):
    """File giữ câu đã thu. Thêm hay sửa phiên âm trong bảng say thì câu có file mới, tức là phải thu lại."""
    return cache / (hashlib.sha1('|'.join([voice, str(rate), text, *(f'{w}={ipa}' for _, w, ipa in fixes(voice, text))]).encode()).hexdigest() + '.wav')
def setting(name):
    """Biến môi trường; nếu vừa đặt mà chương trình đang mở chưa thấy thì đọc thẳng từ tài khoản Windows."""
    if v := os.environ.get(name): return v.strip()
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, 'Environment') as k: return winreg.QueryValueEx(k, name)[0].strip()
    except OSError: return ''
def body(voice, rate, text):
    """Phần Azure tính tiền: câu đọc cộng thẻ phiên âm và thẻ tốc độ. Tốc độ 0 thì bỏ thẻ."""
    s, at = '', 0
    for i, w, ipa in fixes(voice, text):
        if i >= at: s += escape(text[at:i]) + f'<phoneme alphabet="ipa" ph="{ipa}">{escape(w)}</phoneme>'; at = i + len(w)
    s += escape(text[at:])
    return f'<prosody rate="{rate:+d}%">{s}</prosody>' if rate else s
def azure(jobs):
    k, region = setting('AZURE_SPEECH_KEY'), setting('AZURE_SPEECH_REGION')
    if not k or not region: sys.exit('Thiếu AZURE_SPEECH_KEY hoặc AZURE_SPEECH_REGION.')
    def one(job):
        voice, _, text = job; f = key(*job)
        ssml = f'<speak version="1.0" xml:lang="{voice[:5]}"><voice name="{voice}">{body(*job)}</voice></speak>'
        req = urllib.request.Request(f'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1', ssml.encode(), {
            'Ocp-Apim-Subscription-Key': k, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'riff-24khz-16bit-mono-pcm', 'User-Agent': 'lesson-audio'})
        for n in range(30):
            try: data = urllib.request.urlopen(req, timeout=60).read(); break
            except urllib.error.HTTPError as e:   # 429: gọi quá dày, cứ chờ rồi gọi lại
                if e.code != 429 and (e.code < 500 or n > 2): raise SystemExit(f'Azure trả lỗi {e.code} ở câu: {text}')
            except urllib.error.URLError:
                if n > 2: raise
            time.sleep(min(60, 3 * 2 ** n))
        else: raise SystemExit(f'Azure bận quá lâu ở câu: {text}')
        tmp = f.with_suffix('.tmp'); tmp.write_bytes(data); tmp.replace(f)
    with ThreadPoolExecutor(8) as pool: list(pool.map(one, jobs))
def powershell(code, data):
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / 'viec.json').write_text(json.dumps(data), encoding='utf-8')
        (Path(d) / 'viec.ps1').write_text(code, encoding='utf-8-sig')
        r = subprocess.run(['powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', str(Path(d) / 'viec.ps1'), str(Path(d) / 'viec.json')], capture_output=True, text=True, errors='replace')
        if r.returncode or r.stderr.strip(): sys.exit(r.stderr or r.stdout)

# ---------- Âm thanh ----------
@functools.lru_cache(None)
def load(f):
    """Đọc một câu, cắt khoảng lặng hai đầu, chỉnh cho các giọng to bằng nhau. Trả về mẫu 16 bit."""
    data = f.read_bytes()
    with wave.open(io.BytesIO(data)) as w:
        assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (HZ, 1, 2), f
        a = array.array('h', w.readframes(len(data) // 2))
    loud = [i for i, x in enumerate(a) if abs(x) > 200]
    if not loud: sys.exit(f'{f}: file câm')
    a = a[max(0, loud[0] - 480):loud[-1] + 1200]
    voiced = [x * x for x in a if abs(x) > 330]
    g = min(3277 / math.sqrt(sum(voiced) / len(voiced)), 29000 / max(map(abs, a))); z = len(a)
    return array.array('h', (int(x * g * min(1, i / 240, (z - 1 - i) / 240)) for i, x in enumerate(a)))
quiet = lambda t: array.array('h', bytes(2 * int(t * HZ)))
def mp3(jobs, kbps=64):
    """Mã hóa bằng bộ mã có sẵn của Windows."""
    powershell('''$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Runtime.WindowsRuntime
$m=[System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$op=($m | ? { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]; $ap=($m | ? { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' })[0]
function W($t,$r){ $k=$op.MakeGenericMethod($r).Invoke($null,@($t)); $k.Wait(); $k.Result }
[void][Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]; [void][Windows.Media.Transcoding.MediaTranscoder,Windows.Media,ContentType=WindowsRuntime]; [void][Windows.Media.MediaProperties.MediaEncodingProfile,Windows.Media,ContentType=WindowsRuntime]
foreach($j in (Get-Content -Raw -Encoding UTF8 $args[0] | ConvertFrom-Json)){
 $a=W ([Windows.Storage.StorageFile]::GetFileFromPathAsync($j.wav)) ([Windows.Storage.StorageFile]); $dir=W ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($j.dir)) ([Windows.Storage.StorageFolder])
 $b=W ($dir.CreateFileAsync($j.name,[Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
 $p=[Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium); $p.Audio=[Windows.Media.MediaProperties.AudioEncodingProperties]::CreateMp3(24000,1,KBPS000)
 $r=W ((New-Object Windows.Media.Transcoding.MediaTranscoder).PrepareFileTranscodeAsync($a,$b,$p)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
 if(-not $r.CanTranscode){ throw ('Khong ma hoa duoc: '+$r.FailureReason) }
 $ap.MakeGenericMethod([double]).Invoke($null,@($r.TranscodeAsync())).Wait() }'''.replace('KBPS', str(kbps)), jobs)

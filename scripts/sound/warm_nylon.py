"""Warm the nylon presets in guitar.sf3: bake a gentle EQ and a soft, fleshy attack into
their samples (Dec 2026). Run it once on the original bank, not on an already-warmed one:
    pip install numpy scipy soundfile
    python scripts/sound/warm_nylon.py original.sf3 public/sounds/guitar.sf3"""
import sys, io, struct, numpy as np, soundfile as s
from scipy import signal
sys.path.insert(0, __import__('os').path.dirname(__file__))
import sf
src, dst = sys.argv[1], sys.argv[2]
raw = open(src, 'rb').read()
L = sf.load(src); d = sf.parse(L); smpl = L['sdta']['smpl']

def inst_samples(ii):
    ids = set()
    for z in range(d['inst'][ii][1], d['inst'][ii+1][1]):
        for o, a in d['igen'][d['ibag'][z][0]:d['ibag'][z+1][0]]:
            if o == 53: ids.add(a)
    return ids
names = [i[0].rstrip(b'\0') for i in d['inst']]
nylon = set().union(*(inst_samples(names.index(n)) for n in (b'Nylon Guitar', b'Nylon Guitar FR3')))
other = set().union(*(inst_samples(i) for i, n in enumerate(names[:-1]) if n not in (b'Nylon Guitar', b'Nylon Guitar FR3')))
assert not (nylon & other), 'shared samples'

def biquad(kind, f, sr, q=0.707, gain_db=0.0):
    A = 10 ** (gain_db / 40); w = 2 * np.pi * f / sr; c, sn = np.cos(w), np.sin(w); al = sn / (2 * q)
    if kind == 'lowpass':
        b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]
    elif kind == 'peak':
        b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    elif kind == 'highshelf':
        sq = 2 * np.sqrt(A) * al
        b = [A * ((A + 1) + (A - 1) * c + sq), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - sq)]
        a = [(A + 1) - (A - 1) * c + sq, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - sq]
    return np.array(b) / a[0], np.array(a) / a[0]

def warm(x, sr, root):
    f0 = 440 * 2 ** ((root - 69) / 12)
    y = x.astype(np.float64)
    for b, a in (biquad('highshelf', 3000, sr, 0.7, -4.5), biquad('lowpass', 8000, sr), biquad('peak', 200, sr, 0.8, 2.5)):
        y = signal.lfilter(b, a, y)
    # Fleshy pluck: the first ~60 ms start darker and open up, instead of a sharp click
    soft = signal.lfilter(*biquad('lowpass', max(1200, f0 * 4), sr), y)
    n = int(0.06 * sr); mix = np.ones(len(y)); mix[:n] = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n))
    y = soft + (y - soft) * mix
    # A 4 ms fade-in rounds off the very first edge
    f = int(0.004 * sr); y[:f] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, f))
    pk = np.abs(x).max(); y *= pk / (np.abs(y).max() or 1)
    return y.astype(np.float32)

shdr = list(d['shdr']); out = bytearray(); old_total = new_total = 0
for i, h in enumerate(shdr[:-1]):
    data = smpl[h[1]:h[2]]
    if i in nylon:
        x, sr = s.read(io.BytesIO(data), dtype='float32')
        y = warm(x, sr, h[6])
        buf = io.BytesIO(); s.write(buf, y, sr, format='OGG', subtype='VORBIS'); data = buf.getvalue()
        chk, _ = s.read(io.BytesIO(data)); assert len(chk) == len(x), (len(chk), len(x))
        old_total += h[2] - h[1]; new_total += len(data)
    start = len(out); out += data
    shdr[i] = (h[0], start, len(out), *h[3:])
    if len(out) & 1: out += b'\0'   # alphaTab wants even lengths
h = shdr[-1]; shdr[-1] = (h[0], 0, 0, *h[3:])
print('nylon samples', len(nylon), 'bytes', old_total, '->', new_total)

def chunk(cid, body): return cid + struct.pack('<I', len(body)) + body + (b'\0' if len(body) & 1 else b'')
def lst(kind, items): body = kind + b''.join(chunk(c, b) for c, b in items); return chunk(b'LIST', body)
info = lst(b'INFO', [(k.encode(), v) for k, v in L['INFO'].items()])
sdta = lst(b'sdta', [(b'smpl', bytes(out))])
p = dict(L['pdta']); p['shdr'] = b''.join(struct.pack(sf.SHDR, *r) for r in shdr)
pdta = lst(b'pdta', [(k.encode(), p[k]) for k in ['phdr', 'pbag', 'pmod', 'pgen', 'inst', 'ibag', 'imod', 'igen', 'shdr']])
body = b'sfbk' + info + sdta + pdta
open(dst, 'wb').write(b'RIFF' + struct.pack('<I', len(body)) + body)

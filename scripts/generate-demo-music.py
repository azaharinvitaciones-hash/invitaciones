"""Genera public/demo/musica-demo.wav: cajita de música original (sin derechos de terceros).
Uso: python3 scripts/generate-demo-music.py
"""
import math, struct, wave, os

SR = 16000
BPM = 76
beat = 60 / BPM
eighth = beat / 2
# Progresión en Fa mayor: F - Dm - Bb - C (x4), arpegios en corcheas
def midi(n): return 440 * 2 ** ((n - 69) / 12)
chords = [
    [65, 69, 72, 77],  # F
    [62, 65, 69, 74],  # Dm
    [58, 62, 65, 70],  # Bb
    [60, 64, 67, 72],  # C
]
pattern = [0, 1, 2, 3, 2, 1, 2, 3]  # 8 corcheas por compás
melody = [  # notas largas por compás (0 = silencio)
    81, 79, 77, 76, 81, 84, 82, 79, 77, 76, 74, 72, 74, 76, 77, 0,
]
bars = 16
total = int(SR * (bars * 4 * beat + 3))
buf = [0.0] * total

def add_note(freq, start, dur, amp, decay, harmonics=((1, 1.0), (2, 0.35), (3, 0.12), (4.2, 0.05))):
    s0 = int(start * SR)
    n = int(dur * SR)
    for i in range(n):
        if s0 + i >= total: break
        tt = i / SR
        env = math.exp(-tt * decay) * min(1.0, tt * 400)
        v = sum(a * math.sin(2 * math.pi * freq * h * tt) for h, a in harmonics)
        buf[s0 + i] += amp * env * v

t = 0.0
for bar in range(bars):
    chord = chords[bar % 4]
    # bajo suave
    add_note(midi(chord[0] - 24), t, 4 * beat, 0.16, 0.9, ((1, 1.0), (2, 0.2)))
    for k, idx in enumerate(pattern):
        add_note(midi(chord[idx]), t + k * eighth, 2.2, 0.11, 2.6)
    m = melody[bar]
    if m:
        add_note(midi(m), t, 3.0, 0.13, 1.4)
        add_note(midi(m), t + 2 * beat, 2.0, 0.07, 1.8)
    t += 4 * beat

# reverberación simple (ecos con realimentación)
for delay, gain in ((0.113, 0.32), (0.229, 0.22), (0.371, 0.15)):
    d = int(delay * SR)
    for i in range(d, total):
        buf[i] += buf[i - d] * gain

# fade in/out y normalización
peak = max(abs(x) for x in buf) or 1
fade = int(SR * 2.5)
out = bytearray()
for i, x in enumerate(buf):
    g = min(1.0, i / (SR * 0.3)) * min(1.0, (total - i) / fade)
    out += struct.pack('<h', int(max(-1, min(1, x / peak * 0.8 * g)) * 32767))

path = os.path.join(os.path.dirname(__file__), '..', 'public', 'demo', 'musica-demo.wav')
with wave.open(path, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(bytes(out))
print('ok', round(total / SR, 1), 's', os.path.getsize(path) // 1024, 'KB')

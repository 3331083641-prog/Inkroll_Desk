"""
generate_bgm.py — Synthesizes a cheerful, airy Song Dynasty pentatonic guzheng + xiao flute
+ wooden clapper looping BGM (24s seamless loop) and encodes to compact 64kbps MP3 via ffmpeg.
"""
import os
import wave
import subprocess
import numpy as np

ROOT = r"D:\Inkroll_Desk"
AUDIO_DIR = os.path.join(ROOT, "public", "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)
TMP_WAV = os.path.join(AUDIO_DIR, "_tmp_bgm.wav")
OUT_MP3 = os.path.join(AUDIO_DIR, "bgm_song_desk.mp3")
FFMPEG = r"D:\Codex\tools\ffmpeg-modern\ffmpeg-9.0.2-essentials_build\bin\ffmpeg.exe"

SR = 22050
BPM = 108.0
BEAT = 60.0 / BPM
BARS = 8
DURATION = BARS * 4 * BEAT  # ~17.78s seamless musical phrase loop
N = int(SR * DURATION)

# D Major Pentatonic scale frequencies (D, E, F#, A, B)
NOTES = {
    "D3": 146.83, "A3": 220.00, "B3": 246.94,
    "D4": 293.66, "E4": 329.63, "Fs4": 369.99, "A4": 440.00, "B4": 493.88,
    "D5": 587.33, "E5": 659.25, "Fs5": 739.99, "A5": 880.00, "B5": 987.77, "D6": 1174.66,
}

buf = np.zeros(N, dtype=np.float64)


def add_guzheng(start_beat, note, amp=0.22, dur_beats=1.8):
    """Plucked silk-string guzheng tone with warm harmonic decay & gentle vibrato."""
    f0 = NOTES[note]
    i0 = int(start_beat * BEAT * SR) % N
    ln = int(dur_beats * BEAT * SR)
    t = np.arange(ln, dtype=np.float64) / SR
    vib = 1.0 + 0.0022 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1.0, t * 4.0)
    phase = 2 * np.pi * f0 * np.cumsum(vib) / SR
    env = (1.0 - np.exp(-t * 180.0)) * np.exp(-t * 3.1)
    sig = (
        0.62 * np.sin(phase)
        + 0.24 * np.sin(2.0 * phase) * np.exp(-t * 4.5)
        + 0.10 * np.sin(3.0 * phase) * np.exp(-t * 7.0)
        + 0.05 * np.sin(4.0 * phase) * np.exp(-t * 10.0)
    ) * env * amp
    idx = (i0 + np.arange(ln)) % N
    buf[idx] += sig


def add_xiao(start_beat, note, amp=0.11, dur_beats=2.0):
    """Breathy bamboo xiao flute melody with soft attack and gentle air shimmer."""
    f0 = NOTES[note]
    i0 = int(start_beat * BEAT * SR) % N
    ln = int(dur_beats * BEAT * SR)
    t = np.arange(ln, dtype=np.float64) / SR
    dur = dur_beats * BEAT
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.65
    vib = 1.0 + 0.004 * np.sin(2 * np.pi * 4.6 * t)
    phase = 2 * np.pi * f0 * np.cumsum(vib) / SR
    rng = np.random.default_rng(int(start_beat * 100) + 7)
    breath = rng.normal(0, 0.025, ln)
    sig = (0.78 * np.sin(phase) + 0.18 * np.sin(2 * phase) + breath) * env * amp
    idx = (i0 + np.arange(ln)) % N
    buf[idx] += sig


def add_woodblock(start_beat, pitch=920.0, amp=0.09):
    """Crisp playful Song study woodblock percussion tap."""
    i0 = int(start_beat * BEAT * SR) % N
    ln = int(0.08 * SR)
    t = np.arange(ln, dtype=np.float64) / SR
    env = np.exp(-t * 58.0)
    sig = (np.sin(2 * np.pi * pitch * t) + 0.35 * np.sin(2 * np.pi * pitch * 1.48 * t)) * env * amp
    idx = (i0 + np.arange(ln)) % N
    buf[idx] += sig


# Playful lively Song scholar's study arpeggio bass & accompaniment (32 beats = 8 bars)
bass_chords = [
    ("D3", "A3", "D4", "Fs4"), ("A3", "E4", "A4", "B4"),
    ("B3", "Fs4", "B4", "D5"), ("A3", "E4", "A4", "Fs4"),
    ("D3", "A3", "D4", "E4"),  ("B3", "Fs4", "A4", "D5"),
    ("E4", "A4", "B4", "E5"),  ("A3", "D4", "Fs4", "A4"),
]
for bar in range(BARS):
    b0 = bar * 4.0
    ch = bass_chords[bar]
    add_guzheng(b0 + 0.0, ch[0], amp=0.20, dur_beats=2.4)
    add_guzheng(b0 + 0.5, ch[1], amp=0.14, dur_beats=1.5)
    add_guzheng(b0 + 1.0, ch[2], amp=0.16, dur_beats=1.6)
    add_guzheng(b0 + 1.5, ch[3], amp=0.13, dur_beats=1.4)
    add_guzheng(b0 + 2.0, ch[1], amp=0.18, dur_beats=2.0)
    add_guzheng(b0 + 2.5, ch[2], amp=0.14, dur_beats=1.4)
    add_guzheng(b0 + 3.0, ch[3], amp=0.15, dur_beats=1.4)
    add_guzheng(b0 + 3.5, ch[2], amp=0.12, dur_beats=1.2)
    # Light playful woodblock rhythm
    add_woodblock(b0 + 0.0, 760.0, 0.065)
    add_woodblock(b0 + 1.5, 1080.0, 0.05)
    add_woodblock(b0 + 2.0, 820.0, 0.06)
    add_woodblock(b0 + 3.0, 1140.0, 0.045)

# Cheerful bouncy pentatonic guzheng lead melody (playful cat-rolling-ink feel!)
melody = [
    (0.0, "A5", 1.0), (1.0, "Fs5", 0.5), (1.5, "E5", 0.5), (2.0, "D5", 1.0), (3.0, "E5", 1.0),
    (4.0, "Fs5", 1.0), (5.0, "A5", 0.5), (5.5, "B5", 0.5), (6.0, "A5", 2.0),
    (8.0, "B5", 1.0), (9.0, "D6", 0.5), (9.5, "B5", 0.5), (10.0, "A5", 1.0), (11.0, "Fs5", 1.0),
    (12.0, "E5", 1.0), (13.0, "Fs5", 0.5), (13.5, "A5", 0.5), (14.0, "E5", 2.0),
    (16.0, "D5", 0.5), (16.5, "E5", 0.5), (17.0, "Fs5", 1.0), (18.0, "A5", 1.0), (19.0, "B5", 1.0),
    (20.0, "D6", 1.0), (21.0, "B5", 0.5), (21.5, "A5", 0.5), (22.0, "Fs5", 2.0),
    (24.0, "E5", 1.0), (25.0, "Fs5", 0.5), (25.5, "A5", 0.5), (26.0, "B5", 1.0), (27.0, "A5", 1.0),
    (28.0, "Fs5", 1.0), (29.0, "E5", 1.0), (30.0, "D5", 2.0),
]
for beat, note, dur in melody:
    add_guzheng(beat, note, amp=0.22, dur_beats=dur + 0.8)

# Gentle soaring xiao counter-melody on alternating bars
xiao_notes = [
    (2.0, "A4", 2.0), (6.0, "E5", 2.0), (10.0, "Fs5", 2.0), (14.0, "A4", 2.0),
    (18.0, "D5", 2.0), (22.0, "B4", 2.0), (26.0, "E5", 2.0), (30.0, "D5", 2.0),
]
for beat, note, dur in xiao_notes:
    add_xiao(beat, note, amp=0.095, dur_beats=dur)

# Soft warm reverb-like circular echo for Song study ambiance
delay_samp = int(0.24 * SR)
buf = buf + 0.22 * np.roll(buf, delay_samp) + 0.10 * np.roll(buf, delay_samp * 2)

# Normalize cleanly with gentle limiter
peak = np.max(np.abs(buf)) + 1e-9
pcm16 = np.int16(np.clip(buf / peak * 0.82, -1.0, 1.0) * 32767)

with wave.open(TMP_WAV, "wb") as wf:
    wf.setnchannels(1)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(pcm16.tobytes())

subprocess.run(
    [FFMPEG, "-y", "-i", TMP_WAV, "-codec:a", "libmp3lame", "-b:a", "64k", OUT_MP3],
    check=True,
    stdout=subprocess.DEVNULL,
    stderr=subprocess.DEVNULL,
)
os.remove(TMP_WAV)
print(f"[BGM] Generated {OUT_MP3} ({os.path.getsize(OUT_MP3)/1024:.1f} KB, {DURATION:.2f}s seamless loop)")

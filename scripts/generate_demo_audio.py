#!/usr/bin/env python3
"""Generate dotter's built-in demo tracks as WAV files.

Every demo track is synthesised here from chord progressions, a bass line,
a simple melody and tiny synthesized drums. No samples, no recordings, no
third-party assets: the output is original audio that this repo has every
right to ship, which is the point of an open-source instance.

Run:  python3 scripts/generate_demo_audio.py
Writes static/demo/*.wav and static/demo/manifest.json (read by server.py
to seed the catalogue on first run).
"""
import json
import math
import os
import random
import struct
import wave

SR = 22050
DURATION = 32.0  # seconds per demo track

# title, artist, album, genre, hue, bpm, root midi note, mode, seed, tags, description, lyrics
TRACKS = [
    ("Midnight Frequency", "Nova Lark", "Signal Bloom", "Electronic", 262, 112, 45, "minor",
     11, "synthwave night-drive", "A slow-burn synth groove about a city that only wakes up after midnight.",
     ["City lights hum below the overpass,\nradio static turning into gold.",
      "Midnight frequency, tune me in,\nlet the bassline pull the dark thin."]),
    ("Glass Garden", "Nova Lark", "Signal Bloom", "Electronic", 190, 104, 41, "minor",
     12, "downtempo plants morning", "Soft pads and a patient beat, for mornings that start slowly.",
     ["Water the glass garden,\nwatch the light come through.",
      "Every small green promise\nis a sky we are growing into."]),
    ("Paper Planes Over July", "fern & field", "Summer Atlas", "Indie Folk", 36, 92, 48, "major",
     21, "acoustic summer road", "Fingerpicked-feel arpeggios about notes folded into planes and thrown at the sky.",
     ["Fold the summer into paper planes,\nwrite your name where the wind explains.",
      "Over July, over the river,\nevery goodbye flies a little nearer."]),
    ("Slow Rivers", "fern & field", "Summer Atlas", "Indie Folk", 160, 84, 43, "major",
     22, "gentle hymn river", "A hymn for moving slowly and arriving anyway.",
     ["Slow rivers know the way home,\nthey never hurry, never roam.",
      "Carry me gently, bend and bend,\nevery river finds its end."]),
    ("Basement Tapes Vol. 3", "KOJO", "Basement Tapes", "Beats", 280, 86, 38, "minor",
     31, "dusty loops instrumental", "Dusty loop science recorded like it was found in a shoebox.",
     ["Dust on the tape, gold in the hiss,\nwe turned a basement into this.",
      "Vol. 3, press play and rewind it,\nthe best hooks are the ones you find hid."]),
    ("Night Bus Window", "Mara Voss", "Driftline", "Ambient", 215, 72, 50, "minor",
     41, "ambient nocturne travel", "Pads and sparse piano-like tones for the last bus home.",
     ["Streetlights smear on the night bus window,\neveryone dreaming in a different tempo.",
      "Hold the rail, watch the city let go,\nhome is a window, home is a glow."]),
    ("Porchlight", "Low Orbit Club", "Porchlight (Single)", "Indie Rock", 18, 118, 43, "major",
     51, "garage warmth evening", "A scrappy guitar-pop song about leaving the light on for someone.",
     ["Leave the porchlight burning,\nleave a chair out on the step.",
      "If you are out there turning\nthrough the dark, come home, come in."]),
    ("Marigold (4am Mix)", "Iris Kaine", "Marigold (Single)", "Pop", 320, 108, 46, "major",
     61, "dancefloor flowers dawn", "House-piano chords for the last dance before sunrise.",
     ["Marigold, open at 4am,\npetals up when the night runs dry.",
      "We planted joy in the gravel\nand it bloomed straight through the sky."]),
]

SCALE = {"major": [0, 2, 4, 5, 7, 9, 11], "minor": [0, 2, 3, 5, 7, 8, 10]}
CHORDS = {
    "major": [(0, 4, 7), (9, 12, 16), (5, 9, 12), (7, 11, 14)],
    "minor": [(0, 3, 7), (8, 12, 15), (10, 14, 17), (7, 11, 14)],
}


def freq(midi):
    return 440.0 * 2 ** ((midi - 69) / 12.0)


def synth(spec, seed):
    rng = random.Random(seed)
    _, _, _, _, _, bpm, root, mode, _, _, _, _ = spec
    scale = SCALE[mode]
    chords = CHORDS[mode]
    beat = 60.0 / bpm
    n = int(SR * DURATION)
    buf = [0.0] * n

    def add(start, dur, fn, amp):
        s0 = int(start * SR)
        s1 = min(n, s0 + int(dur * SR))
        for i in range(s0, s1):
            t = (i - s0) / SR
            buf[i] += amp * fn(t)

    def tone(f, kind):
        def fn(t):
            ph = 2 * math.pi * f * t
            if kind == "sine":
                return math.sin(ph)
            if kind == "tri":
                return 2 * abs(2 * ((f * t) % 1.0) - 1) - 1
            return math.sin(ph) + 0.3 * math.sin(2 * ph)  # keys-ish
        return fn

    melody_deg = 4
    bars = int(DURATION / (beat * 4))
    for bar in range(bars):
        bar_t = bar * beat * 4
        chord = chords[bar % len(chords)]
        # pad: one soft chord per bar
        for iv in chord:
            f = freq(root + 12 + iv)
            add(bar_t, beat * 4, lambda t, f=f: math.sin(2 * math.pi * f * t) * min(1.0, t * 3) * min(1.0, (beat * 4 - t) * 2), 0.055)
        # bass on quarters
        for b in range(4):
            f = freq(root + chord[0] - 12)
            add(bar_t + b * beat, beat * 0.9, tone(f, "sine"), 0.16)
        # kick on quarters, hats on off-8ths, snap on 2 and 4
        for b in range(4):
            add(bar_t + b * beat, 0.12, lambda t: math.sin(2 * math.pi * (120 - 700 * t) * t) * math.exp(-t * 30), 0.22)
            add(bar_t + b * beat + beat * 0.5, 0.18, lambda t: (rng.random() * 2 - 1) * math.exp(-t * 45), 0.07)
            if b in (1, 3):
                add(bar_t + b * beat, 0.1, lambda t: (rng.random() * 2 - 1) * math.exp(-t * 28), 0.1)
        # melody: random walk on the scale, 8th notes with rests
        for step in range(8):
            if rng.random() < 0.38:
                continue
            melody_deg = max(0, min(13, melody_deg + rng.choice([-2, -1, -1, 0, 1, 1, 2])))
            semis = scale[melody_deg % 7] + 12 * (melody_deg // 7)
            f = freq(root + 12 + semis)
            add(bar_t + step * beat * 0.5, beat * 0.48, tone(f, "keys"), 0.09)

    # gentle fade in/out + soft clip + normalise
    fade = int(SR * 0.4)
    for i in range(n):
        env = 1.0
        if i < fade:
            env = i / fade
        elif i > n - fade:
            env = (n - i) / fade
        buf[i] = math.tanh(buf[i] * env * 1.4)
    peak = max(1e-9, max(abs(x) for x in buf))
    return [int(x / peak * 0.82 * 32767) for x in buf]


def main():
    out_dir = os.path.join(os.path.dirname(__file__), "..", "static", "demo")
    os.makedirs(out_dir, exist_ok=True)
    manifest = []
    for idx, spec in enumerate(TRACKS, start=1):
        title, artist, album, genre, hue, bpm, root, mode, seed, tags, desc, lyrics = spec
        samples = synth(spec, seed)
        fname = "track-%02d.wav" % idx
        path = os.path.join(out_dir, fname)
        with wave.open(path, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(struct.pack("<%dh" % len(samples), *samples))
        manifest.append({
            "file": fname, "title": title, "artist": artist, "album": album,
            "genre": genre, "hue": hue, "bpm": bpm, "tags": tags,
            "description": desc, "lyrics": "\n\n".join(lyrics),
            "duration_sec": DURATION,
        })
        print("wrote", fname, title)
    with open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2)
    print("manifest.json with", len(manifest), "tracks")


if __name__ == "__main__":
    main()

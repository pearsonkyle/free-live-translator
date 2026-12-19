"""Render the Mandarin drills offline with the extracted AISHELL-3 voice directory.

Run from the project root with sherpa-onnx, NumPy, praat-parselmouth and ffmpeg installed.
The temporary lexicon fixes neutral tones and connected speech before synthesis.
"""

import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unicodedata

import numpy as np
import parselmouth
from parselmouth.praat import call
import sherpa_onnx as sherpa

MODEL = Path(sys.argv[1])
OUT = Path("public/pronunciation")
OUT.mkdir(exist_ok=True)
SPEAKERS = (6, 10, 13, 58)
lex = {
    row[0]: row[1:]
    for row in map(str.split, (MODEL / "lexicon.txt").read_text().splitlines())
    if row
}
tokens = {line.split()[0] for line in (MODEL / "tokens.txt").read_text().splitlines()}


def numbered(s, tone):
    base = "".join(
        c
        for c in unicodedata.normalize("NFD", s.replace("ü", "v").replace("ǜ", "v"))
        if not unicodedata.combining(c)
    )
    return base + str(tone)


def examples():
    source = (
        Path("src/features/speak/toneDrills.ts")
        .read_text()
        .split("system: 'cantonese',")[0]
    )
    for line in source.splitlines():
        if not line.strip().startswith("item('"):
            continue
        word, reading = re.findall(r"'([^']+)'", line)[:2]
        tones = [json.loads(t) for t in re.findall(r"\[[1-5, ]+\]", line)]
        spoken = [2, 3] if tones[0] == [3, 3] else tones[-1]
        phones = []
        for char, tone in zip(word, spoken, strict=True):
            start, final, boundary = lex[char]
            final = final[:-1] + str(tone)
            assert final in tokens
            phones.extend([start, final, boundary])
        yield (
            word,
            (
                " ".join(
                    numbered(s, t)
                    for s, t in zip(reading.split(), tones[0], strict=True)
                ),
                phones,
            ),
        )


def hz(x, sr):
    a = np.lib.stride_tricks.sliding_window_view(x, int(sr * 0.045))[:: int(sr * 0.01)]
    energy = np.mean(a * a, 1)
    a = a[energy > energy.max() * 0.04]
    n = 2 ** int(np.ceil(np.log2(a.shape[1] * 2)))
    r = np.fft.irfft(abs(np.fft.rfft(a, n=n)) ** 2)[:, : int(sr / 70)]
    r /= r[:, 0, None]
    r[:, : int(sr / 420)] = 0
    return sr / r.argmax(1)[r.max(1) > 0.39]


def intonation(x, sr, tone, sid):
    """Clarify isolated tones on the voiced part only, preserving consonants."""
    snd = parselmouth.Sound(x, sampling_frequency=sr)
    floor, ceiling = (95, 400) if sid in (6, 13) else (65, 270)
    manipulation = call(snd, "To Manipulation", 0.005, floor, ceiling)
    tier = call(manipulation, "Extract pitch tier")
    count = call(tier, "Get number of points")
    if count < 18:
        return None
    times = np.array([call(tier, "Get time from index", i + 1) for i in range(count)])
    values = np.array([call(tier, "Get value at index", i + 1) for i in range(count)])
    # Speaker-specific pitch centre in Hz. Retain a little natural variation.
    centre = {6: 193, 13: 185, 10: 122, 58: 126}[sid]
    shape = {
        1: [2, 2.1, 2, 1.9, 1.7],
        2: [-1, -1.9, -1, 1.8, 5],
        3: [0, -3.7, -5.5, -4, 0.8],
        4: [4.5, 3, 0, -4, -7],
    }[tone]
    # The quiet tail can last longer than the clearly audible vowel.
    anchors = np.linspace(*np.quantile(times, [0.06, 0.78]), 5)
    call(tier, "Remove points between", 0, snd.duration)
    for t, v in zip(times, values):
        deviation = np.clip(12 * np.log2(v / np.median(values)), -6, 6)
        delta = 0.9 * np.interp(t, anchors, shape) + 0.1 * deviation
        call(tier, "Add point", t, centre * 2 ** (delta / 12))
    call([tier, manipulation], "Replace pitch tier")
    result = call(manipulation, "Get resynthesis (overlap-add)")
    return result.values[0].astype(np.float32)


def check_audio(target, tone, sid):
    """Inspect decoded MP3, including files retained by --resume."""
    sound = parselmouth.Sound(str(target))
    peak = np.max(abs(sound.values))
    if not (0.1 < peak < 0.99 and 0.4 < sound.duration < 2.5):
        raise ValueError(f"{target}: check level or duration")
    if tone is None:
        return
    female = sid in (6, 13)
    f = sound.to_pitch(
        time_step=0.005,
        pitch_floor=85 if female else 67,
        pitch_ceiling=350 if female else 210,
    ).selected_array["frequency"]
    voiced = f[f > 0]
    if len(voiced) < 24:
        raise ValueError(f"{target}: less than 120 ms of voicing")
    contour = 12 * np.log2([np.median(b) for b in np.array_split(voiced, 5)])
    contour -= contour[0]
    valid = {
        1: np.ptp(contour) < 2,
        2: contour[-1] > 2,
        3: min(contour) < -1.8 and contour[-1] - min(contour) > 1.4,
        4: contour[-1] < -3,
    }
    if not valid[tone]:
        raise ValueError(f"{target}: check tone {tone}, semitone contour {contour}")


def render(tts, word, sid):
    name = "-".join(format(ord(c), "x") for c in word)
    target = OUT / f"{name}-{sid}.mp3"
    tone = int(words[word][0][-1]) if len(word) == 1 else None
    if "--resume" in sys.argv and target.exists():
        check_audio(target, tone, sid)
        return
    candidates = []
    for i, speed in enumerate(
        (0.82, 0.88, 0.78, 0.94, 0.85, 0.74, 0.8, 0.75, 0.87, 0.81)
    ):
        if len(candidates) >= (5 if len(word) == 1 else 2):
            break
        audio = tts.generate(
            encoded[word] + ("。" if i % 2 else ""), sid=sid, speed=speed
        )
        x = np.asarray(audio.samples, dtype=np.float32)
        sr = audio.sample_rate
        if not np.isfinite(x).all() or np.max(abs(x)) < 0.01:
            continue
        f = hz(x, sr)
        active = np.flatnonzero(abs(x) > 0.007 * np.max(abs(x)))
        if len(f) < 8 or active[-1] - active[0] < sr * (
            0.24 if len(word) == 1 else 0.4
        ):
            continue
        score = abs(len(f) - (32 if len(word) == 1 else 55)) / 40
        if len(word) == 1:
            pitch = 12 * np.log2([np.median(b) for b in np.array_split(f, 5)])
            ideal = {
                1: [0, 0, 0, 0, 0],
                2: [0, -1, 0, 2, 4],
                3: [0, -3, -4, -3, 0],
                4: [0, -1, -4, -7, -10],
            }[tone]
            residual = pitch - ideal
            score += 0.1 * np.std(residual)
            x = intonation(x, sr, tone, sid)
            if x is None:
                continue
            measured = hz(x, sr)
            if len(measured) < 8:
                continue
            contour = 12 * np.log2([np.median(b) for b in np.array_split(measured, 5)])
            score += np.std(contour - ideal) + max(0, 18 - len(measured)) / 5
        candidates.append((score, x))
    if not candidates:
        raise ValueError((word, sid))
    for index, (_, x) in enumerate(sorted(candidates, key=lambda pair: pair[0])):
        try:
            encode(x, sr, target, tone, sid)
            return
        except ValueError:
            if index == len(candidates) - 1:
                raise


def encode(x, sr, target, tone, sid):
    # Retain consonants and quiet endings. The extra silence survives MP3 playback.
    active = np.flatnonzero(abs(x) > 0.007 * np.max(abs(x)))
    x = x[max(0, active[0] - sr // 10) : active[-1] + sr // 6]
    assert len(x) > sr * 0.24
    x *= min(0.78 / np.max(abs(x)), 0.1 / np.sqrt(np.mean(x * x)))
    x = np.pad(x, (sr // 16, sr // 7))
    temp = target.with_suffix(".tmp.mp3")
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(sr),
            "-ac",
            "1",
            "-i",
            "pipe:0",
            "-ar",
            "24000",
            "-b:a",
            "64k",
            str(temp),
        ],
        input=x.tobytes(),
        check=True,
    )
    try:
        check_audio(temp, tone, sid)
        temp.replace(target)
    finally:
        temp.unlink(missing_ok=True)


words = dict(examples())
with tempfile.TemporaryDirectory() as tmp:
    vocab = Path(tmp) / "lexicon.txt"
    # Sherpa consumes one lexicon entry per character, even for two-syllable words.
    # Different occurrences of the same character may carry different tones.
    symbols = {}
    encoded = {}
    for word, (_, phones) in words.items():
        syllables = [tuple(phones[i : i + 3]) for i in range(0, len(phones), 3)]
        encoded[word] = "".join(
            symbols.setdefault(syl, chr(0x5600 + len(symbols))) for syl in syllables
        )
    vocab.write_text(
        "".join(char + " " + " ".join(syl) + "\n" for syl, char in symbols.items())
    )
    vits = sherpa.OfflineTtsVitsModelConfig(
        model=str(MODEL / "model.onnx"),
        tokens=str(MODEL / "tokens.txt"),
        lexicon=str(vocab),
    )
    model = sherpa.OfflineTtsModelConfig(vits=vits, num_threads=1)
    tts = sherpa.OfflineTts(sherpa.OfflineTtsConfig(model=model, max_num_sentences=1))
    for word, (reading, phones) in words.items():
        print(word, reading, *phones, flush=True)
        for sid in SPEAKERS:
            render(tts, word, sid)
Path("src/features/words/drillReadings.json").write_text(
    json.dumps({w: r for w, (r, _) in words.items()}, ensure_ascii=False, indent=2)
    + "\n"
)

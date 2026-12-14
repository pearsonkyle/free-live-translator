"""
Records the word sounds pack: every clip in several takes, each take
transcribed by SenseVoice so that scripts/sounds/pick.mts can keep the best.

Main voice: Matcha-TTS trained on the Baker corpus (sherpa-onnx
matcha-icefall-zh-baker, with the vocos-22khz-univ vocoder). Its lexicon is
plain numbered pinyin (中 → zhong1), so a reading can be forced exactly:
each syllable is written as a rare placeholder character whose lexicon entry
is that toned syllable, and the clip says the dictionary's reading (银行
yín háng, 便宜 pián yi) instead of the front end's guess. Tone changes are
applied first (你好 ní hǎo, 不对 bú duì, 一起 yì qǐ), as
src/engines/pitch/tones.ts spokenWordTones does. Baker rarely says a neutral
tone outside particles and suffixes (子 么 了 的 们 吗…), so other neutral
syllables take their character's own tone (朋友 péng yǒu), as Baker's own
lexicon does.

Second voice, for the clips Baker says wrong in every take (三 as cān, 饭 as
dàn): Kokoro v1.1 (sherpa-onnx kokoro-multi-lang-v1_1), forced the same way.
Its lexicon spells a syllable in zhuyin with a tone digit (中 → ㄓ 中 1); the
spelling of each pinyin syllable is the one most of its characters have in
Kokoro's lexicon. Erhua joins its syllable (哪儿 → ㄋ ㄚ R 3).

The decoder samples noise, so every take differs a little.

usage: python -I scripts/sounds/record.py VOICE_DIR SENSEVOICE_DIR ITEMS.json OUT_DIR
           [--vocoder vocos-22khz-univ.onnx] [--speakers 39,57] [--takes 4] [--speed 0.9]
           [--threads 4] [--only unheard.tsv]
  VOICE_DIR: the unpacked matcha-icefall-zh-baker (needs --vocoder) or
             kokoro-multi-lang-v1_1 release archive
  --speakers: Kokoro speaker ids; each take uses the next one in turn
  --only: record just the clips whose ids start the lines of this file (the
          unheard.tsv that pick.mts writes), adding takes after those in OUT_DIR
  SENSEVOICE_DIR: sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17
  ITEMS.json: from scripts/sounds/list.mjs
Writes OUT_DIR/<id>.<take>.wav and OUT_DIR/takes.json, where each take says
which voice and speaker made it.
"""
import argparse
import json
import os
import re

import numpy as np
import sherpa_onnx
import soundfile as sf

parser = argparse.ArgumentParser()
parser.add_argument('voice')
parser.add_argument('sensevoice')
parser.add_argument('items')
parser.add_argument('out')
parser.add_argument('--takes', type=int, default=4)
parser.add_argument('--speed', type=float, default=0.9)
parser.add_argument('--threads', type=int, default=4)
parser.add_argument('--only')
parser.add_argument('--vocoder')
parser.add_argument('--speakers', default='0')
args = parser.parse_args()
KOKORO = os.path.exists(os.path.join(args.voice, 'voices.bin'))
VOICE = 'kokoro' if KOKORO else 'baker'
if not KOKORO and not args.vocoder:
    parser.error('the Baker voice needs --vocoder')
speakers = [int(s) for s in args.speakers.split(',')] if KOKORO else [0]

# Neutral-tone syllables Baker learned (from how often its lexicon uses them).
NEUTRAL_OK = {'zi', 'er', 'de', 'tou', 'zhe', 'le', 'me', 'men', 'ba', 'huo', 'ma', 'bo', 'shang', 'shi',
              'la', 'da', 'ne', 'li'}
SYLLABLE = re.compile(r'^([a-zv]+?)([1-5])$')


def split_syllable(token):
    m = SYLLABLE.match(token.lower().replace('u:', 'v'))
    return (m.group(1), int(m.group(2))) if m else None


def spoken_tones(word, tones):
    out = list(tones)
    for i in range(len(out) - 2, -1, -1):
        if tones[i] == 3 and tones[i + 1] == 3:
            out[i] = 2
    chars = list(word)
    if len(chars) == len(tones):
        for i in range(len(chars) - 1):
            nxt = tones[i + 1]
            if chars[i] == '不' and tones[i] == 4 and nxt == 4:
                out[i] = 2
            elif (chars[i] == '一' and tones[i] == 1 and (i == 0 or chars[i - 1] != '第')
                  and chars[i + 1] != '月' and 1 <= nxt <= 4):
                out[i] = 2 if nxt == 4 else 4
    return out


def read_lexicon(path):
    lexicon = {}
    for line in open(path, encoding='utf-8'):
        parts = line.split()
        if len(parts) >= 2 and parts[0] not in lexicon:
            lexicon[parts[0]] = parts[1:]
    return lexicon


lexicon_path = os.path.join(args.voice, 'lexicon-zh.txt' if KOKORO else 'lexicon.txt')
lexicon = read_lexicon(lexicon_path)
tokens = {line.split()[0] for line in open(os.path.join(args.voice, 'tokens.txt'), encoding='utf-8') if line.strip()}
listing = json.load(open(args.items, encoding='utf-8'))


def baker_tokens(word, pinyin):
    """Baker tokens for a reading, one list per spoken syllable."""
    parts = []
    for token in pinyin.split():
        if token == 'r5' and parts:
            parts.append(['er', 2])  # Baker says erhua as a light 儿: 哪儿 na3 er2
            continue
        split = split_syllable(token)
        if split is None:
            raise ValueError(f'not pinyin: {token!r} in {word} {pinyin}')
        parts.append([split[0], split[1]])
    letters = list(word)
    if len(letters) == len(parts):
        said = spoken_tones(word, [p[1] for p in parts])
        for part, tone in zip(parts, said):
            part[1] = tone
    out = []
    for i, (syllable, tone) in enumerate(parts):
        if tone == 5 and syllable not in NEUTRAL_OK:
            own = lexicon.get(letters[i]) if len(letters) == len(parts) else None
            own = split_syllable(own[0]) if own and len(own) == 1 else None
            tone = own[1] if own and own[0] == syllable else 5
        token = syllable if tone == 5 else f'{syllable}{tone}'
        if token not in tokens:
            raise KeyError(f'Baker has no token {token} ({word} {pinyin})')
        out.append(token)
    return out


# Kokoro's spelling of each toneless syllable: the one most of the characters
# with that reading have in its lexicon (a polyphone's other reading loses the vote).
votes = {}
for syllable, chars in listing['heardAs'].items():
    count = {}
    for char in chars:
        entry = lexicon.get(char) if KOKORO else None
        if entry and len(entry) >= 2 and entry[-1].isdigit():
            phones = tuple(entry[:-1])
            count[phones] = count.get(phones, 0) + 1
    if count:
        votes[syllable] = max(count, key=count.get)


def kokoro_tokens(word, pinyin):
    """Kokoro phones for a reading, one string per spoken syllable."""
    parts = []
    for token in pinyin.split():
        if token == 'r5' and parts:
            parts[-1][2] = True
            continue
        split = split_syllable(token)
        if split is None:
            raise ValueError(f'not pinyin: {token!r} in {word} {pinyin}')
        parts.append([split[0], split[1], False])
    letters = list(word.replace('儿', '') if any(p[2] for p in parts) else word)
    if len(letters) == len(parts):
        for part, tone in zip(parts, spoken_tones(''.join(letters), [p[1] for p in parts])):
            part[1] = tone
    out = []
    for syllable, tone, erhua in parts:
        if syllable not in votes:
            raise KeyError(f'Kokoro has no spelling for {syllable} ({word} {pinyin})')
        out.append(' '.join([*votes[syllable], *(['R'] if erhua else []), str(tone)]))
    return out


# Placeholders: characters in no multi-character word of the segmenter's
# dictionary or the lexicon, so that each one stays a word of its own.
in_words = set()
for name in ('jieba.dict.utf8', 'user.dict.utf8'):
    path = os.path.join(args.voice, 'dict', name)
    if os.path.exists(path):
        for line in open(path, encoding='utf-8'):
            head = line.split(' ', 1)[0]
            if len(head) > 1:
                in_words.update(head)
for head in lexicon:
    if len(head) > 1:
        in_words.update(head)
pool = [chr(c) for c in range(0x9FA5, 0x4E00, -1) if chr(c) not in in_words]
placeholders = {}


def placeholder(token):
    if token not in placeholders:
        placeholders[token] = pool[len(placeholders)]
    return placeholders[token]


items = listing['items']
texts = {}
skipped = []
spell = kokoro_tokens if KOKORO else baker_tokens
for item in items:
    try:
        # Each voice ends the word with the stop it was compared with in docs/learning/word-sounds.md.
        texts[item['id']] = ''.join(placeholder(t) for t in spell(item['word'], item['pinyin'])) + (
            '.' if KOKORO else '。')
    except KeyError as error:
        skipped.append(error.args[0])  # a syllable the voice never learned (shei2, zhei4): the app keeps its own voice
for line in skipped:
    print('skipped:', line)
items = [item for item in items if item['id'] in texts]
recorded = {'runs': {}, 'takes': {}}
if args.only:
    wanted = {line.split('\t', 1)[0].strip() for line in open(args.only, encoding='utf-8') if line.strip()}
    items = [item for item in items if item['id'] in wanted]
    recorded = json.load(open(os.path.join(args.out, 'takes.json'), encoding='utf-8'))

os.makedirs(args.out, exist_ok=True)
used = set(placeholders.values())
forced_lexicon = os.path.join(args.out, f'lexicon-{VOICE}.txt')
with open(forced_lexicon, 'w', encoding='utf-8') as f:
    for token, char in placeholders.items():
        f.write(f'{char} {token}\n')
    for line in open(lexicon_path, encoding='utf-8'):
        if not set(line.split(' ', 1)[0]) & used:
            f.write(line)

if KOKORO:
    model = sherpa_onnx.OfflineTtsModelConfig(
        kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
            model=os.path.join(args.voice, 'model.onnx'),
            voices=os.path.join(args.voice, 'voices.bin'),
            tokens=os.path.join(args.voice, 'tokens.txt'),
            lexicon=forced_lexicon,
            data_dir=os.path.join(args.voice, 'espeak-ng-data'),
            dict_dir=os.path.join(args.voice, 'dict')),
        num_threads=args.threads)
else:
    model = sherpa_onnx.OfflineTtsModelConfig(
        matcha=sherpa_onnx.OfflineTtsMatchaModelConfig(
            acoustic_model=os.path.join(args.voice, 'model-steps-3.onnx'),
            vocoder=args.vocoder,
            tokens=os.path.join(args.voice, 'tokens.txt'),
            lexicon=forced_lexicon,
            dict_dir=os.path.join(args.voice, 'dict')),
        num_threads=args.threads)
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=model, max_num_sentences=1))
recogniser = sherpa_onnx.OfflineRecognizer.from_sense_voice(
    model=os.path.join(args.sensevoice, 'model.int8.onnx'),
    tokens=os.path.join(args.sensevoice, 'tokens.txt'),
    language='zh', use_itn=False, num_threads=args.threads)


def speech_seconds(samples, rate):
    level = np.abs(samples)
    loud = np.where(level > max(0.02, level.max() * 0.06))[0]
    return float((loud[-1] - loud[0]) / rate) if len(loud) else 0.0


takes = recorded['takes']
for n, item in enumerate(items):
    takes[item['id']] = takes.get(item['id'], [])
    first = len(takes[item['id']])
    for take in range(first, first + args.takes):
        speaker = speakers[(take - first) % len(speakers)]
        audio = tts.generate(texts[item['id']], sid=speaker, speed=args.speed)
        samples = np.asarray(audio.samples, dtype=np.float32)
        sf.write(os.path.join(args.out, f"{item['id']}.{take}.wav"), samples, audio.sample_rate,
                 subtype='PCM_16')
        stream = recogniser.create_stream()
        stream.accept_waveform(audio.sample_rate, samples)
        recogniser.decode_stream(stream)
        takes[item['id']].append({'heard': stream.result.text.strip(),
                                  'seconds': round(speech_seconds(samples, audio.sample_rate), 3),
                                  'voice': VOICE, 'speaker': speaker, 'speed': args.speed})
    if n % 200 == 0:
        print(f'{n}/{len(items)}', flush=True)

run = recorded['runs'].setdefault(VOICE, {'texts': {}})
run.update(speed=args.speed, skipped=skipped)
run['texts'].update({item['id']: texts[item['id']] for item in items})
json.dump(recorded, open(os.path.join(args.out, 'takes.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print(f'{len(items)} clips, {args.takes} takes each, {len(placeholders)} syllables')

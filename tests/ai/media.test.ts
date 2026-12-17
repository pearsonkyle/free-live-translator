import { describe, expect, it } from 'vitest';
import { toWire } from '../../src/ai/client';
import { fitHistory, withoutMedia } from '../../src/ai/conversation';
import {
  AttachError,
  encodeWav,
  fitSize,
  MAX_SECONDS,
  mediaKindOf,
  prepareAttachment,
  toBase64,
  type MediaDeps,
} from '../../src/ai/media';
import { withState } from '../../src/ai/prompt';
import { mediaFor, parseAiConfig } from '../../src/ai/config';
import type { Attachment, ChatMessage } from '../../src/ai/types';

const RATE = 16_000;

function fakeDeps(samples: Float32Array): MediaDeps {
  return {
    decodeAudio: () => Promise.resolve(samples),
    toJpeg: () => Promise.resolve(new Uint8Array([0xff, 0xd8, 0xff]).buffer),
  };
}

function file(name: string, type: string, bytes = 10): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe('attached pictures and sound', () => {
  it('knows a file by its type, or by its name when the type is missing', () => {
    expect(mediaKindOf(file('a.jpg', 'image/jpeg'))).toBe('image');
    expect(mediaKindOf(file('IMG_1.HEIC', ''))).toBe('image');
    expect(mediaKindOf(file('voice.m4a', ''))).toBe('audio');
    expect(mediaKindOf(file('memo.webm', 'video/webm'))).toBe('audio');
    expect(mediaKindOf(file('notes.pdf', 'application/pdf'))).toBeNull();
  });

  it('writes a 16-bit mono WAV', () => {
    const wav = new DataView(encodeWav(new Float32Array([0, 1, -1, 2]), RATE));
    const text = (offset: number): string =>
      String.fromCharCode(...new Uint8Array(wav.buffer, offset, 4));
    expect(text(0)).toBe('RIFF');
    expect(text(8)).toBe('WAVE');
    expect(wav.getUint16(22, true)).toBe(1);
    expect(wav.getUint32(24, true)).toBe(RATE);
    expect(wav.getUint32(40, true)).toBe(8);
    expect(wav.getInt16(44, true)).toBe(0);
    expect(wav.getInt16(46, true)).toBe(0x7fff);
    expect(wav.getInt16(48, true)).toBe(-0x8000);
    // Clipped, not wrapped.
    expect(wav.getInt16(50, true)).toBe(0x7fff);
  });

  it('shrinks big pictures and keeps small ones', () => {
    expect(fitSize(4032, 3024)).toEqual([1024, 768]);
    expect(fitSize(3024, 4032)).toEqual([768, 1024]);
    expect(fitSize(640, 400)).toEqual([640, 400]);
  });

  it('turns a picture into a JPEG', async () => {
    const attached = await prepareAttachment(
      file('sign.heic', 'image/heic'),
      ['image'],
      fakeDeps(new Float32Array()),
    );
    expect(attached).toMatchObject({ kind: 'image', mime: 'image/jpeg', name: 'sign.heic' });
    expect(new Uint8Array(attached.data)[0]).toBe(0xff);
  });

  it('cuts sound to the limit and says how long it is', async () => {
    const long = new Float32Array((MAX_SECONDS + 5) * RATE).fill(0.1);
    const attached = await prepareAttachment(
      file('talk.m4a', 'audio/mp4'),
      ['audio'],
      fakeDeps(long),
    );
    expect(attached).toMatchObject({ kind: 'audio', mime: 'audio/wav', seconds: MAX_SECONDS });
    expect(attached.data.byteLength).toBe(44 + MAX_SECONDS * RATE * 2);
  });

  it('refuses what the model cannot take, files too big and files it cannot read', async () => {
    const deps = fakeDeps(new Float32Array(10));
    await expect(prepareAttachment(file('a.mp3', 'audio/mpeg'), ['image'], deps)).rejects.toEqual(
      new AttachError('unsupported'),
    );
    await expect(
      prepareAttachment(file('big.png', 'image/png', 41 * 1024 * 1024), ['image'], deps),
    ).rejects.toEqual(new AttachError('too-big'));
    const broken: MediaDeps = { ...deps, decodeAudio: () => Promise.reject(new Error('no')) };
    await expect(
      prepareAttachment(file('a.mp3', 'audio/mpeg'), ['audio'], broken),
    ).rejects.toMatchObject({ problem: 'unreadable' });
  });

  it('encodes base64 in slices', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => i % 256);
    expect(atob(toBase64(bytes.buffer)).length).toBe(100_000);
    expect(toBase64(new Uint8Array([104, 105]).buffer)).toBe('aGk=');
  });
});

describe('sending pictures and sound', () => {
  const picture: Attachment = {
    kind: 'image',
    mime: 'image/jpeg',
    data: new Uint8Array([104, 105]).buffer,
    name: 'sign.jpg',
  };
  const clip: Attachment = {
    kind: 'audio',
    mime: 'audio/wav',
    data: new Uint8Array([1, 2, 3]).buffer,
    name: 'clip.wav',
    seconds: 2,
  };
  const asked: ChatMessage = {
    role: 'user',
    content: 'What is this?',
    attachments: [picture, clip],
  };

  it('sends OpenAI parts to a server', () => {
    expect(toWire([asked])).toEqual([
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,aGk=' } },
          { type: 'input_audio', input_audio: { data: 'AQID', format: 'wav' } },
          { type: 'text', text: 'What is this?' },
        ],
      },
    ]);
  });

  it('sends the bytes themselves to the model in this browser', () => {
    expect(toWire([asked], 'wllama')).toEqual([
      {
        role: 'user',
        content: [
          { type: 'image', data: picture.data },
          { type: 'audio', data: clip.data },
          { type: 'text', text: 'What is this?' },
        ],
      },
    ]);
  });

  it('keeps plain questions as plain text', () => {
    expect(toWire([{ role: 'user', content: 'hi', attachments: [] }])).toEqual([
      { role: 'user', content: 'hi' },
    ]);
  });

  it('counts a picture against the context', () => {
    const older: ChatMessage = { role: 'user', content: 'Earlier question' };
    const reply: ChatMessage = { role: 'assistant', content: 'Earlier answer' };
    const withPicture: ChatMessage = { role: 'user', content: 'Now', attachments: [picture] };
    // Room for the new question alone only when the picture is counted.
    expect(fitHistory([older, reply, withPicture], 320)).toEqual([withPicture]);
    expect(fitHistory([older, reply, { role: 'user', content: 'Now' }], 320)).toHaveLength(3);
  });

  it('leaves an earlier picture out, with a note where it was', () => {
    expect(withoutMedia(asked)).toEqual({
      role: 'user',
      content: 'What is this?\n[Attached then: picture sign.jpg, sound clip clip.wav]',
    });
    const plain: ChatMessage = { role: 'assistant', content: 'Hi' };
    expect(withoutMedia(plain)).toBe(plain);
  });

  it('asks the model to copy the Chinese and leave readings to the dictionary', () => {
    const text = withState('What does it say?', '- Page: /learn', ['image']);
    expect(text).toContain('[Attached by the learner]');
    expect(text).toContain('call explain_text');
    expect(text).toContain('Do not open any page');
    expect(text.endsWith('[The learner]\nWhat does it say?')).toBe(true);
    expect(withState('Hi', '', [])).toBe('Hi');
  });
});

describe('which models take pictures and sound', () => {
  it('comes from the catalog for a model in this browser', () => {
    const config = { ...parseAiConfig(null), provider: 'browser' as const };
    expect(mediaFor({ ...config, browserModel: 'mo-lfm3-omni-iq4-xs-v1' })).toEqual([
      'image',
      'audio',
    ]);
    expect(mediaFor({ ...config, browserModel: 'lfm3-1.7b-q4' })).toEqual([]);
  });

  it('is what the learner says for a server, and nothing when off', () => {
    const saved = parseAiConfig(
      JSON.stringify({ provider: 'server', serverMedia: ['audio', 'video', 'image'] }),
    );
    expect(saved.serverMedia).toEqual(['image', 'audio']);
    expect(mediaFor(saved)).toEqual(['image', 'audio']);
    expect(mediaFor({ ...saved, provider: 'off' })).toEqual([]);
    expect(parseAiConfig(null).serverMedia).toEqual([]);
  });
});

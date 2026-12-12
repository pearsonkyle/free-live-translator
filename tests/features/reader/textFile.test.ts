import { describe, expect, it } from 'vitest';
import { isSubtitle, subtitleText, textOfFile } from '../../../src/features/reader/textFile';

describe('text from files', () => {
  it('keeps the lines of an SRT file without numbers, timings, tags or repeats', () => {
    const srt = [
      '﻿1',
      '00:00:01,000 --> 00:00:02,500',
      '<i>你好！</i>',
      '',
      '2',
      '00:00:02,500 --> 00:00:04,000',
      '你好！',
      '',
      '3',
      '00:00:04,000 --> 00:00:06,000',
      '{\\an8}我在银行工作。',
      '你呢？',
      '',
    ].join('\r\n');
    expect(subtitleText(srt)).toBe('你好！\n我在银行工作。\n你呢？');
  });

  it('skips the WebVTT header, notes and cue settings', () => {
    const vtt = [
      'WEBVTT',
      'Kind: captions',
      '',
      'NOTE made by hand',
      'over two lines',
      '',
      'intro',
      '00:01.000 --> 00:02.000 line:0',
      '早上好',
      '',
      '00:02.000 --> 00:03.000',
      '<c.yellow>喝咖啡吗？</c>',
    ].join('\n');
    expect(subtitleText(vtt)).toBe('intro\n早上好\n喝咖啡吗？');
  });

  it('reads text files as they are, subtitles by their extension', () => {
    expect(isSubtitle('clip.SRT')).toBe(true);
    expect(isSubtitle('notes.txt')).toBe(false);
    expect(textOfFile('notes.txt', '﻿第一行\r\n第二行\n')).toBe('第一行\n第二行');
    expect(textOfFile('a.vtt', 'WEBVTT\n\n00:01.000 --> 00:02.000\n你好')).toBe('你好');
  });
});

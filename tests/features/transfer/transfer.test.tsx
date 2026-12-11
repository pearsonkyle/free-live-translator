import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeFrames, parseFrame } from '../../../src/data/qrFrames';
import { exportWords } from '../../../src/features/transfer/exportWords';
import { newCardRow } from '../../../src/engines/srs/srs';
import { renderApp } from '../../app/renderApp';
import { fixtureDictionary } from '../../engines/fixtures';
import { word } from '../../data/rows';
import { learningFixtures } from '../words/learningSetup';

const fixtures = learningFixtures();

afterEach(() => {
  vi.restoreAllMocks();
});

/** Catches the file a download would save. */
function catchDownloads(): File[] {
  const files: File[] = [];
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    files.push(blob as File);
    return 'blob:test';
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  return files;
}

describe('flashcard files', () => {
  it('exports the words in review for Anki and Pleco', async () => {
    const user = userEvent.setup();
    const files = catchDownloads();
    await fixtures.database.cards.bulkPut([
      newCardRow({ word: '银行', face: 'recognise', lang: 'zh-Hans', decks: ['hsk2'] }, 1),
      newCardRow({ word: '银行', face: 'listen', lang: 'zh-Hans', decks: ['hsk2'] }, 2),
      newCardRow({ word: '唔该', face: 'recognise', lang: 'zh-HK', decks: ['cantonese'] }, 3),
    ]);
    renderApp('/me/transfer');
    const section = await screen.findByRole('region', { name: 'Anki and Pleco' });
    await user.click(within(section).getByRole('button', { name: 'Export for Anki' }));
    expect(await within(section).findByText('Exported 2 words.')).toBeInTheDocument();
    const anki = await files[0]?.text();
    expect(anki).toContain('银行\t銀行\tyín háng\tngan4 hong4\tbank\t\thsk2\thsk2 mandarin');
    expect(anki).toContain('唔该\t唔該\t\tm4 goi1\tthank you (for a service); please; excuse me');
    expect(files[0]?.name).toMatch(/^chinese-words-anki-\d{4}-\d{2}-\d{2}\.txt$/);

    await user.click(within(section).getByRole('button', { name: 'Export for Pleco' }));
    await waitFor(() => {
      expect(files).toHaveLength(2);
    });
    expect(await files[1]?.text()).toBe(
      '//Learn Chinese\n银行[銀行]\tyín háng\tbank\n唔该[唔該]\t\tthank you (for a service); please; excuse me\n',
    );
  });

  it('says when there is nothing to export', async () => {
    const user = userEvent.setup();
    catchDownloads();
    renderApp('/me/transfer');
    const section = await screen.findByRole('region', { name: 'Anki and Pleco' });
    await user.click(within(section).getByRole('button', { name: 'Export for Anki' }));
    expect(
      await within(section).findByText('There are no words in review to export yet.'),
    ).toBeInTheDocument();
  });

  it('imports a pasted list into review', async () => {
    const user = userEvent.setup();
    renderApp('/me/transfer');
    const section = await screen.findByRole('region', { name: 'Anki and Pleco' });
    await user.type(
      within(section).getByLabelText('Or paste the list'),
      '工作{enter}銀行{enter}嘅',
    );
    await user.click(within(section).getByRole('button', { name: 'Read the list' }));
    expect(
      await within(section).findByText('Found 3 words, 2 in the dictionary.'),
    ).toBeInTheDocument();
    await user.click(within(section).getByRole('button', { name: 'Add 3 to review' }));
    expect(await within(section).findByText('Added 3 words to review.')).toBeInTheDocument();
    expect(await fixtures.database.cards.get('银行|recognise|zh-Hans')).toMatchObject({
      decks: ['import'],
    });
    expect(await fixtures.database.words.get('工作')).toMatchObject({
      status: 'review',
      source: 'import',
      romanisation: 'gōng zuò',
    });
  });

  it('writes what is known about each word', () => {
    const cards = [
      newCardRow({ word: '工作', face: 'recognise', lang: 'zh-Hans', decks: ['saved'] }, 1),
      {
        ...newCardRow({ word: '茶', face: 'recognise', lang: 'zh-Hans', decks: [] }, 2),
        suspended: true,
      },
    ];
    const saved = new Map([
      ['工作', word('工作', 1, { sentence: '我在工作。', source: 'reader' })],
    ]);
    expect(exportWords(cards, saved, fixtureDictionary())).toEqual([
      {
        simplified: '工作',
        traditional: '工作',
        pinyin: 'gōng zuò',
        jyutping: 'gung1 zok3',
        gloss: 'to work; job; work',
        sentence: '我在工作。',
        source: 'reader',
        tags: ['saved', 'mandarin'],
      },
    ]);
  });
});

describe('QR transfer', () => {
  it('shows the backup as a loop of codes', async () => {
    const user = userEvent.setup();
    renderApp('/me/transfer');
    const section = await screen.findByRole('region', { name: 'Move with QR codes' });
    await user.click(within(section).getByRole('button', { name: 'Show codes' }));
    expect(
      await within(section).findByRole('img', { name: /^QR code 1 of \d+$/ }),
    ).toBeInTheDocument();
    await user.click(within(section).getByRole('button', { name: 'Stop' }));
    expect(within(section).getByRole('button', { name: 'Scan codes' })).toBeInTheDocument();
  });

  it('explains when there is no camera to scan with', async () => {
    const user = userEvent.setup();
    renderApp('/me/transfer');
    const section = await screen.findByRole('region', { name: 'Move with QR codes' });
    await user.click(within(section).getByRole('button', { name: 'Scan codes' }));
    expect(await within(section).findByRole('alert')).toHaveTextContent(
      'This browser cannot read QR codes from the camera',
    );
  });

  it('draws frames as QR codes that read back exactly', () => {
    const bytes = new Uint8Array(1500).map((_, i) => (i * 37 + 11) % 256);
    for (const frame of makeFrames(bytes, 'TEST1')) {
      const { modules } = QRCode.create(frame, { errorCorrectionLevel: 'L' });
      const scale = 4;
      const quiet = 4;
      const side = (modules.size + quiet * 2) * scale;
      const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
      for (let y = 0; y < modules.size; y += 1) {
        for (let x = 0; x < modules.size; x += 1) {
          if (!modules.get(y, x)) continue;
          for (let dy = 0; dy < scale; dy += 1) {
            for (let dx = 0; dx < scale; dx += 1) {
              const at = (((y + quiet) * scale + dy) * side + (x + quiet) * scale + dx) * 4;
              pixels[at] = 0;
              pixels[at + 1] = 0;
              pixels[at + 2] = 0;
            }
          }
        }
      }
      const read = jsQR(pixels, side, side);
      expect(read?.data).toBe(frame);
      expect(parseFrame(read?.data ?? '')).not.toBeNull();
    }
  });
});

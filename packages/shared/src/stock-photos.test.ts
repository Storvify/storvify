import { describe, expect, it, vi } from 'vitest';
import { pexelsUrlFromFileName, pickPhoto, resolvePhoto, slideLayout, type LibraryPhoto } from './stock-photos';

const album: LibraryPhoto = { id: 'a', url: 'https://x/library/a.jpg', hasPeople: false };
const hands: LibraryPhoto = { id: 'h', url: 'https://x/library/h.jpg', hasPeople: true };

describe('valg af foto', () => {
  it('et id, der ikke er i biblioteket, giver intet foto', () => {
    expect(pickPhoto([album], { photoId: 'findes-ikke', photoFocus: 'left', photoEdit: '' })).toBeNull();
  });

  it('et foto med mennesker redigeres aldrig', () => {
    const choice = pickPhoto([hands], { photoId: 'h', photoFocus: 'right', photoEdit: 'remove the cup' });
    expect(choice?.edit).toBe('');
  });
});

describe('redigering', () => {
  it('bruger originalen, når ægthedstjekket afviser, eller redigeringen fejler', async () => {
    const choice = { photo: album, focus: 'center' as const, edit: 'warmer evening light' };
    const rejected = await resolvePhoto(choice, {
      edit: async () => 'https://x/library-edits/a.jpg',
      check: async () => false,
    });
    expect(rejected).toEqual({ src: album.url, edited: false, rejected: true });

    const failed = await resolvePhoto(choice, {
      edit: async () => {
        throw new Error('402');
      },
      check: vi.fn(),
    });
    expect(failed).toMatchObject({ src: album.url, edited: false, rejected: true });
    expect(failed.error).toBeDefined();
  });
});

describe('kildelink fra filnavnet', () => {
  it('giver Pexels-siden ud fra en download derfra, og intet for andre navne', () => {
    expect(pexelsUrlFromFileName('pexels-olly-3768911.jpg')).toBe('https://www.pexels.com/photo/3768911/');
    expect(pexelsUrlFromFileName('pexels-photo-3768911.jpeg')).toBe('https://www.pexels.com/photo/3768911/');
    expect(pexelsUrlFromFileName('pexels-anna-2-3768911 (1).jpg')).toBe('https://www.pexels.com/photo/3768911/');
    expect(pexelsUrlFromFileName('IMG_1234.jpg')).toBeNull();
  });
});

describe('opsætning af et billede', () => {
  it('bruger kun overlay eller type uden foto', () => {
    expect(slideLayout('split', false)).toBe('overlay');
    expect(slideLayout('type', false)).toBe('type');
    expect(slideLayout('split', true)).toBe('split');
  });
});

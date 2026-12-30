import { beforeEach, describe, expect, it, vi } from 'vitest';

const fs = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ path: `${col}/${id}` })),
  getDoc: vi.fn(),
  setDoc: vi.fn(() => Promise.resolve()),
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
}));
vi.mock('firebase/firestore', () => fs);

import { resolveEntityImage } from '@/lib/image-service';

const db = {} as never;
const miss = { exists: () => false };

describe('entity images', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uses the cached image when there is one, and writes nothing', async () => {
    fs.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ imageUrl: 'https://cached/x.jpg' }) });
    expect(await resolveEntityImage(db, 'Mount Everest', 'Geo')).toBe('https://cached/x.jpg');
    expect(fs.doc).toHaveBeenCalledWith(db, 'cachedEntities', 'mount_everest');
    expect(fs.setDoc).not.toHaveBeenCalled();
  });

  it('turns a TMDB path hint into a full TMDB image URL', async () => {
    fs.getDoc.mockResolvedValueOnce(miss);
    expect(await resolveEntityImage(db, 'Dune', 'Films', '/abc.jpg')).toBe('https://image.tmdb.org/t/p/w1280/abc.jpg');
  });

  it('puts a word hint into the image URL, encoded', async () => {
    fs.getDoc.mockResolvedValueOnce(miss);
    const url = await resolveEntityImage(db, 'Tokyo', 'Cities', 'night skyline');
    expect(url).toContain('images.unsplash.com');
    expect(url).toContain('q=night%20skyline');
  });

  it('falls back to a picture seeded by the name, and caches it', async () => {
    fs.getDoc.mockResolvedValueOnce(miss);
    const url = await resolveEntityImage(db, "Côte d'Ivoire", 'Geo');
    expect(url).toBe('https://picsum.photos/seed/c_te_d_ivoire/1200/800');
    expect(fs.setDoc).toHaveBeenCalledWith(
      { path: 'cachedEntities/c_te_d_ivoire' },
      expect.objectContaining({ name: "Côte d'Ivoire", imageUrl: url, updatedAt: 'SERVER_TIME' }),
      { merge: true },
    );
  });

  it('still answers when the cache cannot be read', async () => {
    fs.getDoc.mockRejectedValueOnce(new Error('permission denied'));
    expect(await resolveEntityImage(db, 'Mars', 'Space')).toBe('https://picsum.photos/seed/mars/1200/800');
  });
});

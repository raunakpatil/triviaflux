import { beforeEach, describe, expect, it, vi } from 'vitest';

const fs = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, name: string) => ({ collection: name })),
  addDoc: vi.fn(() => Promise.resolve({ id: 'new' })),
  serverTimestamp: vi.fn(() => 'SERVER_TIME'),
  where: vi.fn((field: string, op: string, value: unknown) => ({ where: [field, op, value] })),
  orderBy: vi.fn((field: string, dir: string) => ({ orderBy: [field, dir] })),
  limit: vi.fn((n: number) => ({ limit: n })),
  query: vi.fn((ref: unknown, ...parts: unknown[]) => ({ ref, parts })),
  getDocs: vi.fn(),
}));
vi.mock('firebase/firestore', () => fs);

import { getTopScores, saveScore } from '@/lib/leaderboard-service';

const db = {} as never;

describe('leaderboard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('saves a score with the server time', () => {
    saveScore(db, { name: 'Raunak', score: 12, mode: 'classic', tag: 'RP' });
    expect(fs.collection).toHaveBeenCalledWith(db, 'leaderboard');
    expect(fs.addDoc).toHaveBeenCalledWith(
      { collection: 'leaderboard' },
      { name: 'Raunak', score: 12, mode: 'classic', tag: 'RP', timestamp: 'SERVER_TIME' },
    );
  });

  it('does not throw when saving fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    fs.addDoc.mockReturnValueOnce(Promise.reject(new Error('offline')));
    expect(() => saveScore(db, { name: 'A', score: 1, mode: 'daily', tag: 'A' })).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('reads the top scores for one mode, best first', async () => {
    fs.getDocs.mockResolvedValueOnce({
      docs: [{ data: () => ({ name: 'A', score: 30 }) }, { data: () => ({ name: 'B', score: 20 }) }],
    });
    const top = await getTopScores(db, 'challenge', 5);
    expect(fs.where).toHaveBeenCalledWith('mode', '==', 'challenge');
    expect(fs.orderBy).toHaveBeenCalledWith('score', 'desc');
    expect(fs.limit).toHaveBeenCalledWith(5);
    expect(top.map((s) => s.name)).toEqual(['A', 'B']);
  });

  it('shows 10 scores unless told otherwise', async () => {
    fs.getDocs.mockResolvedValueOnce({ docs: [] });
    await getTopScores(db, 'classic');
    expect(fs.limit).toHaveBeenCalledWith(10);
  });
});

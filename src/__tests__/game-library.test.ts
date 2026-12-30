import { describe, expect, it } from 'vitest';
import { GAME_LIBRARY, type Entity } from '@/lib/game-library';

const decks = Object.entries(GAME_LIBRARY);

// Stats that mix units on purpose today. Any new mix fails the test.
// entertainment/Followers puts MrBeast's YouTube subscribers next to Instagram followers.
const KNOWN_MIXED_UNITS: Record<string, string[]> = {
  'entertainment/Followers': ['Followers', 'Subscribers'],
};
const byType = (entities: Entity[]) =>
  entities.reduce<Record<string, Entity[]>>((acc, e) => ((acc[e.type] ??= []).push(e), acc), {});

describe('game library', () => {
  it('has decks', () => {
    expect(decks.length).toBeGreaterThan(0);
  });

  describe.each(decks)('deck "%s"', (_key, deck) => {
    it('has its card details', () => {
      for (const field of ['category', 'title', 'description', 'icon'] as const) {
        expect(deck[field].trim(), field).not.toBe('');
      }
    });

    it('has complete entities with real, positive numbers', () => {
      for (const e of deck.entities) {
        expect(e.name.trim(), 'name').not.toBe('');
        expect(e.unit.trim(), `${e.name} unit`).not.toBe('');
        expect(e.type.trim(), `${e.name} type`).not.toBe('');
        expect(e.fact.trim(), `${e.name} fact`).not.toBe('');
        expect(e.emoji.trim(), `${e.name} emoji`).not.toBe('');
        expect(Number.isFinite(e.value) && e.value > 0, `${e.name} value ${e.value}`).toBe(true);
      }
    });

    it('never lists the same thing twice for one stat', () => {
      const keys = deck.entities.map((e) => `${e.type}::${e.name.toLowerCase()}`);
      expect(keys.length - new Set(keys).size).toBe(0);
    });

    // A round picks one stat and compares entities of that stat, so it needs two of them.
    it('has at least one stat that a round can be played on', () => {
      const playable = Object.values(byType(deck.entities)).filter((g) => g.length >= 2);
      expect(playable.length).toBeGreaterThan(0);
    });

    // Higher-or-lower is only fair when both sides use the same unit.
    it('uses one unit per stat', () => {
      for (const [type, group] of Object.entries(byType(deck.entities))) {
        const units = [...new Set(group.map((e) => e.unit))].sort();
        const allowed = KNOWN_MIXED_UNITS[`${_key}/${type}`];
        if (allowed) expect(units, `${type}`).toEqual([...allowed].sort());
        else expect(units.length, `${type}: ${units}`).toBe(1);
      }
    });
  });

  // The daily challenge picks a stat with at least 10 entities across all decks.
  it('has a stat with enough entities for the daily challenge', () => {
    const all = decks.flatMap(([, d]) => d.entities);
    const daily = Object.values(byType(all)).filter((g) => g.length >= 10);
    expect(daily.length).toBeGreaterThan(0);
  });
});

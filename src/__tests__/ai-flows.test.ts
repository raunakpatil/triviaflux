import { beforeEach, describe, expect, it, vi } from 'vitest';

// A fake model: the flows never reach Google, so no key is needed.
const generate = vi.hoisted(() => vi.fn());
vi.mock('@/ai/genkit', () => ({ ai: { generate } }));

import { buildFunFactPrompt, generateFunFact } from '@/ai/flows/generate-fun-fact';
import { buildGameDataPrompt, generateGameData } from '@/ai/flows/generate-game-data';

const PAIR = {
  entity1Name: 'India', entity1Value: '1441719852', entity1Unit: 'People',
  entity2Name: 'China', entity2Value: '1425178782', entity2Unit: 'People',
  comparisonType: 'Population',
};

describe('fun fact flow', () => {
  beforeEach(() => generate.mockReset());

  it('sends the real names, values and units, not {{placeholders}}', () => {
    const prompt = buildFunFactPrompt(PAIR);
    expect(prompt).toBe('Compare: India (1441719852 People) vs China (1425178782 People). One fact sentence.');
    expect(prompt).not.toContain('{{');
  });

  it('leaves out a missing unit cleanly', () => {
    expect(buildFunFactPrompt({ ...PAIR, entity1Unit: undefined })).toContain('India (1441719852) vs');
  });

  it('returns the model answer', async () => {
    generate.mockResolvedValueOnce({ output: { funFact: 'India passed China in 2023.' } });
    expect(await generateFunFact(PAIR)).toEqual({ funFact: 'India passed China in 2023.' });
    expect(generate.mock.calls[0][0]).toMatchObject({ model: 'googleai/gemma-2-9b-it', prompt: buildFunFactPrompt(PAIR) });
  });

  it('falls back to the second model when the first fails', async () => {
    generate.mockRejectedValueOnce(new Error('503 overloaded'))
      .mockResolvedValueOnce({ output: { funFact: 'fallback' } });
    expect(await generateFunFact(PAIR)).toEqual({ funFact: 'fallback' });
    expect(generate.mock.calls[1][0].model).toBe('googleai/gemini-1.5-flash');
  });
});

describe('game data flow', () => {
  beforeEach(() => generate.mockReset());

  it('sends the real topic, count and difficulty', () => {
    const prompt = buildGameDataPrompt({ topic: 'Rivers', count: 8, difficulty: 'expert' });
    expect(prompt).toContain('Facts for "Rivers". Count: 8. Diff: expert');
    expect(prompt).not.toContain('{{');
  });

  it('fills in 10 casual items when they are left out', async () => {
    generate.mockResolvedValueOnce({ output: { entities: [] } });
    await generateGameData({ topic: 'Rivers' } as never);
    expect(generate.mock.calls[0][0].prompt).toContain('Count: 10. Diff: casual');
  });

  it('moves to the fallback model at once on a quota error', async () => {
    const deck = { entities: [{ name: 'Nile', value: 6650, unit: 'km', type: 'Length', imageHint: 'river delta' }] };
    generate.mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED')).mockResolvedValueOnce({ output: deck });
    expect(await generateGameData({ topic: 'Rivers', count: 1, difficulty: 'casual' })).toEqual(deck);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[1][0].model).toBe('googleai/gemini-2.0-flash');
  });
});

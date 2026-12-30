'use server';
/**
 * @fileOverview Educational insight generator.
 * Uses Gemma 2 for efficiency with Gemini fallback.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateFunFactInputSchema = z.object({
  entity1Name: z.string(),
  entity1Value: z.string(),
  entity1Unit: z.string().optional(),
  entity2Name: z.string(),
  entity2Value: z.string(),
  entity2Unit: z.string().optional(),
  comparisonType: z.string(),
});
export type GenerateFunFactInput = z.infer<typeof GenerateFunFactInputSchema>;

const GenerateFunFactOutputSchema = z.object({
  funFact: z.string(),
});
export type GenerateFunFactOutput = z.infer<typeof GenerateFunFactOutputSchema>;

/** The prompt for one comparison, with the real names, values and units filled in. */
export function buildFunFactPrompt(input: GenerateFunFactInput): string {
  const side = (name: string, value: string, unit?: string) =>
    `${name} (${value}${unit ? ` ${unit}` : ''})`;
  return `Compare: ${side(input.entity1Name, input.entity1Value, input.entity1Unit)} vs ` +
    `${side(input.entity2Name, input.entity2Value, input.entity2Unit)}. One fact sentence.`;
}

export async function generateFunFact(input: GenerateFunFactInput): Promise<GenerateFunFactOutput> {
  // ai.generate() doesn't fill {{placeholders}}, so the values go into the text itself.
  const prompt = buildFunFactPrompt(GenerateFunFactInputSchema.parse(input));

  try {
    const {output} = await ai.generate({
      model: 'googleai/gemma-2-9b-it',
      prompt,
      output: {schema: GenerateFunFactOutputSchema},
    });
    return output!;
  } catch (e) {
    // Fallback to stable Gemini 1.5 Flash if Gemma/Gemini 2.0 is busy
    const {output} = await ai.generate({
      model: 'googleai/gemini-1.5-flash',
      prompt,
      output: {schema: GenerateFunFactOutputSchema},
    });
    return output!;
  }
}

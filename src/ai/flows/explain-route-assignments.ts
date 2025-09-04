
'use server';

/**
 * @fileOverview A flow that explains the reasoning behind vehicle assignments and route choices.
 *
 * - explainRouteAssignments - A function that handles the explanation process.
 * - ExplainRouteAssignmentsInput - The input type for the explainRouteassignments function.
 * - ExplainRouteAssignmentsOutput - The return type for the explainRouteAssignments function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExplainRouteAssignmentsInputSchema = z.object({
  vehicleAssignments: z
    .string()
    .describe('A description of a single vehicle assignment including the vehicle, the demand, and the factors considered.'),
});
export type ExplainRouteAssignmentsInput = z.infer<typeof ExplainRouteAssignmentsInputSchema>;

const ExplainRouteAssignmentsOutputSchema = z.object({
  analysis_report: z.string().describe('A detailed analysis of the assignment decision.'),
});
export type ExplainRouteAssignmentsOutput = z.infer<typeof ExplainRouteAssignmentsOutputSchema>;

export async function explainRouteAssignments(input: ExplainRouteAssignmentsInput): Promise<ExplainRouteAssignmentsOutput> {
  return explainRouteAssignmentsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'explainRouteAssignmentsPrompt',
  input: {schema: ExplainRouteAssignmentsInputSchema},
  output: {schema: ExplainRouteAssignmentsOutputSchema},
  prompt: `You are an AI assistant for a fleet optimization system. Your task is to provide a clear, concise explanation for a vehicle assignment decision.

Based on the input, generate a narrative explanation focusing on the "why".

Assignment Information: {{{vehicleAssignments}}}`,
});

const explainRouteAssignmentsFlow = ai.defineFlow(
  {
    name: 'explainRouteAssignmentsFlow',
    inputSchema: ExplainRouteAssignmentsInputSchema,
    outputSchema: ExplainRouteAssignmentsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

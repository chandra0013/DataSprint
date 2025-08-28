'use server';

/**
 * @fileOverview A flow that explains the reasoning behind vehicle assignments and route choices.
 *
 * - explainRouteAssignments - A function that handles the explanation process.
 * - ExplainRouteAssignmentsInput - The input type for the explainRouteAssignments function.
 * - ExplainRouteAssignmentsOutput - The return type for the explainRouteAssignments function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExplainRouteAssignmentsInputSchema = z.object({
  vehicleAssignments: z
    .string()
    .describe('A description of vehicle assignments and routes.'),
});
export type ExplainRouteAssignmentsInput = z.infer<typeof ExplainRouteAssignmentsInputSchema>;

const ExplainRouteAssignmentsOutputSchema = z.object({
  explanation: z.string().describe('The explanation of the vehicle assignments and route choices.'),
});
export type ExplainRouteAssignmentsOutput = z.infer<typeof ExplainRouteAssignmentsOutputSchema>;

export async function explainRouteAssignments(input: ExplainRouteAssignmentsInput): Promise<ExplainRouteAssignmentsOutput> {
  return explainRouteAssignmentsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'explainRouteAssignmentsPrompt',
  input: {schema: ExplainRouteAssignmentsInputSchema},
  output: {schema: ExplainRouteAssignmentsOutputSchema},
  prompt: `You are an AI assistant that provides clear, concise explanations for vehicle assignments and route choices in a fleet optimization system.

  Given the following information about vehicle assignments and routes, explain the reasoning behind the choices in a human-readable format.

  Vehicle Assignments and Routes: {{{vehicleAssignments}}}`,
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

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
    .describe('A description of vehicle assignments and routes, including traffic and weather conditions.'),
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
  prompt: `You are an AI assistant for a fleet optimization system. Your task is to provide a clear, concise explanation for vehicle *reallocation* decisions.

Explain *why* certain idle vehicles were chosen to be moved to different zones, focusing on the goal of proactively balancing supply with demand.

Mention which zones were identified as "high demand" and which vehicles are being sent to cover them. Also, explicitly state which idle vehicles were *not* reallocated and why (e.g., they were already in a balanced zone, another vehicle was closer, or they had low fuel).

Based on the input, generate a narrative explanation. Be direct and clear.

Vehicle Reallocation Information: {{{vehicleAssignments}}}`,
});

const explainRouteAssignmentsFlow = ai.defineFlow(
  {
    name: 'explainRouteAssignmentsFlow',
    inputSchema: ExplainRouteAssignmentsInputSchema,
    outputSchema: ExplainRouteAssignmentsOutputSchema,
  },
  async input => {
    // If the input is empty or only contains idle vehicles without reallocations, provide a default message.
    if (!input.vehicleAssignments.trim() || !input.vehicleAssignments.includes("is recommended for reallocation")) {
         return { explanation: "No active reallocations were recommended. This could be because the current fleet distribution already matches demand, or there were no high-demand zones identified that required additional vehicles." };
    }
    const {output} = await prompt(input);
    return output!;
  }
);

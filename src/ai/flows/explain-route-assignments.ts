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
  prompt: `You are an AI assistant that provides clear, concise explanations for vehicle assignments and route choices in a fleet optimization system. Your primary goal is to explain *why* the given assignments were made, focusing on efficiency and logic.

  Given the following information about vehicle assignments, routes, and conditions, explain the reasoning behind the choices in a human-readable format. For instance, mention that vehicles were assigned to the nearest available demand points to minimize travel time. Also, explicitly mention how the simulation settings for live traffic and weather have impacted the route durations.

  Vehicle Assignments, Routes, and Conditions: {{{vehicleAssignments}}}`,
});

const explainRouteAssignmentsFlow = ai.defineFlow(
  {
    name: 'explainRouteAssignmentsFlow',
    inputSchema: ExplainRouteAssignmentsInputSchema,
    outputSchema: ExplainRouteAssignmentsOutputSchema,
  },
  async input => {
    // If the input is empty or just contains idle vehicles, provide a default message.
    if (!input.vehicleAssignments.trim() || input.vehicleAssignments.includes('Idle vehicles')) {
         return { explanation: "No active routes were generated as no demand locations were provided or assigned. Please check your input." };
    }
    const {output} = await prompt(input);
    return output!;
  }
);

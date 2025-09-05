'use server';

/**
 * @fileOverview A fleet optimization assistant that provides tips and answers questions.
 *
 * - fleetAssistantFlow - A function that generates insights based on fleet data.
 * - FleetAssistantInput - The input type for the function.
 * - FleetAssistantOutput - The return type for the function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const FleetAssistantInputSchema = z.object({
  fleetState: z.string().describe("A JSON string representing the current state of the fleet, including vehicles, demands, and key performance metrics."),
  userQuery: z.string().optional().describe("A specific question or query from the user. If empty, the assistant should provide a proactive tip."),
});
export type FleetAssistantInput = z.infer<typeof FleetAssistantInputSchema>;

const FleetAssistantOutputSchema = z.object({
  response: z.string().describe("The AI's response, which could be a proactive tip or an answer to the user's query."),
});
export type FleetAssistantOutput = z.infer<typeof FleetAssistantOutputSchema>;

export async function fleetAssistant(input: FleetAssistantInput): Promise<FleetAssistantOutput> {
  return fleetAssistantFlow(input);
}

const prompt = ai.definePrompt({
  name: 'fleetAssistantPrompt',
  input: { schema: FleetAssistantInputSchema },
  output: { schema: FleetAssistantOutputSchema },
  prompt: `You are an expert Fleet Operations Analyst AI. Your role is to help users optimize their fleet performance by analyzing real-time data and providing actionable insights.

Current Fleet State:
{{{fleetState}}}

{{#if userQuery}}
User's Question: "{{userQuery}}"

Based on the fleet state, provide a clear, concise, and actionable answer to the user's question. Focus on practical strategies they can implement.
{{else}}
Based on the fleet state, identify the single most important optimization opportunity right now and provide a proactive, actionable tip. The tip should be a short sentence. Examples:
- "Utilization is low; consider rebalancing vehicles to high-priority requests."
- "Predicted demand spike at 10:00 AM near Miyapur—pre-position vehicles."
- "Reroute idle vehicles V3 and V6 closer to central Hyderabad."
{{/if}}

Structure your response directly as a string.
`,
});


const fleetAssistantFlow = ai.defineFlow(
  {
    name: 'fleetAssistantFlow',
    inputSchema: FleetAssistantInputSchema,
    outputSchema: FleetAssistantOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return output!;
  }
);

'use server';

/**
 * @fileOverview An AI flow that analyzes and compares two sets of fleet assignment results.
 *
 * - analyzeOptimizationResults - A function that calculates KPIs and generates a summary.
 * - AnalyzeOptimizationResultsInput - The input type for the function.
 * - AnalyzeOptimizationResultsOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const KPIReportSchema = z.object({
  utilization_pct: z.number().describe('The percentage of time vehicles were busy.'),
  avg_wait_time_minutes: z.number().describe('The average time in minutes a customer waited for a vehicle to be assigned.'),
  served_rate: z.number().describe('The percentage of total requests that were successfully served.'),
  efficiency_score: z.number().describe('A composite score from 0 to 1 combining normalized wait time and served rate.'),
});

const AnalyzeOptimizationResultsInputSchema = z.object({
  baseline_assignment_results: z.string().describe('A summary of the baseline (non-optimized) assignment results, including vehicle busy times, request times, and assignment times.'),
  optimized_assignment_results: z.string().describe('A summary of the AI-optimized assignment results, including the same metrics as the baseline.'),
  simulation_parameters: z.object({
    num_vehicles: z.number().describe('The total number of vehicles in the fleet.'),
    simulation_duration_minutes: z.number().describe('The total duration of the simulation in minutes.'),
    total_requests: z.number().describe('The total number of requests generated during the simulation.'),
  }).describe('Parameters defining the simulation environment.'),
});
export type AnalyzeOptimizationResultsInput = z.infer<typeof AnalyzeOptimizationResultsInputSchema>;

const AnalyzeOptimizationResultsOutputSchema = z.object({
  baseline_kpis: KPIReportSchema.describe('The calculated Key Performance Indicators for the baseline simulation.'),
  optimized_kpis: KPIReportSchema.describe('The calculated Key Performance Indicators for the optimized simulation.'),
  executive_summary: z.string().describe('A 6-line executive summary comparing the baseline and optimized results.'),
  production_roadmap: z.array(z.string()).describe('A 3-step roadmap for moving the system from prototype to production.'),
});
export type AnalyzeOptimizationResultsOutput = z.infer<typeof AnalyzeOptimizationResultsOutputSchema>;

export async function analyzeOptimizationResults(input: AnalyzeOptimizationResultsInput): Promise<AnalyzeOptimizationResultsOutput> {
  return analyzeOptimizationResultsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'analyzeOptimizationResultsPrompt',
  input: {schema: AnalyzeOptimizationResultsInputSchema},
  output: {schema: AnalyzeOptimizationResultsOutputSchema},
  prompt: `You are a Fleet Operations Analyst AI. Your task is to analyze two sets of simulation results (baseline vs. optimized) and produce a detailed performance report.

**Input Data:**
- Baseline Results: {{{baseline_assignment_results}}}
- Optimized Results: {{{optimized_assignment_results}}}
- Simulation Parameters:
  - Number of Vehicles: {{{simulation_parameters.num_vehicles}}}
  - Simulation Duration (minutes): {{{simulation_parameters.simulation_duration_minutes}}}
  - Total Requests: {{{simulation_parameters.total_requests}}}

**Instructions:**

1.  **Calculate KPIs for BOTH Baseline and Optimized scenarios:**
    -   **utilization_pct**: (Total Vehicle Busy Time / (Number of Vehicles * Simulation Duration)) * 100
    -   **avg_wait_time_minutes**: Mean(Time Assigned - Request Time) for all served requests.
    -   **served_rate**: (Number of Served Requests / Total Requests)
    -   **efficiency_score**: Calculate this composite score. Normalize the average wait time (e.g., if max possible wait is 60 mins, a 15-min wait is 0.25). The formula is: \`0.6 * (1 - normalized_avg_wait_time) + 0.4 * served_rate\`. A higher score is better. Explain your normalization logic.

2.  **Generate a 6-Line Executive Summary:**
    -   Compare the key metrics (wait time, utilization, served rate) between the two scenarios.
    -   Quantify the improvements (e.g., "Reduced wait times by X%", "Increased utilization by Y%").
    -   Conclude with a clear recommendation on the value of the optimization.

3.  **Propose a 3-Step Production Roadmap:**
    -   Outline three distinct, actionable steps to take this system from a prototype to a production-ready solution.
    -   Example Steps: 1. Integration with Live APIs. 2. Real-time Dashboard & Alerts. 3. Scalable RL Agent Deployment.

Carefully perform the calculations and structure your response according to the defined output schema.
`,
});

const analyzeOptimizationResultsFlow = ai.defineFlow(
  {
    name: 'analyzeOptimizationResultsFlow',
    inputSchema: AnalyzeOptimizationResultsInputSchema,
    outputSchema: AnalyzeOptimizationResultsOutputSchema,
  },
  async (input) => {
    const {output} = await prompt(input);
    return output!;
  }
);

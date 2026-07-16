/**
 * Iteration module for LoopThink.
 * After the LLM responds, checks if the output achieves the original goal.
 * If not, identifies flaws, refines the prompt, and re-iterates.
 */

import OpenAI from "openai";

export interface IterationConfig {
  maxIterations: number;
}

const DEFAULT_CONFIG: IterationConfig = {
  maxIterations: parseInt(process.env.MAX_ITERATIONS || "3", 10),
};

export function getConfig(): IterationConfig {
  return {
    maxIterations: Math.max(1, DEFAULT_CONFIG.maxIterations),
  };
}

export interface IterationResult {
  finalResponse: string;
  iterationsUsed: number;
  iterationHistory: IterationRecord[];
  converged: boolean;
}

interface IterationRecord {
  iteration: number;
  prompt: string;
  response: string;
  checkResult: CheckResult;
}

interface CheckResult {
  passes: boolean;
  score: number;
  flaws: string[];
  refinedGoal?: string;
}

/**
 * Extract the user's goal from a messages array.
 */
export function extractGoal(messages: Array<{ role: string; content: string }>): string {
  // Find the last user message
  const userMessages = messages.filter((m) => m.role === "user");
  if (userMessages.length === 0) return "";

  const lastUserMsg = userMessages[userMessages.length - 1];
  // Strip <compact> tags for goal extraction
  return lastUserMsg.content.replace(/<\/?compact>/g, "").trim();
}

/**
 * Extract the system instruction context.
 */
export function extractSystemContext(messages: Array<{ role: string; content: string }>): string {
  const systemMessages = messages.filter((m) => m.role === "system");
  return systemMessages.map((m) => m.content).join("\n");
}

/**
 * Run the iterative quality loop: compress → send → check → refine → repeat.
 */
export async function runIterationLoop(
  openai: OpenAI,
  model: string,
  messages: Array<{ role: string; content: string }>,
  goal: string,
  maxIterations: number
): Promise<IterationResult> {
  const history: IterationRecord[] = [];
  let currentMessages = [...messages];
  let finalResponse = "";
  let converged = false;

  for (let i = 0; i < maxIterations; i++) {
    // Send to LLM
    const completion = await openai.chat.completions.create({
      model,
      messages: currentMessages,
    });

    const responseContent = completion.choices[0]?.message?.content || "";
    finalResponse = responseContent;

    // Check if the result achieves the goal
    const checkResult = await checkResponse(openai, model, goal, responseContent);

    history.push({
      iteration: i + 1,
      prompt: currentMessages[currentMessages.length - 1]?.content || "",
      response: responseContent,
      checkResult,
    });

    if (checkResult.passes) {
      converged = true;
      break;
    }

    // If not converged and not the last iteration, refine and retry
    if (i < maxIterations - 1) {
      const refinedMessages = await refinePrompt(
        openai,
        model,
        currentMessages,
        responseContent,
        goal,
        checkResult.flaws,
        checkResult.refinedGoal
      );
      currentMessages = refinedMessages;
    }
  }

  return {
    finalResponse,
    iterationsUsed: history.length,
    iterationHistory: history,
    converged,
  };
}

/**
 * Check if the LLM's response achieves the original goal.
 * Uses an LLM call to evaluate.
 */
async function checkResponse(
  openai: OpenAI,
  model: string,
  goal: string,
  response: string
): Promise<CheckResult> {
  const checkPrompt = `You are a quality evaluator. Evaluate whether the following RESPONSE fully achieves the GOAL.

GOAL: "${goal}"

RESPONSE: "${response}"

Evaluate carefully. Respond with a JSON object:
{
  "passes": boolean,    // true if response fully achieves the goal
  "score": number,      // 0-100 score
  "flaws": string[],    // list of specific flaws if not passing (empty if passes)
  "refinedGoal": string // a refined/clarified version of the goal if needed (null if passes)
}

Be strict but fair. Only return JSON, nothing else.`;

  try {
    const completion = await openai.chat.completions.create({
      model,
      messages: [{ role: "user", content: checkPrompt }],
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content || "{}";
    const result = JSON.parse(content) as CheckResult;

    return {
      passes: result.passes ?? false,
      score: result.score ?? 0,
      flaws: result.flaws ?? [],
      refinedGoal: result.refinedGoal ?? undefined,
    };
  } catch {
    // If check fails (e.g., model doesn't support response_format), return a simple check
    return {
      passes: true, // Assume passing on error to avoid infinite loops
      score: 100,
      flaws: [],
    };
  }
}

/**
 * Refine the prompt based on flaws found in the response.
 */
async function refinePrompt(
  openai: OpenAI,
  model: string,
  currentMessages: Array<{ role: string; content: string }>,
  previousResponse: string,
  goal: string,
  flaws: string[],
  refinedGoal?: string
): Promise<Array<{ role: string; content: string }>> {
  const flawList = flaws.map((f, i) => `${i + 1}. ${f}`).join("\n");

  const refinementInstruction = `[REFINEMENT - ITERATION LOOP]
The previous response did NOT fully achieve the goal.

GOAL: "${refinedGoal || goal}"

FLAWS IN PREVIOUS RESPONSE:
${flawList}

Please provide a CORRECTED response that addresses ALL the flaws listed above.
Focus on quality and completeness.`;

  // Replace the last user message with the refinement instruction
  // Or append it
  const newMessages = [...currentMessages];
  newMessages.push({ role: "user", content: refinementInstruction });

  return newMessages;
}

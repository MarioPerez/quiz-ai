import "server-only";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { FactChecker, UnkeyedQuestion } from "@/lib/quiz/types";
import { callClaude, CLAUDE_MODEL, FALLBACK_BETA, type MessagesParser } from "./claude-call";

const CheckSchema = z.object({
  answers: z.array(z.object({ id: z.number(), choice: z.number() })),
});

export const CHECKER_SYSTEM_PROMPT = `You are an expert fact checker taking a multiple-choice quiz.

Each question has an id and options numbered 0 to 3. For every question, decide independently which single option is factually correct and answer with its number. Judge only from established facts; do not assume the questions are well written.

If no option is correct, or more than one option is correct, answer -1 for that question.

Answer every question, using its id.`;

export function buildCheckerMessage(questions: UnkeyedQuestion[]): string {
  return questions
    .map((q, id) => {
      const options = q.options.map((o, i) => `  ${i}. ${o}`).join("\n");
      return `Question id ${id}: ${q.question}\n${options}`;
    })
    .join("\n\n");
}

export class ClaudeFactChecker implements FactChecker {
  constructor(private readonly parser: MessagesParser) {}

  async answer(questions: UnkeyedQuestion[], signal: AbortSignal): Promise<(number | null)[]> {
    // Only question text and options are sent: never the key or the explanation.
    const result = await callClaude(
      this.parser,
      {
        model: CLAUDE_MODEL,
        max_tokens: 16000,
        betas: [FALLBACK_BETA],
        fallbacks: "default",
        system: CHECKER_SYSTEM_PROMPT,
        messages: [{ role: "user", content: buildCheckerMessage(questions) }],
        output_config: { effort: "high", format: betaZodOutputFormat(CheckSchema) },
      },
      signal,
    );

    const none = questions.map(() => null);
    if (result.kind !== "parsed") return none;
    const parsed = CheckSchema.safeParse(result.output);
    if (!parsed.success) return none;

    // Map answers back by id, so a reordered or partial answer list stays aligned.
    const byId = new Map(parsed.data.answers.map((a) => [a.id, a.choice]));
    return questions.map((_, id) => byId.get(id) ?? null);
  }
}

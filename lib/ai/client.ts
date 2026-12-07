import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { ClaudeFactChecker } from "./claude-checker";
import { ClaudeQuestionGenerator } from "./claude-generator";

/**
 * Builds the real adapters. The SDK reads ANTHROPIC_API_KEY (or an `ant auth login`
 * profile) from the server environment; the key is never sent to the browser.
 */
export function createClaudeAdapters() {
  const client = new Anthropic();
  return {
    generator: new ClaudeQuestionGenerator(client.beta.messages),
    checker: new ClaudeFactChecker(client.beta.messages),
  };
}

// Browser side of POST /api/round: sends the topic and turns the NDJSON stream
// into reducer actions (design decision 1).

import type { RoundAction } from "./round-state";
import type { RoundEvent } from "./types";

type Dispatch = (action: RoundAction) => void;

function toAction(event: RoundEvent): RoundAction | null {
  switch (event.type) {
    case "stage":
      return { type: "stage", stage: event.stage };
    case "round":
      return { type: "round", questions: event.questions };
    case "failed":
      return { type: "failed", outcome: event.outcome };
    default:
      return null;
  }
}

/**
 * Reads newline-delimited JSON events and dispatches them in order. If the stream
 * ends without a "round" or "failed" event, the round is reported as unavailable.
 */
export async function readRoundStream(
  body: ReadableStream<Uint8Array>,
  dispatch: Dispatch,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  const handleLine = (line: string) => {
    if (!line.trim()) return;
    let event: RoundEvent;
    try {
      event = JSON.parse(line) as RoundEvent;
    } catch {
      return; // Ignore a malformed line; the missing final event is handled below.
    }
    const action = toAction(event);
    if (!action) return;
    if (action.type === "round" || action.type === "failed") finished = true;
    dispatch(action);
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(handleLine);
    }
    handleLine(buffer + decoder.decode());
  } catch {
    // Connection dropped mid-stream.
  }

  if (!finished) dispatch({ type: "failed", outcome: "ai_unavailable" });
}

/** Posts the topic and dispatches every event of the response. */
export async function requestRound(
  topic: string,
  dispatch: Dispatch,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  let response: Response;
  try {
    response = await fetchImpl("/api/round", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic }),
    });
  } catch {
    dispatch({ type: "failed", outcome: "ai_unavailable" });
    return;
  }
  if (!response.ok || !response.body) {
    dispatch({ type: "failed", outcome: "ai_unavailable" });
    return;
  }
  await readRoundStream(response.body, dispatch);
}

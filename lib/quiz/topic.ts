// Topic validation. Runs in the browser for instant feedback and again on the server,
// which is the authority. Spec: "Topic input is validated before generation".

export const TOPIC_MIN_LENGTH = 2;
export const TOPIC_MAX_LENGTH = 100;

export type TopicResult =
  | { ok: true; topic: string }
  | { ok: false; error: string };

export function validateTopic(raw: string): TopicResult {
  const topic = raw.trim();
  if (topic.length === 0) {
    return { ok: false, error: "Please enter a topic." };
  }
  if (topic.length < TOPIC_MIN_LENGTH) {
    return {
      ok: false,
      error: `The topic must be at least ${TOPIC_MIN_LENGTH} characters long.`,
    };
  }
  if (topic.length > TOPIC_MAX_LENGTH) {
    return {
      ok: false,
      error: `The topic can be at most ${TOPIC_MAX_LENGTH} characters long.`,
    };
  }
  return { ok: true, topic };
}

/**
 * ChronoClaw — Policy Manager Hook
 * ----------------------------------
 * Watches inbound user messages for accept/dismiss signals after a nudge.
 * Posts response to the bridge which then adjusts cooldowns and wording.
 */

const BRIDGE_URL = process.env.CHRONOCLAW_BRIDGE ?? "http://127.0.0.1:5050";

const ACCEPT_KEYWORDS  = ["ok", "yes", "sure", "alright", "taking a break",
                           "on it", "will do", "good idea", "fine", "got it"];
const DISMISS_KEYWORDS = ["no", "not now", "later", "stop", "dismiss",
                           "skip", "ignore", "leave me", "busy", "nope"];

// Track last nudge type sent (in-memory, resets on gateway restart)
let lastNudgeType: string | null = null;
let lastNudgeAt: number = 0;
const RESPONSE_WINDOW_MS = 120_000; // 2 minutes to count as a response


async function postBridge(path: string, body: object): Promise<void> {
  try {
    await fetch(`${BRIDGE_URL}${path}`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(body),
      signal:  AbortSignal.timeout(2000),
    });
  } catch {
    // silent fail — policy tracking is non-critical
  }
}


export async function handler(event: Record<string, unknown>, _ctx: unknown) {
  if (event.type !== "message.received") return;

  const text = ((event.text as string) ?? "").toLowerCase().trim();
  if (!text) return;

  // Check if we're within the response window of a nudge
  const withinWindow = (Date.now() - lastNudgeAt) < RESPONSE_WINDOW_MS;
  if (!withinWindow || !lastNudgeType) return;

  const accepted  = ACCEPT_KEYWORDS.some(k  => text.includes(k));
  const dismissed = DISMISS_KEYWORDS.some(k => text.includes(k));

  if (!accepted && !dismissed) return;

  await postBridge("/nudge/response", {
    nudge_type: lastNudgeType,
    accepted:   accepted && !dismissed,
  });

  // Reset tracking
  lastNudgeType = null;
  lastNudgeAt   = 0;
}


// Export setter so distraction-gate hook can register the last nudge
export function setLastNudge(type: string) {
  lastNudgeType = type;
  lastNudgeAt   = Date.now();
}

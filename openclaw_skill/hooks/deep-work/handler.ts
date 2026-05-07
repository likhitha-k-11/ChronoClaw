/**
 * ChronoClaw — Deep Work Detector Hook
 * ---------------------------------------
 * Heuristic deep-work detection via:
 *   1. Explicit user declaration ("focus mode", "do not disturb", etc.)
 *   2. Long inactivity proxy: no inbound message for 25+ min
 *
 * When deep work is detected, posts to /deep_work to suppress nudges.
 * When the user returns (sends a message), cancels deep work mode.
 */

const BRIDGE_URL = process.env.CHRONOCLAW_BRIDGE ?? "http://127.0.0.1:5050";

const DEEP_WORK_TRIGGERS = [
  "focus mode", "do not disturb", "dnd", "deep work", "heads down",
  "don't interrupt", "in the zone", "concentrating", "no distractions",
];

const DEEP_WORK_CANCEL = [
  "done", "finished", "taking a break", "back", "all done",
  "focus mode off", "end focus",
];

const INACTIVITY_THRESHOLD_MS = 25 * 60 * 1000; // 25 minutes

let deepWorkActive = false;
let lastMessageAt  = Date.now();
let inactivityTimer: ReturnType<typeof setTimeout> | null = null;


async function postBridge(active: boolean): Promise<void> {
  try {
    await fetch(`${BRIDGE_URL}/deep_work`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ active }),
      signal:  AbortSignal.timeout(2000),
    });
    console.log(`[ChronoClaw] Deep work ${active ? "ACTIVATED" : "DEACTIVATED"}`);
  } catch {
    // non-critical
  }
}


function startInactivityTimer() {
  if (inactivityTimer) clearTimeout(inactivityTimer);
  inactivityTimer = setTimeout(async () => {
    if (!deepWorkActive) {
      deepWorkActive = true;
      await postBridge(true);
    }
  }, INACTIVITY_THRESHOLD_MS);
}


export async function handler(event: Record<string, unknown>, _ctx: unknown) {
  if (event.type === "session.started") {
    startInactivityTimer();
    return;
  }

  if (event.type !== "message.received") return;

  const text = ((event.text as string) ?? "").toLowerCase().trim();
  lastMessageAt = Date.now();

  // Reset inactivity timer on every message
  startInactivityTimer();

  if (DEEP_WORK_TRIGGERS.some(t => text.includes(t))) {
    if (!deepWorkActive) {
      deepWorkActive = true;
      await postBridge(true);
    }
    return;
  }

  if (DEEP_WORK_CANCEL.some(t => text.includes(t))) {
    if (deepWorkActive) {
      deepWorkActive = false;
      await postBridge(false);
    }
    return;
  }

  // Any non-trigger message cancels inactivity-based deep work
  if (deepWorkActive) {
    deepWorkActive = false;
    await postBridge(false);
  }
}

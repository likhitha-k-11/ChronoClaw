/**
 * ChronoClaw — Distraction Gate Hook
 * ------------------------------------
 * Runs after every agent turn. Calls the Python bridge /check endpoint
 * and injects nudges back into the session if warranted.
 *
 * OpenClaw Hook API: handler receives event context and can call
 * gateway.sendMessage() to deliver nudges to the active channel.
 */

import { execSync } from "child_process";

const BRIDGE_URL = process.env.CHRONOCLAW_BRIDGE ?? "http://127.0.0.1:5050";
const MAX_NUDGES_PER_TURN = 1; // never stack multiple alerts


interface NudgeResult {
  nudge_type: string;
  message: string;
  action: string;
  probability?: number;
}

interface CheckResponse {
  nudges: NudgeResult[];
  nudge_count: number;
  productive_mins: number;
  session_id: number;
}


async function fetchBridge(path: string, method = "GET", body?: object): Promise<unknown> {
  const opts: RequestInit = {
    method,
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(3000),
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BRIDGE_URL}${path}`, opts);
  if (!res.ok) throw new Error(`Bridge ${path} → HTTP ${res.status}`);
  return res.json();
}


export async function handler(event: Record<string, unknown>, ctx: Record<string, unknown>) {
  // Only fire on agent turn completion — not on every single message event
  if (event.type !== "agent.turn.completed") return;

  let checkData: CheckResponse;
  try {
    checkData = (await fetchBridge("/check")) as CheckResponse;
  } catch {
    // Bridge not running — skip silently, don't crash the hook
    return;
  }

  const { nudges, productive_mins } = checkData;

  if (!nudges || nudges.length === 0) return;

  // Gate: only deliver if earned threshold met
  if (productive_mins < 30) return;

  // Deliver at most one nudge per turn (highest priority = first in list)
  const nudge = nudges[0];
  if (!nudge?.message) return;

  try {
    // ctx.gateway gives access to OpenClaw's message dispatch
    const gateway = ctx.gateway as {
      sendMessage: (channelId: string, text: string) => Promise<void>;
      session: { channelId: string };
    };

    if (gateway?.sendMessage && gateway?.session?.channelId) {
      await gateway.sendMessage(gateway.session.channelId, nudge.message);
    }
  } catch {
    // Fallback: log to stdout for OpenClaw to surface
    console.log(`[ChronoClaw nudge] ${nudge.nudge_type}: ${nudge.message}`);
  }
}

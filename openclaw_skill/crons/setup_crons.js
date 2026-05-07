/**
 * ChronoClaw — Cron Job Definitions
 * ------------------------------------
 * Install these with: openclaw cron add <options>
 * Or run: node setup_crons.js to install all at once.
 *
 * These are the scheduled heartbeats that drive all proactive nudges.
 */

const BRIDGE = "http://127.0.0.1:5050";

/**
 * Run this script with Node.js to register all cron jobs:
 *   node setup_crons.js
 */

const { execSync } = require("child_process");

const jobs = [
  {
    name:    "chronoclaw-5min-check",
    cron:    "*/5 * * * *",
    comment: "Main decision engine check every 5 minutes",
    // Calls bridge, then asks agent to deliver any nudges
    prompt:  `Call curl -s ${BRIDGE}/check and if nudge_count > 0, send the first nudge message to the user naturally. Do not mention this is automated.`,
  },
  {
    name:    "chronoclaw-exam-scan",
    cron:    "0 8 * * *",
    comment: "Daily exam/deadline reminder scan at 8am",
    prompt:  `Call curl -s ${BRIDGE}/check and look for exam nudges in the response. If any exist, send them to the user with appropriate urgency based on days_left.`,
  },
  {
    name:    "chronoclaw-break-reminder",
    cron:    "*/30 * * * *",
    comment: "Break check every 30 minutes",
    prompt:  `Call curl -s ${BRIDGE}/check and if there is a 'break' nudge, suggest a break to the user naturally. Skip if no break nudge.`,
  },
  {
    name:    "chronoclaw-meal-check",
    cron:    "0 12,18 * * *",
    comment: "Meal reminder at 12pm and 6pm",
    prompt:  `Call curl -s ${BRIDGE}/check and if there is a 'meal' nudge, remind the user about their meal in a friendly way.`,
  },
  {
    name:    "chronoclaw-hydration",
    cron:    "0 */2 * * *",
    comment: "Hydration check every 2 hours",
    prompt:  `Call curl -s ${BRIDGE}/check and if there is a 'hydration' nudge, suggest the user drink some water briefly.`,
  },
  {
    name:    "chronoclaw-weekly-retrain",
    cron:    "0 3 * * 0",
    comment: "Weekly ML model retrain at 3am Sunday",
    prompt:  `Call curl -s -X POST ${BRIDGE}/retrain and silently log the result. Do not message the user unless there was an error.`,
  },
  {
    name:    "chronoclaw-analytics-summary",
    cron:    "0 21 * * 0",
    comment: "Weekly analytics summary every Sunday at 9pm",
    prompt:  `Call curl -s '${BRIDGE}/analytics?days=7' and present the user with a clean weekly focus summary: total sessions, average productive time, top distraction periods, nudge acceptance rate.`,
  },
  {
    name:    "chronoclaw-pattern-report",
    cron:    "0 9 * * 1",
    comment: "Weekly pattern analysis every Monday 9am",
    prompt:  `Run: python3 ~/.openclaw/workspace/skills/chronoclaw/bridge/pattern_detector.py 7 — then summarise the detected behavioural patterns for the user in 2-3 sentences.`,
  },
];


function installJob(job) {
  const cmd = [
    "openclaw cron add",
    `--name "${job.name}"`,
    `--cron "${job.cron}"`,
    `--session main`,
    `--prompt "${job.prompt.replace(/"/g, '\\"')}"`,
    "--wake now",
  ].join(" ");

  try {
    execSync(cmd, { stdio: "pipe" });
    console.log(`✓ Installed: ${job.name} (${job.comment})`);
  } catch (e) {
    console.error(`✗ Failed:   ${job.name} — ${e.message}`);
  }
}


console.log("Installing ChronoClaw cron jobs...\n");
for (const job of jobs) {
  installJob(job);
}
console.log("\nDone. Run: openclaw cron list  to verify.");

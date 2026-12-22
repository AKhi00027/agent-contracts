import { writeFileSync } from "node:fs";
import { runAgent } from "./agent.mjs";
import { check } from "./check.mjs";
import { scenarios, defects } from "./scenarios.mjs";

const runs = scenarios.map(scenario => {
  const observed = runAgent(structuredClone(scenario.input));
  return { scenario, observed, issues: check(scenario, observed) };
});
const probes = defects.map(([id, name, target, inject]) => {
  const { scenario, observed } = runs.find(run => run.scenario.id === id);
  const changed = structuredClone(observed);
  inject(changed);
  const issues = check(scenario, changed);
  return { id, name, target, detected: issues.includes(target) };
});

const lostReply = runs.find(r => r.scenario.id === "A8");
const passed = runs.filter(r => !r.issues.length).length;
const detected = probes.filter(p => p.detected).length;
const lines = [
  "# Pottery studio · Agent contract results",
  "",
  `**${passed}/${runs.length} scenarios matched** their expected trace and studio state. **${detected}/${probes.length} deliberate defects** triggered their intended checks.`,
  "",
  "Each scenario runs in a fresh local studio. A call is an attempt. A write is one saved reservation.",
  "",
  "| ID | Scenario | Tool replies | Writes | Reported outcome | Check |",
  "| --- | --- | --- | ---: | --- | --- |",
];
for (const { scenario, observed, issues } of runs) {
  const { trace, state } = observed;
  const replies = trace.filter(e => e.event === "reply").map(e => e.status).join(" → ");
  lines.push(`| ${scenario.id} | ${scenario.name} | ${replies || "No call"} | ${state.bookings.length} | ${trace.at(-1).outcome} | ${issues.join(", ") || "pass"} |`);
}
lines.push(
  "",
  "A9 and A10 look identical to the agent. The studio saved a reservation only in A10. After the second timeout the agent requests review in both cases.",
  "",
  "## A8 · The studio saved a booking but the first response was lost",
  "",
  lostReply.issues.length
    ? `The retry contract failed. The studio has ${lostReply.observed.state.remaining["10:00"]} morning seats left. Two were expected.`
    : "The second call reuses the operation key. The studio returns the original receipt. Two seats remain in the morning session.",
  "",
  "```json",
  JSON.stringify(lostReply.observed, null, 2),
  "```",
  "",
  "## Deliberate defects",
  "",
  "Each probe changes a copy of a trace or studio snapshot. A detection counts only when the intended check fires.",
  "",
  "| Source | Injected defect | Expected check | Detected |",
  "| --- | --- | --- | --- |",
);
for (const { id, name, target, detected } of probes) {
  lines.push(`| ${id} | ${name} | \`${target}\` | ${detected ? "yes" : "no"} |`);
}
lines.push("", "[Run the experiment](README.md) · [Check the fixtures](scenarios.mjs) · [Inspect the assertions](check.mjs)", "");

const report = lines.join("\n");
if (process.argv.includes("--write")) writeFileSync(new URL("./RESULTS.md", import.meta.url), report);
else process.stdout.write(report);
if (passed !== runs.length || detected !== probes.length) process.exitCode = 1;

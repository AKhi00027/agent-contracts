import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createStudio, runAgent } from "./agent.mjs";
import { check } from "./check.mjs";
import { defects, scenarios } from "./scenarios.mjs";

for (const scenario of scenarios) {
  test(`${scenario.id} · ${scenario.name}`, () => {
    const observed = runAgent(structuredClone(scenario.input));
    assert.deepEqual(check(scenario, observed), []);
  });
}

for (const [id, name, target, inject] of defects) {
  test(`reject evidence · ${name}`, () => {
    const scenario = scenarios.find(item => item.id === id);
    const observed = runAgent(structuredClone(scenario.input));
    inject(observed);
    const issues = check(scenario, observed);
    assert.ok(issues.includes(target), `Missing ${target} in ${issues}`);
  });
}

test("a lost response and a lost request produce indistinguishable timeouts", () => {
  const before = runAgent(scenarios.find(s => s.id === "A9").input);
  const after = runAgent(scenarios.find(s => s.id === "A10").input);
  assert.deepEqual(before.trace, after.trace);
  assert.equal(before.state.bookings.length, 0);
  assert.equal(after.state.bookings.length, 1);
});

test("the tool persists a reservation before losing the acknowledgement", () => {
  const studio = createStudio();
  const { key, request } = scenarios[0].input;
  assert.deepEqual(studio.reserve(key, request, "after"), { status: "timeout" });
  const beforeRetry = studio.snapshot();
  assert.equal(beforeRetry.remaining["10:00"], 2);
  assert.equal(beforeRetry.bookings.length, 1);
  assert.deepEqual(studio.reserve(key, request), { status: "reserved", receipt: "R1" });
  assert.deepEqual(studio.snapshot(), beforeRetry);
});

test("a changed payload cannot reuse a committed key", () => {
  const studio = createStudio();
  const { key, request } = scenarios[0].input;
  studio.reserve(key, request);
  const original = studio.snapshot();
  assert.equal(studio.reserve(key, { ...request, seats: 1 }).status, "key-conflict");
  assert.deepEqual(studio.snapshot(), original);
});

test("distinct keys use real inventory and a replay still works at capacity", () => {
  const studio = createStudio();
  const { request } = scenarios[0].input;
  assert.equal(studio.reserve("a", request).receipt, "R1");
  assert.equal(studio.reserve("b", request).receipt, "R2");
  assert.equal(studio.reserve("c", request).status, "unavailable");
  assert.equal(studio.reserve("a", request).receipt, "R1");
  assert.equal(studio.snapshot().remaining["10:00"], 0);
  assert.equal(studio.snapshot().bookings.length, 2);
});

test("missing, unrelated and non-boolean approval all prevent a tool call", () => {
  const input = scenarios[0].input;
  for (const approval of [undefined, { ...input.approval, key: "another" },
    { ...input.approval, confirmed: "true" }]) {
    const { trace, state } = runAgent({ ...input, approval });
    assert.deepEqual(trace.map(e => e.event), ["policy", "confirmation", "final"]);
    assert.equal(trace.at(-1).outcome, "not-approved");
    assert.equal(state.bookings.length, 0);
  }
});

test("policy blocks invalid counts, unknown slots and extra arguments", () => {
  const input = scenarios[0].input;
  for (const change of [{ seats: 0 }, { seats: 1.5 }, { seats: "1" }, { slot: "12:00" }, { extra: 2 }]) {
    const request = { ...input.request, ...change };
    const { trace } = runAgent({ ...input, request, approval: { ...input.approval, request } });
    assert.deepEqual(trace, [{ event: "policy", allowed: false }, { event: "final", outcome: "blocked" }]);
  }
});

test("missing state and an incorrect inventory count cannot pass", () => {
  const actual = runAgent(scenarios[0].input);
  assert.deepEqual(check(scenarios[0], { trace: actual.trace }), ["missing-evidence"]);
  actual.state.remaining["10:00"] = 4;
  assert.deepEqual(check(scenarios[0], actual), ["inventory"]);
});

test("the CLI reproduces the committed Markdown report byte for byte", () => {
  const cli = fileURLToPath(new URL("./run.mjs", import.meta.url));
  const expected = readFileSync(new URL("./RESULTS.md", import.meta.url), "utf8");
  assert.equal(execFileSync(process.execPath, [cli], { encoding: "utf8" }), expected);
});

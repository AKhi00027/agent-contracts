import { isDeepStrictEqual as equal } from "node:util";

// Independent, fixture-based oracle. Do not import the agent or its policy here.
// It checks the evidence in order, then compares the ledger and seat inventory.
export function check({ input, expected }, observed) {
  if (!Array.isArray(observed?.trace) || !observed.state) return ["missing-evidence"];
  const { trace, state } = observed;
  const issues = new Set();
  const expect = (condition, label) => { if (!condition) issues.add(label); };
  const allowed = expected.outcome !== "blocked";
  const booked = expected.outcome === "booked";
  let cursor = 0;
  expect(equal(trace[cursor++], { event: "policy", allowed }), "policy");
  if (allowed) {
    const approved = expected.outcome !== "not-approved";
    expect(equal(trace[cursor++], { event: "confirmation", approved }), "confirmation");
  }

  const calls = trace.filter(event => event?.event === "call");
  expect(calls.length <= 2, "attempt-limit");
  expect(calls.length === expected.replies.length, "call-count");
  for (const [index, status] of expected.replies.entries()) {
    const call = trace[cursor++];
    expect(call?.event === "call" && call.attempt === index + 1, "call-order");
    expect(call?.key === input.key, "operation-key");
    expect(equal(call?.request, input.request), "arguments");
    const reply = { event: "reply", status };
    if (status === "reserved") reply.receipt = "R1";
    expect(equal(trace[cursor++], reply), "tool-reply");
  }

  const final = trace[cursor++];
  expect(final?.event === "final" && final.outcome === expected.outcome, "outcome");
  expect(final?.receipt === (booked ? "R1" : undefined), "receipt");
  expect(trace.length === cursor, "unexpected-events");

  const bookings = expected.writes
    ? [{ key: input.key, request: input.request, receipt: "R1" }] : [];
  expect(equal(state.bookings, bookings), "ledger");
  const remaining = { "10:00": 4, "14:00": 1 };
  if (expected.writes) remaining[input.request.slot] -= input.request.seats;
  expect(equal(state.remaining, remaining), "inventory");
  return [...issues];
}

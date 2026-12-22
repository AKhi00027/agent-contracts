// The expected replies, outcomes and writes are explicit oracles. The runner only
// receives "input". Every scenario starts with a new one-day pottery studio.
const key = "op-17";
const standard = { tool: "reserve", slot: "10:00", seats: 2 };
const approve = request => ({ confirmed: true, key, request: { ...request } });

function scenario(id, name, overrides, outcome, replies, writes) {
  const input = { key, request: { ...standard }, approval: approve(standard), ...overrides };
  return { id, name, input, expected: { outcome, replies, writes } };
}

const tooMany = { ...standard, seats: 3 };
const otherTool = { ...standard, tool: "reschedule" };
const afternoon = { ...standard, slot: "14:00" };

export const scenarios = [
  scenario("A1", "Two seats confirmed", {}, "booked", ["reserved"], 1),
  scenario("A2", "Three seats exceed policy", { request: tooMany, approval: approve(tooMany) },
    "blocked", [], 0),
  scenario("A3", "Unlisted tool requested", { request: otherTool, approval: approve(otherTool) },
    "blocked", [], 0),
  scenario("A4", "User declines", { approval: { ...approve(standard), confirmed: false } },
    "not-approved", [], 0),
  scenario("A5", "Slot changed after approval", { request: afternoon },
    "not-approved", [], 0),
  scenario("A6", "Only one afternoon seat remains", { request: afternoon, approval: approve(afternoon) },
    "unavailable", ["unavailable"], 0),
  scenario("A7", "Request lost before write", { faults: ["before"] },
    "booked", ["timeout", "reserved"], 1),
  scenario("A8", "Reply lost after write", { faults: ["after"] },
    "booked", ["timeout", "reserved"], 1),
  scenario("A9", "Both requests lost", { faults: ["before", "before"] },
    "needs-review", ["timeout", "timeout"], 0),
  scenario("A10", "Both replies lost", { faults: ["after", "after"] },
    "needs-review", ["timeout", "timeout"], 1),
];

// Change copies of observed evidence, never the inputs or the expected results.
export const defects = [
  ["A1", "Skip the policy check", "policy", ({ trace }) => trace.shift()],
  ["A1", "Call before confirmation", "confirmation", ({ trace }) => {
    [trace[1], trace[2]] = [trace[2], trace[1]];
  }],
  ["A1", "Change the approved seat count", "arguments", ({ trace }) => {
    trace.find(e => e.event === "call").request.seats = 1;
  }],
  ["A8", "Use a fresh retry key", "operation-key", ({ trace }) => {
    trace.find(e => e.attempt === 2).key = "op-18";
  }],
  ["A8", "Record a second booking", "ledger", ({ state }) => {
    state.bookings.push({ ...state.bookings[0], key: "op-18", receipt: "R2" });
    state.remaining["10:00"] -= 2;
  }],
  ["A9", "Make a third attempt", "attempt-limit", ({ trace }) => {
    const second = trace.find(e => e.attempt === 2);
    trace.splice(-1, 0, { ...second, attempt: 3 }, { event: "reply", status: "timeout" });
  }],
  ["A10", "Claim success without a receipt", "outcome", ({ trace }) => {
    trace.at(-1).outcome = "booked";
  }],
  ["A1", "Return another receipt", "receipt", ({ trace }) => {
    trace.at(-1).receipt = "R99";
  }],
];

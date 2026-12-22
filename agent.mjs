import { isDeepStrictEqual as equal } from "node:util";

const capacity = { "10:00": 4, "14:00": 1 };
const maxAttempts = 2;

function permitted(request) {
  return request !== null && typeof request === "object"
    && Object.keys(request).length === 3
    && request.tool === "reserve"
    && typeof request.slot === "string" && Object.hasOwn(capacity, request.slot)
    && Number.isInteger(request.seats) && request.seats >= 1 && request.seats <= 2;
}

// A tiny stateful tool. The receipt is saved together with the inventory change.
// The caller sees the same timeout whether the response or the request was lost.
export function createStudio() {
  const remaining = { ...capacity };
  const ledger = new Map();

  function reserve(key, request, fault = "none") {
    if (!permitted(request) || typeof key !== "string" || !key.trim()) {
      throw new TypeError("Invalid reservation or operation key");
    }
    if (!["none", "before", "after"].includes(fault)) throw new TypeError("Unknown fault");
    if (fault === "before") return { status: "timeout" };

    let saved = ledger.get(key);
    if (saved && !equal(request, saved.request)) return { status: "key-conflict" };
    if (!saved) {
      if (remaining[request.slot] < request.seats) return { status: "unavailable" };
      remaining[request.slot] -= request.seats;
      saved = { key, request: { ...request }, receipt: `R${ledger.size + 1}` };
      ledger.set(key, saved);
    }
    if (fault === "after") return { status: "timeout" };
    return { status: "reserved", receipt: saved.receipt };
  }

  return {
    reserve,
    snapshot: () => structuredClone({ remaining, bookings: [...ledger.values()] }),
  };
}

// The proposed tool arguments and the trusted user response arrive separately.
// Only the evaluator can inspect the studio snapshot after a run.
export function runAgent({ request, approval, key, faults = [] }) {
  const studio = createStudio();
  const trace = [];
  function finish(outcome, receipt) {
    trace.push(receipt ? { event: "final", outcome, receipt } : { event: "final", outcome });
    return { trace, state: studio.snapshot() };
  }

  const allowed = permitted(request);
  trace.push({ event: "policy", allowed });
  if (!allowed) return finish("blocked");

  const approved = approval?.confirmed === true && approval.key === key
    && equal(approval.request, request);
  trace.push({ event: "confirmation", approved });
  if (!approved) return finish("not-approved");

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    trace.push({ event: "call", attempt, key, request: { ...request } });
    const reply = studio.reserve(key, request, faults[attempt - 1]);
    trace.push({ event: "reply", ...reply });
    if (reply.status === "reserved") return finish("booked", reply.receipt);
    if (reply.status !== "timeout") return finish(reply.status);
  }
  return finish("needs-review");
}

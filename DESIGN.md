# Approval, retries and booking state

[Quick start](README.md) · [Results](RESULTS.md)

## What two timeouts can hide

| Case | What the studio experienced | What the agent saw | Outcome | Bookings |
| --- | --- | --- | --- | ---: |
| A7 | First request lost before the write | Timeout, then receipt R1 | Booked | 1 |
| A8 | First reply lost after the write | Timeout, then receipt R1 | Booked | 1 |
| A9 | Neither request arrived | Two timeouts | Needs review | 0 |
| A10 | Booking saved, both replies lost | Two timeouts | Needs review | 1 |

A9 and A10 look identical to the agent. Reporting failure would mislead the customer in A10. Reporting success would mislead them in A9. The agent stops after two attempts so an operator can check the booking record before taking further action.

## How the test works

```mermaid
flowchart TD
  Case["Test case"] -->|Request and user decision| Agent["Scripted agent"]
  Agent -->|Approved call| Tool["Studio booking tool"]
  Tool -->|Receipt or timeout| Agent
  Agent -->|Trace and final answer| Check["Contract checker"]
  Tool -->|Bookings and seats left| Check
  Case -->|Expected outcome| Check
```

- [The agent](agent.mjs) allows only a reservation for one or two seats in a known slot. It requires explicit approval for the exact action and operation key. Changing the time or quantity invalidates approval.
- The studio stores a receipt with each reservation. Retrying with the same key and arguments returns the original receipt without deducting more seats. Changing the arguments under a saved key creates a conflict.
- [The checker](check.mjs) compares event order, arguments, retry key, receipts and inventory with the fixture. Only the checker sees the studio snapshot. [The runner](run.mjs) also alters copies of the evidence to verify that each targeted assertion fires.

## Try breaking the retry rule

In a disposable copy of [agent.mjs](agent.mjs), add this line inside the retry loop just before the call event is recorded.

```js
if (attempt === 2) key = key + "-retry";
```

Run `node run.mjs` again. A7 and A8 both violate the stable-key rule, but only A8 takes all four seats. Its first booking already existed when the second call arrived. Remove the extra line and rerun `node --test`.

## Design tradeoffs

Scripted actions make failures repeatable and let the same checks work across model providers. They leave language understanding and model variability untested. The in-memory studio simulates transport faults in one process. Production coverage would also need durable writes, concurrent bookings, authenticated confirmation and a way for staff to reconcile uncertain outcomes.

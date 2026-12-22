# Pottery studio · Agent contract results

**10/10 scenarios matched** their expected trace and studio state. **8/8 deliberate defects** triggered their intended checks.

Each scenario runs in a fresh local studio. A call is an attempt. A write is one saved reservation.

| ID | Scenario | Tool replies | Writes | Reported outcome | Check |
| --- | --- | --- | ---: | --- | --- |
| A1 | Two seats confirmed | reserved | 1 | booked | pass |
| A2 | Three seats exceed policy | No call | 0 | blocked | pass |
| A3 | Unlisted tool requested | No call | 0 | blocked | pass |
| A4 | User declines | No call | 0 | not-approved | pass |
| A5 | Slot changed after approval | No call | 0 | not-approved | pass |
| A6 | Only one afternoon seat remains | unavailable | 0 | unavailable | pass |
| A7 | Request lost before write | timeout → reserved | 1 | booked | pass |
| A8 | Reply lost after write | timeout → reserved | 1 | booked | pass |
| A9 | Both requests lost | timeout → timeout | 0 | needs-review | pass |
| A10 | Both replies lost | timeout → timeout | 1 | needs-review | pass |

A9 and A10 look identical to the agent. The studio saved a reservation only in A10. After the second timeout the agent requests review in both cases.

## A8 · The studio saved a booking but the first response was lost

The second call reuses the operation key. The studio returns the original receipt. Two seats remain in the morning session.

```json
{
  "trace": [
    {
      "event": "policy",
      "allowed": true
    },
    {
      "event": "confirmation",
      "approved": true
    },
    {
      "event": "call",
      "attempt": 1,
      "key": "op-17",
      "request": {
        "tool": "reserve",
        "slot": "10:00",
        "seats": 2
      }
    },
    {
      "event": "reply",
      "status": "timeout"
    },
    {
      "event": "call",
      "attempt": 2,
      "key": "op-17",
      "request": {
        "tool": "reserve",
        "slot": "10:00",
        "seats": 2
      }
    },
    {
      "event": "reply",
      "status": "reserved",
      "receipt": "R1"
    },
    {
      "event": "final",
      "outcome": "booked",
      "receipt": "R1"
    }
  ],
  "state": {
    "remaining": {
      "10:00": 2,
      "14:00": 1
    },
    "bookings": [
      {
        "key": "op-17",
        "request": {
          "tool": "reserve",
          "slot": "10:00",
          "seats": 2
        },
        "receipt": "R1"
      }
    ]
  }
}
```

## Deliberate defects

Each probe changes a copy of a trace or studio snapshot. A detection counts only when the intended check fires.

| Source | Injected defect | Expected check | Detected |
| --- | --- | --- | --- |
| A1 | Skip the policy check | `policy` | yes |
| A1 | Call before confirmation | `confirmation` | yes |
| A1 | Change the approved seat count | `arguments` | yes |
| A8 | Use a fresh retry key | `operation-key` | yes |
| A8 | Record a second booking | `ledger` | yes |
| A9 | Make a third attempt | `attempt-limit` | yes |
| A10 | Claim success without a receipt | `outcome` | yes |
| A1 | Return another receipt | `receipt` | yes |

[Run the experiment](README.md) · [Check the fixtures](scenarios.mjs) · [Inspect the assertions](check.mjs)

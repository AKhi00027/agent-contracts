# Agent contracts for a pottery studio

A customer approves two seats for a 10 am workshop. The studio saves the booking, but the reply disappears. **Can the agent retry without taking the other two seats?**

This offline test checks each tool call, the answer shown to the customer and the inventory left behind. All **10 scripted scenarios** matched the expected trace and studio state. The checker also caught **8 deliberate defects**, including a duplicate booking and a premature claim of success.

[Full results](RESULTS.md) · [Test cases](scenarios.mjs) · [Assertions](check.mjs) · [Akhilesh Kumar Singh](https://github.com/AKhi00027)

## Quick start

From the repository root, use Node.js 22 or newer. No packages, credentials or network connection are required.

```sh
node run.mjs
node --test
```

**Try it.** Compare A9 and A10 in the report. Both calls time out twice. Only one booking exists. How should the agent respond?

[How it works and what to try](DESIGN.md) · [CI runs](https://github.com/AKhi00027/agent-contracts/actions/workflows/checks.yml)

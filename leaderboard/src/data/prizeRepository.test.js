import assert from "node:assert/strict";
import test from "node:test";
import {
  __setPrizeDataClientForTests,
  loadPrizeSummary,
  publishSeasonPayouts,
} from "./prizeRepository.js";

test("prize summary reads only the aggregate operation and verifies its amount", async () => {
  const calls = [];
  __setPrizeDataClientForTests({ queries: {
    prizePoolSummary: async (...args) => {
      calls.push(args);
      return { data: { seasonId: "season-1", confirmedPaidEntryCount: 2,
        prizePoolCents: 1000, payoutConfigJson: null } };
    },
  } });
  try {
    assert.equal((await loadPrizeSummary({ seasonId: "season-1" })).prizePoolCents, 1000);
    assert.deepEqual(calls[0], [{ seasonId: "season-1" }, { authMode: "userPool" }]);
  } finally {
    __setPrizeDataClientForTests(null);
  }
});

test("invalid aggregate responses and unconfirmed payout writes fail closed", async () => {
  __setPrizeDataClientForTests({
    queries: { prizePoolSummary: async () => ({ data: {
      seasonId: "season-1", confirmedPaidEntryCount: 2, prizePoolCents: 500,
    } }) },
    mutations: { publishSeasonPayouts: async () => ({ data: "unexpected" }) },
  });
  try {
    await assert.rejects(loadPrizeSummary({ seasonId: "season-1" }), /could not be verified/);
    await assert.rejects(publishSeasonPayouts({ seasonId: "season-1", tiers: [
      { position: 1, amountCents: 500 }, { position: 2, amountCents: 0 },
      { position: 3, amountCents: 0 }, { position: 4, amountCents: 0 },
    ] }), /could not be confirmed/);
  } finally {
    __setPrizeDataClientForTests(null);
  }
});

test("payout publishing sends four cent amounts through the original mutation", async () => {
  let input;
  __setPrizeDataClientForTests({ mutations: {
    publishSeasonPayouts: async (argumentsValue, options) => {
      input = { argumentsValue, options };
      return { data: argumentsValue.payoutConfigJson };
    },
  } });
  try {
    await publishSeasonPayouts({ seasonId: "season-1", tiers: [
      { position: 1, amountCents: 500, label: "Winner" },
      { position: 2, amountCents: 500 },
      { position: 3, amountCents: 0 },
      { position: 4, amountCents: 0 },
    ] });
    assert.deepEqual(Object.keys(input.argumentsValue).sort(), ["payoutConfigJson", "seasonId"]);
    assert.deepEqual(input.options, { authMode: "userPool" });
    assert.deepEqual(JSON.parse(input.argumentsValue.payoutConfigJson).map((tier) => tier.amountCents), [500, 500, 0, 0]);
  } finally {
    __setPrizeDataClientForTests(null);
  }
});

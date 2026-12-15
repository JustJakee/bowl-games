import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { normalizePayoutDraft, PayoutSummary, toDraft } from "./AdminPayoutsPage.jsx";
import { parsePayoutTiers } from "../../shared/prizeRules.mjs";

const fourAmounts = [
  { position: 1, amount: "5.00", label: "" },
  { position: 2, amount: "5", label: "" },
  { position: 3, amount: "0.00", label: "" },
  { position: 4, amount: "0", label: "" },
];

test("admin sees the full prize pool and collected fees separately", () => {
  const markup = renderToStaticMarkup(<PayoutSummary summary={{
    totalEntryCount: 20, confirmedPaidEntryCount: 15, prizePoolCents: 10000,
  }} />);
  const text = markup.replace(/<style[^>]*>.*?<\/style>|<[^>]*>/gs, "");
  assert.match(text, /Total entries20Current prize pool\$100\.00/);
  assert.match(text, /Confirmed paid entries15Fees collected\$75\.00/);
});

test("admin inputs four exact dollar amounts totaling the full prize pool", () => {
  const tiers = normalizePayoutDraft(fourAmounts, 1000);
  assert.deepEqual(tiers.map((tier) => tier.amountCents), [500, 500, 0, 0]);
  assert.deepEqual(toDraft(tiers, 1000).map((tier) => tier.amount), ["5.00", "5.00", "0.00", "0.00"]);
  assert.deepEqual(toDraft(tiers, 1500).map((tier) => tier.amount), ["5.00", "5.00", "0.00", "0.00"]);
  assert.deepEqual(toDraft(null).map((tier) => tier.amount), ["", "", "", ""]);
});

test("existing percentages are offered for review without changing the saved record", () => {
  const legacy = parsePayoutTiers(JSON.stringify([
    { position: 1, percentageBasisPoints: 5000 },
    { position: 2, percentageBasisPoints: 5000 },
  ]));
  assert.deepEqual(toDraft(legacy, 1000).map((tier) => tier.amount), ["5.00", "5.00", "", ""]);
  assert.deepEqual(toDraft(legacy, 1500).map((tier) => tier.amount), ["7.50", "7.50", "", ""]);
});

test("admin rejects incomplete, fractional-cent, negative and mismatched totals", () => {
  const tiers = normalizePayoutDraft([
    { position: 1, amount: "3.33", label: "" },
    { position: 2, amount: "6.67", label: "" },
    { position: 3, amount: "0", label: "" },
    { position: 4, amount: "0", label: "" },
  ], 1000);
  assert.deepEqual(tiers.map((tier) => tier.amountCents), [333, 667, 0, 0]);
  assert.throws(() => normalizePayoutDraft(fourAmounts.slice(0, 3), 1000), /all four/);
  assert.throws(() => normalizePayoutDraft([
    { ...fourAmounts[0], amount: "5.001" }, ...fourAmounts.slice(1),
  ], 1000), /two decimal places/);
  assert.throws(() => normalizePayoutDraft([
    { ...fourAmounts[0], amount: "-5" }, ...fourAmounts.slice(1),
  ], 1000), /non-negative/);
  assert.throws(() => normalizePayoutDraft(fourAmounts, 900), /current prize pool/);
  assert.throws(() => normalizePayoutDraft(fourAmounts, 1100), /current prize pool/);
});

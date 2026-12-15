import assert from "node:assert/strict";
import test from "node:test";
import {
  calculatePayouts,
  calculatePrizePoolCents,
  countPrizeEntries,
  formatUsdCents,
  parsePayoutTiers,
  validatePayoutTiers,
} from "./prizeRules.mjs";

const entry = (id, owner, paymentStatus, extra = {}) => ({
  id, owner, seasonId: "season-1", paymentStatus,
  isDeleted: false, createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z", ...extra,
});

test("each active-season player counts once regardless of payment status", () => {
  const entries = [
    entry("old", "owner-1", "paid"),
    entry("current", "owner-1", "unpaid", { updatedAt: "2026-01-03T00:00:00Z" }),
    entry("linked-old", "owner-1", "paid", { userProfileId: "profile-1" }),
    entry("paid", "owner-2", "paid"),
    entry("uppercase", "owner-3", "PAID"),
    entry("unknown", "owner-4", "unknown"),
    entry("missing", "owner-5", null),
    entry("waived", "owner-6", "waived"),
    entry("refunded", "owner-7", "refunded"),
    entry("deleted", "owner-8", "paid", { isDeleted: true }),
    entry("other-season", "owner-9", "paid", { seasonId: "season-2" }),
    entry("unattributed", null, "paid"),
  ];
  const counts = countPrizeEntries({ entries, seasonId: "season-1" });
  assert.deepEqual(counts, { totalEntryCount: 7, confirmedPaidEntryCount: 2 });
  assert.equal(formatUsdCents(calculatePrizePoolCents(counts.totalEntryCount)), "$35.00");
  assert.deepEqual(countPrizeEntries({ entries: [], seasonId: "season-1" }),
    { totalEntryCount: 0, confirmedPaidEntryCount: 0 });
  assert.equal(calculatePrizePoolCents(0), 0);

  const afterPayment = entries.map((row) => row.id === "current"
    ? { ...row, paymentStatus: "paid" } : row);
  assert.deepEqual(countPrizeEntries({ entries: afterPayment, seasonId: "season-1" }),
    { totalEntryCount: 7, confirmedPaidEntryCount: 3 });
});

test("legacy canonical selection considers latest pick activity", () => {
  const entries = [
    entry("older-edit", "owner-1", "paid"),
    entry("newer-entry", "owner-1", "unpaid", { updatedAt: "2026-01-03T00:00:00Z" }),
  ];
  const picks = [{ entryId: "older-edit", updatedAt: "2026-01-04T00:00:00Z" }];
  assert.deepEqual(countPrizeEntries({ entries, picks, seasonId: "season-1" }),
    { totalEntryCount: 1, confirmedPaidEntryCount: 1 });
});

test("four fixed payout tiers allow zero and require consecutive cent amounts", () => {
  const valid = validatePayoutTiers([
    { position: 2, amountCents: 500, label: "Runner up" },
    { position: 1, amountCents: 500, label: "Champion" },
    { position: 3, amountCents: 0 },
    { position: 4, amountCents: 0 },
  ]);
  assert.deepEqual(valid.map((tier) => tier.amountCents), [500, 500, 0, 0]);
  assert.equal(parsePayoutTiers(null), null);
  assert.throws(() => validatePayoutTiers([{ position: 1, amountCents: 500 }]), /all four/);
  assert.throws(() => validatePayoutTiers([
    { position: 1, amountCents: 500 },
    { position: 1, amountCents: 500 },
    { position: 3, amountCents: 0 },
    { position: 4, amountCents: 0 },
  ]), /consecutive/);
  assert.throws(() => validatePayoutTiers([
    { position: 1, amountCents: -1 }, { position: 2, amountCents: 0 },
    { position: 3, amountCents: 0 }, { position: 4, amountCents: 0 },
  ]), /non-negative/);
});

test("fixed dollar payouts remain unchanged when total entry count changes", () => {
  const tiers = validatePayoutTiers([
    { position: 1, amountCents: 500 }, { position: 2, amountCents: 500 },
    { position: 3, amountCents: 0 }, { position: 4, amountCents: 0 },
  ]);
  assert.deepEqual(calculatePayouts(1000, tiers).map((tier) => tier.payoutCents), [500, 500, 0, 0]);
  assert.deepEqual(calculatePayouts(1500, tiers).map((tier) => tier.payoutCents), [500, 500, 0, 0]);
});

test("existing percentage records remain readable until an admin replaces them", () => {
  const tiers = parsePayoutTiers(JSON.stringify([
    { position: 1, percentageBasisPoints: 3333 },
    { position: 2, percentageBasisPoints: 3333 },
    { position: 3, percentageBasisPoints: 3334 },
  ]));
  assert.deepEqual(calculatePayouts(1, tiers).map((tier) => tier.payoutCents), [0, 0, 1]);
  assert.deepEqual(calculatePayouts(2, tiers).map((tier) => tier.payoutCents), [1, 0, 1]);
  const payouts = calculatePayouts(calculatePrizePoolCents(7), tiers);
  assert.equal(payouts.reduce((sum, tier) => sum + tier.payoutCents, 0), 3500);
  assert.deepEqual(calculatePayouts(0, tiers).map((tier) => tier.payoutCents), [0, 0, 0]);
});

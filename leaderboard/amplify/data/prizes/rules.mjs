import {
  calculatePrizePoolCents,
  countPrizeEntries,
  parsePayoutTiers,
  validatePayoutTiers,
} from "../../../shared/prizeRules.mjs";

const groupsFor = (identity) => identity?.groups || identity?.claims?.["cognito:groups"] || [];

export const assertPrizeReader = (identity) => {
  if (!identity?.sub || !groupsFor(identity).some((group) => ["player", "admin"].includes(group)))
    throw new Error("A signed-in player or administrator is required.");
};

export const assertPayoutAdmin = (identity) => {
  if (!identity?.sub || !groupsFor(identity).includes("admin"))
    throw new Error("Administrator authorization is required.");
};

export const assertActivePrizeSeason = (season, seasonId) => {
  if (!season || season.id !== seasonId || season.isActive !== true)
    throw new Error("The active season is unavailable.");
};

export const buildPrizeSummary = ({ season, seasonId, entries, picks, config }) => {
  assertActivePrizeSeason(season, seasonId);
  const { totalEntryCount, confirmedPaidEntryCount } = countPrizeEntries({ entries, picks, seasonId });
  return {
    seasonId,
    totalEntryCount,
    confirmedPaidEntryCount,
    prizePoolCents: calculatePrizePoolCents(totalEntryCount),
    payoutConfigJson: config?.payoutConfigJson || null,
  };
};

export const preparePayoutPublication = (identity, serializedTiers, poolCents) => {
  assertPayoutAdmin(identity);
  const tiers = parsePayoutTiers(serializedTiers);
  if (!tiers) throw new Error("A valid payout distribution is required.");
  const amounts = validatePayoutTiers(tiers);
  if (!Number.isSafeInteger(poolCents) || poolCents < 0)
    throw new Error("The current prize pool is invalid.");
  const allocatedCents = amounts.reduce((sum, tier) => sum + BigInt(tier.amountCents), 0n);
  if (allocatedCents !== BigInt(poolCents))
    throw new Error("The four payout amounts must total the current prize pool exactly.");
  return JSON.stringify(amounts);
};

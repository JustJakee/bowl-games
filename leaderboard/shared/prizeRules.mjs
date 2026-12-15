import { selectCanonicalEntriesByUser } from "../src/data/canonicalEntry.js";

export const ENTRY_FEE_CENTS = 500;
export const MAX_PAYOUT_PLACES = 4;

const validateLegacyPayoutTiers = (tiers) => {
  if (!Array.isArray(tiers) || tiers.length === 0 || tiers.length > 20)
    throw new Error("Add at least one payout place (maximum 20).");

  const normalized = tiers.map((tier) => {
    const position = Number(tier?.position);
    const percentageBasisPoints = Number(tier?.percentageBasisPoints);
    const label = String(tier?.label || "").trim();
    if (!Number.isSafeInteger(position) || position < 1 || position > 20)
      throw new Error("Each payout place must be a positive whole number.");
    if (
      !Number.isSafeInteger(percentageBasisPoints) ||
      percentageBasisPoints < 1 ||
      percentageBasisPoints > 10000
    ) throw new Error("Each payout percentage must be greater than 0 and at most 100.");
    if (label.length > 60)
      throw new Error("Payout labels must be 60 characters or fewer.");
    return { position, percentageBasisPoints, label };
  }).sort((left, right) => left.position - right.position);

  if (normalized.some((tier, index) => tier.position !== index + 1))
    throw new Error("Payout places must be consecutive, starting with first place.");
  if (normalized.reduce((sum, tier) => sum + tier.percentageBasisPoints, 0) !== 10000)
    throw new Error("Payout percentages must total exactly 100%.");
  return normalized;
};

export const validatePayoutTiers = (tiers) => {
  if (!Array.isArray(tiers) || tiers.length !== MAX_PAYOUT_PLACES)
    throw new Error("Enter dollar amounts for all four places.");

  const normalized = tiers.map((tier) => {
    const position = Number(tier?.position);
    const amountCents = tier?.amountCents;
    const label = String(tier?.label || "").trim();
    if (!Number.isSafeInteger(position) || position < 1 || position > MAX_PAYOUT_PLACES)
      throw new Error("Each payout place must be between 1st and 4th.");
    if (!Number.isSafeInteger(amountCents) || amountCents < 0)
      throw new Error("Each payout amount must be a non-negative dollar amount.");
    if (label.length > 60)
      throw new Error("Payout labels must be 60 characters or fewer.");
    return { position, amountCents, label };
  }).sort((left, right) => left.position - right.position);

  if (normalized.some((tier, index) => tier.position !== index + 1))
    throw new Error("Payout places must be consecutive, starting with first place.");
  return normalized;
};

export const parsePayoutTiers = (value) => {
  if (value === null || value === undefined || value === "") return null;
  let parsed;
  try {
    parsed = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    throw new Error("The saved payout configuration is invalid.");
  }
  if (Array.isArray(parsed) && parsed.every((tier) =>
    tier && Object.hasOwn(tier, "percentageBasisPoints")))
    return validateLegacyPayoutTiers(parsed);
  return validatePayoutTiers(parsed);
};

export const countPrizeEntries = ({ entries = [], picks = [], seasonId }) => {
  // Owner is the stable identity for current entries. Legacy rows with and
  // without profile linkage must not count twice for one owner.
  const normalizedEntries = entries.filter((entry) =>
    entry?.owner || entry?.userProfileId || entry?.userProfile?.id,
  ).map((entry) => entry?.owner
    ? { ...entry, userProfileId: null, userProfile: null }
    : entry);
  const currentEntries = selectCanonicalEntriesByUser({ entries: normalizedEntries, picks, seasonId });
  return {
    totalEntryCount: currentEntries.length,
    confirmedPaidEntryCount: currentEntries.filter(
      (entry) => String(entry.paymentStatus || "").toLowerCase() === "paid",
    ).length,
  };
};

export const calculatePrizePoolCents = (totalEntryCount) => {
  if (!Number.isSafeInteger(totalEntryCount) || totalEntryCount < 0 ||
      !Number.isSafeInteger(totalEntryCount * ENTRY_FEE_CENTS))
    throw new Error("The total entry count is invalid.");
  return totalEntryCount * ENTRY_FEE_CENTS;
};

export const calculatePayouts = (poolCents, tiers) => {
  if (!Number.isSafeInteger(poolCents) || poolCents < 0)
    throw new Error("The prize pool is invalid.");
  if (Array.isArray(tiers) && tiers.every((tier) =>
    tier && Object.hasOwn(tier, "amountCents")))
    return validatePayoutTiers(tiers).map((tier) => ({ ...tier, payoutCents: tier.amountCents }));
  const validTiers = validateLegacyPayoutTiers(tiers);
  const allocations = validTiers.map((tier) => {
    const product = BigInt(poolCents) * BigInt(tier.percentageBasisPoints);
    return {
      ...tier,
      payoutCents: Number(product / 10000n),
      remainder: Number(product % 10000n),
    };
  });
  let remaining = poolCents - allocations.reduce((sum, tier) => sum + tier.payoutCents, 0);
  for (const tier of [...allocations].sort((left, right) =>
    right.remainder - left.remainder || left.position - right.position,
  )) {
    if (remaining <= 0) break;
    tier.payoutCents += 1;
    remaining -= 1;
  }
  return allocations.map(({ remainder, ...tier }) => tier);
};

export const formatUsdCents = (cents) => new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD",
}).format(cents / 100);


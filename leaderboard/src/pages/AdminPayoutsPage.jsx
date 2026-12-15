import { useEffect, useRef, useState } from "react";
import {
  Alert, Box, Button, CircularProgress, Stack, TextField, Typography,
} from "@mui/material";
import Panel from "../components/common/Panel.jsx";
import { useScoreboard } from "../context/NCAAFDataContext.jsx";
import { usePrizeSummary } from "../hooks/usePrizeSummary.js";
import { publishSeasonPayouts } from "../data/prizeRepository.js";
import { calculatePayouts, ENTRY_FEE_CENTS, formatUsdCents, MAX_PAYOUT_PLACES, parsePayoutTiers, validatePayoutTiers } from "../../shared/prizeRules.mjs";
import { formatPlace } from "../utils/rulesPresentation.js";

export const toDraft = (tiers, poolCents) => {
  const payouts = tiers ? calculatePayouts(poolCents, tiers) : [];
  return Array.from({ length: MAX_PAYOUT_PLACES }, (_, index) => {
    const tier = payouts.find((item) => item.position === index + 1);
    return {
      position: index + 1,
      amount: tier ? (tier.payoutCents / 100).toFixed(2) : "",
      label: tier?.label || "",
    };
  });
};

const parseDollarCents = (amount) => {
  const value = String(amount).trim();
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(value))
    throw new Error("Enter a non-negative dollar amount with no more than two decimal places for each place.");
  const [whole, fraction = ""] = value.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) throw new Error("The payout amount is too large.");
  return cents;
};

export const normalizePayoutDraft = (draft, poolCents) => {
  const tiers = validatePayoutTiers(draft.map((tier) => ({
    position: tier.position,
    amountCents: parseDollarCents(tier.amount),
    label: tier.label,
  })));
  if (!Number.isSafeInteger(poolCents) || poolCents < 0)
    throw new Error("The current prize pool is unavailable.");
  if (tiers.reduce((sum, tier) => sum + BigInt(tier.amountCents), 0n) !== BigInt(poolCents))
    throw new Error("The four payout amounts must total the current prize pool exactly.");
  return tiers;
};

export const PayoutSummary = ({ summary }) => (
  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", md: "repeat(4, 1fr)" }, gap: 2 }}>
    <Box>
      <Typography color="text.secondary" variant="body2">Total entries</Typography>
      <Typography variant="h5">{summary.totalEntryCount}</Typography>
    </Box>
    <Box>
      <Typography color="text.secondary" variant="body2">Current prize pool</Typography>
      <Typography variant="h5" color="primary.main">{formatUsdCents(summary.prizePoolCents)}</Typography>
    </Box>
    <Box>
      <Typography color="text.secondary" variant="body2">Confirmed paid entries</Typography>
      <Typography variant="h5">{summary.confirmedPaidEntryCount}</Typography>
    </Box>
    <Box>
      <Typography color="text.secondary" variant="body2">Fees collected</Typography>
      <Typography variant="h5">{formatUsdCents(summary.confirmedPaidEntryCount * ENTRY_FEE_CENTS)}</Typography>
    </Box>
  </Box>
);

const AdminPayoutsPage = () => {
  const { season } = useScoreboard();
  const { summary, loading, error, reload } = usePrizeSummary();
  const [draft, setDraft] = useState(() => toDraft(null));
  const [draftError, setDraftError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [legacyConfig, setLegacyConfig] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const draftScopeRef = useRef("");

  useEffect(() => {
    const scope = `${season?.id || ""}:${summary?.payoutConfigJson || ""}`;
    if (dirty && draftScopeRef.current.startsWith(`${season?.id || ""}:`)) return;
    try {
      const savedTiers = parsePayoutTiers(summary?.payoutConfigJson);
      setDraft(toDraft(savedTiers, summary?.prizePoolCents));
      setLegacyConfig(Boolean(savedTiers?.some((tier) => Object.hasOwn(tier, "percentageBasisPoints"))));
      setDraftError("");
    } catch {
      setDraft(toDraft(null));
      setLegacyConfig(false);
      setDraftError("The saved payout configuration is invalid. Enter four dollar amounts to replace it.");
    }
    draftScopeRef.current = scope;
    setDirty(false);
  }, [season?.id, summary?.payoutConfigJson, summary?.prizePoolCents]);

  const update = (index, field, value) => {
    setDraft((current) => current.map((tier, tierIndex) =>
      tierIndex === index ? { ...tier, [field]: value } : tier,
    ));
    setDirty(true);
    setDraftError("");
    setMessage("");
  };
  const save = async () => {
    let tiers;
    try {
      tiers = normalizePayoutDraft(draft, summary?.prizePoolCents);
    } catch (validationError) {
      setDraftError(validationError.message);
      return;
    }
    setSaving(true);
    setDraftError("");
    setMessage("");
    try {
      await publishSeasonPayouts({ seasonId: season.id, tiers });
      setDirty(false);
      setLegacyConfig(false);
      setMessage("Payout amounts published.");
      await reload();
    } catch (saveError) {
      setDraftError(saveError.message || "The payout distribution could not be published.");
    } finally {
      setSaving(false);
    }
  };

  let totalCents = null;
  try {
    totalCents = draft.reduce((sum, tier) => sum + parseDollarCents(tier.amount), 0);
    if (!Number.isSafeInteger(totalCents)) totalCents = null;
  } catch {
    // Incomplete draft: keep the total blank until every amount is valid.
  }
  return (
    <Stack spacing={2.5} sx={{ maxWidth: 850, mx: "auto", minWidth: 0 }}>
      <Box>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 900 }}>Season Payouts</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          Publish dollar amounts for {season?.name || "the active season"}. Each entry adds {formatUsdCents(ENTRY_FEE_CENTS)} to the prize pool, paid or unpaid.
        </Typography>
      </Box>
      <Panel>
        {loading && !summary ? <CircularProgress size={24} aria-label="Loading prize information" /> : null}
        {error ? <Alert severity="warning" action={<Button color="inherit" onClick={reload}>Retry</Button>}>{error}</Alert> : null}
        {summary ? <PayoutSummary summary={summary} /> : null}
      </Panel>
      <Panel component="section">
        <Typography component="h2" variant="h6" sx={{ fontWeight: 800 }}>Winning places</Typography>
        <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5, mb: 2 }}>
          Enter a dollar amount for each place. The four amounts must total the current prize pool when you save.
        </Typography>
        {legacyConfig ? (
          <Alert severity="info" sx={{ mb: 2 }}>
            Existing percentages are shown as dollar amounts for the current pool. Review all four places and publish to save fixed amounts.
          </Alert>
        ) : null}
        {summary?.payoutConfigJson && totalCents !== null && totalCents !== summary.prizePoolCents ? (
          <Alert severity="warning" sx={{ mb: 2 }}>
            The four amounts don’t match the current prize pool. Review them before publishing.
          </Alert>
        ) : null}
        {summary && !summary.payoutConfigJson ? <Typography sx={{ mb: 2 }}>No payout distribution configured.</Typography> : null}
        <Stack spacing={1}>
          {draft.map((tier, index) => (
            <Box key={tier.position} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "112px minmax(0, 1fr) 150px" }, alignItems: "center", gap: 1, p: 1.25, border: "1px solid", borderColor: "divider", borderRadius: 2, minWidth: 0 }}>
              <Typography sx={{ fontWeight: 800 }}>{formatPlace(tier.position)} place</Typography>
              <TextField label="Label (optional)" size="small" value={tier.label} onChange={(event) => update(index, "label", event.target.value)} inputProps={{ maxLength: 60 }} sx={{ minWidth: 0 }} />
              <TextField label="Amount ($)" type="number" size="small" value={tier.amount} onChange={(event) => update(index, "amount", event.target.value)} inputProps={{ min: 0, step: 0.01 }} sx={{ minWidth: 0 }} />
            </Box>
          ))}
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2 }} alignItems={{ sm: "center" }}>
          <Typography variant="body2" color={totalCents === summary?.prizePoolCents ? "success.main" : "text.secondary"}>
            Total: {totalCents === null ? "—" : formatUsdCents(totalCents)}
          </Typography>
          <Box sx={{ flexGrow: 1 }} />
          <Button variant="contained" onClick={save} disabled={saving || (!dirty && !legacyConfig) || !summary}>{saving ? "Publishing..." : "Publish payouts"}</Button>
        </Stack>
        {draftError ? <Alert severity="error" sx={{ mt: 2 }}>{draftError}</Alert> : null}
        {message ? <Alert severity="success" sx={{ mt: 2 }}>{message}</Alert> : null}
      </Panel>
    </Stack>
  );
};

export default AdminPayoutsPage;

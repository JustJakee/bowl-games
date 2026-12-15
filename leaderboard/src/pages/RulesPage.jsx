import { Box, Stack, Typography } from "@mui/material";
import Panel from "../components/common/Panel.jsx";
import { useScoreboard } from "../context/NCAAFDataContext.jsx";
import { usePrizeSummary } from "../hooks/usePrizeSummary.js";
import { ENTRY_FEE_CENTS, formatUsdCents, parsePayoutTiers } from "../../shared/prizeRules.mjs";
import { resolvedTiebreakerGame } from "../../shared/gameEligibility.mjs";
import { formatPlace, formatRulesDeadline } from "../utils/rulesPresentation.js";

const RuleSection = ({ title, children }) => (
  <Panel component="section" sx={{ minWidth: 0 }}>
    <Typography component="h2" variant="h6" sx={{ fontWeight: 800, mb: 1.25 }}>
      {title}
    </Typography>
    {children}
  </Panel>
);

export const RulesContent = ({ deadline, summary, loading, tiebreakerRequired = true, tiebreakerName }) => {
  let payouts = null;
  try {
    const tiers = parsePayoutTiers(summary?.payoutConfigJson);
    if (tiers?.length === 4 && tiers.every((tier) => Number.isSafeInteger(tier.amountCents)))
      payouts = tiers;
  } catch {
    // Show no award amount unless all four fixed dollar payouts are configured.
  }
  return (
    <Stack spacing={{ xs: 2, md: 2.5 }} sx={{ maxWidth: 1100, mx: "auto", minWidth: 0, pb: 2 }}>
      <Box component="header">
        <Typography component="h1" variant="h3" sx={{ fontSize: { xs: "2rem", sm: "2.5rem" }, fontWeight: 900 }}>
          Rules &amp; Prizes
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          Everything you need to know before kickoff.
        </Typography>
      </Box>

      <RuleSection title="Entry & Payment">
        <Typography>Entry is {formatUsdCents(ENTRY_FEE_CENTS)} per player. Every entry counts toward the prize pool, paid or unpaid.</Typography>
      </RuleSection>

      <RuleSection title="Pick Deadline">
        <Typography>
          All picks{tiebreakerRequired ? ", including the required tiebreaker," : ""} must be completed before the official deadline.
          Once picks lock, no selections can be changed — even for games played later.
        </Typography>
        <Typography color="primary.main" sx={{ mt: 1.5, fontWeight: 700 }}>
          {deadline === "Deadline unavailable" ? deadline : `Current deadline: ${deadline}`}
        </Typography>
      </RuleSection>

      <RuleSection title="Scoring">
        <Stack component="ul" spacing={0.75} sx={{ pl: 2.5, my: 0 }}>
          <li>Every correct bowl winner earns 1 point.</li>
          <li>An incorrect selection earns 0 points.</li>
          <li>Standings update as game results become final.</li>
        </Stack>
      </RuleSection>

      {tiebreakerRequired ? <RuleSection title="Tiebreaker">
        <Typography>A valid tiebreaker selection is required to complete your pick set.</Typography>
        {tiebreakerName ? <Typography>Predict the combined final score of the {tiebreakerName}.</Typography> : null}
        <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>Exact tiebreaker rules: If players finish with the same number of correct picks, the tiebreaker determines the winner.</Typography>
      </RuleSection> : null}

      <RuleSection title="Prizes & Payouts">
        {payouts ? (
          <Stack spacing={0.75} component="ol" sx={{ p: 0, m: 0, listStyle: "none" }}>
            {payouts.map((tier) => (
              <Box component="li" key={tier.position} sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", gap: 1.5, px: 1.5, py: 1, borderRadius: 2, bgcolor: "rgba(212,175,55,0.08)", minWidth: 0 }}>
                <Typography sx={{ fontWeight: 750 }}>{formatPlace(tier.position)} Place</Typography>
                <Typography sx={{ fontWeight: 850, color: "primary.main", whiteSpace: "nowrap", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                  {formatUsdCents(tier.amountCents)}
                </Typography>
              </Box>
            ))}
          </Stack>
        ) : !loading || summary ? (
          <Typography>Payouts To Be Determined</Typography>
        ) : null}
      </RuleSection>
    </Stack>
  );
};

const RulesPage = () => {
  const { seasonConfig, rawGames } = useScoreboard();
  const { summary, loading } = usePrizeSummary();
  const deadline = formatRulesDeadline(seasonConfig?.picksLockAt, rawGames);
  const tiebreaker = resolvedTiebreakerGame(rawGames, seasonConfig);
  return <RulesContent deadline={deadline} summary={summary} loading={loading}
    tiebreakerRequired={Boolean(seasonConfig?.tieBreakerRequired && tiebreaker)}
    tiebreakerName={tiebreaker?.bowlName} />;
};

export default RulesPage;

import { Box, Typography } from "@mui/material";
import Panel from "../../components/common/Panel.jsx";
import { formatUsdCents } from "../../../shared/prizeRules.mjs";
import { formatPlace } from "../../utils/rulesPresentation.js";

const LeaderboardPayoutSummary = ({ payouts }) => payouts ? (
  <Panel component="section" aria-label="Season payouts">
    <Typography component="h2" variant="h6" sx={{ fontWeight: 800, mb: 1 }}>Season payouts</Typography>
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: 1.5 }}>
      {payouts.map((tier) => (
        <Box key={tier.position}>
          <Typography variant="body2" color="text.secondary">{formatPlace(tier.position)} place</Typography>
          <Typography sx={{ fontWeight: 800 }}>{formatUsdCents(tier.payoutCents)}</Typography>
        </Box>
      ))}
    </Box>
  </Panel>
) : null;

export default LeaderboardPayoutSummary;

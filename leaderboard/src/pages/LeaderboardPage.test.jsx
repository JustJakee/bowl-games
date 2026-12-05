import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import LeaderboardPayoutSummary from "../features/leaderboard/LeaderboardPayoutSummary.jsx";
import { calculatePayouts, parsePayoutTiers } from "../../shared/prizeRules.mjs";

test("leaderboard keeps all four published dollar amounts when the paid pool changes", () => {
  const tiers = parsePayoutTiers(JSON.stringify([
    { position: 1, amountCents: 500 },
    { position: 2, amountCents: 500 },
    { position: 3, amountCents: 0 },
    { position: 4, amountCents: 0 },
  ]));
  const markup = renderToStaticMarkup(<LeaderboardPayoutSummary payouts={calculatePayouts(1500, tiers)} />);
  for (const place of ["1st", "2nd", "3rd", "4th"])
    assert.match(markup, new RegExp(`${place} place`));
  assert.equal((markup.match(/\$5\.00/g) || []).length, 2);
  assert.equal((markup.match(/\$0\.00/g) || []).length, 2);
});

import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { RulesContent } from "./RulesPage.jsx";
import { formatRulesDeadline } from "../utils/rulesPresentation.js";

const payoutSection = (markup) => markup.slice(markup.indexOf("Prizes &amp; Payouts"));

test("Rules page presents the fixed entry fee and effective lock with timezone", () => {
  const deadline = formatRulesDeadline(
    "2026-12-20T12:00:00Z",
    [{ kickoffAt: "2026-12-19T18:00:00Z" }],
  );
  assert.match(deadline, /December 19, 2026/);
  assert.match(deadline, /(?:GMT|[A-Z]{2,5})/);
  const markup = renderToStaticMarkup(<RulesContent deadline={deadline} summary={null} loading={false} />);
  assert.match(markup, /Rules &amp; Prizes/);
  assert.doesNotMatch(markup, /Entry Fee|Picks Lock/);
  assert.match(markup, /Entry is \$5\.00 per player/);
  assert.match(markup, /Every entry counts toward the prize pool, paid or unpaid/);
  assert.match(markup, /Exact tiebreaker rules: If players finish with the same number of correct picks, the tiebreaker determines the winner\./);
  assert.match(markup, /Deadline unavailable|December 19, 2026/);
  assert.equal(formatRulesDeadline(null, []), "Deadline unavailable");
});

test("rules omit the tiebreaker when the matchup is not eligible", () => {
  const markup = renderToStaticMarkup(<RulesContent
    deadline="Deadline unavailable" summary={null} loading={false} tiebreakerRequired={false}
  />);
  assert.doesNotMatch(markup, /tiebreaker/i);
});

test("unconfigured payouts show no awarded zero-dollar amounts", () => {
  const markup = renderToStaticMarkup(<RulesContent
    deadline="Deadline unavailable"
    summary={{ totalEntryCount: 0, confirmedPaidEntryCount: 0, prizePoolCents: 0, payoutConfigJson: null }}
    loading={false}
  />);
  assert.match(payoutSection(markup), /Payouts To Be Determined/);
  assert.doesNotMatch(payoutSection(markup), /\$0\.00|Confirmed paid entries|Current prize pool/);
});

test("an unavailable payout query leaves a quiet to be determined state", () => {
  const markup = renderToStaticMarkup(<RulesContent
    deadline="Deadline unavailable" summary={null} loading={false}
  />);
  assert.match(payoutSection(markup), /Payouts To Be Determined/);
  assert.doesNotMatch(payoutSection(markup), /Retry|Prize information is unavailable right now/);
});

test("Rules payout section contains only four configured dollar amounts", () => {
  const markup = renderToStaticMarkup(<RulesContent
    deadline="December 19, 2026 at 12:00 PM CST"
    summary={{ totalEntryCount: 2, confirmedPaidEntryCount: 1, prizePoolCents: 1000, payoutConfigJson: JSON.stringify([
      { position: 1, amountCents: 500, label: "Champion" },
      { position: 2, amountCents: 500, label: "Runner up" },
      { position: 3, amountCents: 0, label: "" },
      { position: 4, amountCents: 0, label: "" },
    ]) }}
    loading={false}
  />);
  const section = payoutSection(markup);
  for (const place of ["1st", "2nd", "3rd", "4th"])
    assert.match(section, new RegExp(`${place} Place`));
  assert.equal((section.match(/\$5\.00/g) || []).length, 2);
  assert.equal((section.match(/\$0\.00/g) || []).length, 2);
  assert.doesNotMatch(section, /Champion|Runner up|Confirmed paid entries|Current prize pool|\$10\.00|%|paid entry count|Retry/);
});

test("legacy percentages do not imply four configured dollar awards", () => {
  const markup = renderToStaticMarkup(<RulesContent
    deadline="Deadline unavailable"
    summary={{ prizePoolCents: 1000, payoutConfigJson: JSON.stringify([
      { position: 1, percentageBasisPoints: 5000 },
      { position: 2, percentageBasisPoints: 5000 },
    ]) }} loading={false}
  />);
  assert.match(payoutSection(markup), /Payouts To Be Determined/);
  assert.doesNotMatch(payoutSection(markup), /\$0\.00|\$5\.00/);
});

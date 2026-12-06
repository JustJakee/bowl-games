import { displayLeaderboardUsername } from "../features/leaderboard/leaderboardViewModel";
import "../styles/winners-podium.css";

const PLACE_LABELS = {
  1: "1st Place",
  2: "2nd Place",
  3: "3rd Place",
  4: "4th Place",
};

const WinnersPodium = ({ season, winners = [], tiebreakerTotal = null }) => {
  return (
    <section className="winners-podium" aria-label="Season winners podium">
      <div className="winners-podium__header">
        <p className="winners-podium__eyebrow">
          {season?.name || "Previous season"}
        </p>
        <h2 className="winners-podium__title">PREVIOUS SEASON RESULTS</h2>
        <p className="winners-podium__subtitle">
          {winners.length
            ? "CONGRATS TO OUR WINNERS!"
            : "RESULTS WILL APPEAR WHEN AVAILABLE"}
        </p>
        <p className="winners-podium__meta">
          {tiebreakerTotal === null
            ? "Final tiebreaker total unavailable"
            : `Tiebreaker total: ${tiebreakerTotal}`}
        </p>
      </div>

      <div className="winners-podium__grid-card">
        <div className="winners-podium__grid">
          {winners.length === 0 ? (
            <p>Previous season results are not available yet.</p>
          ) : null}
          {winners.map((winner) => (
            <div
              key={winner.place}
              className={`winners-podium__card winners-podium__card--grid place-${winner.place}`}
            >
              <div className="winners-podium__place">
                {PLACE_LABELS[winner.place]}
              </div>
              <div className="winners-podium__name">
                {displayLeaderboardUsername(winner.name)}
              </div>
              <div className="winners-podium__badges">
                <span className="winners-podium__badge">
                  {winner.picks} picks
                </span>
                {winner.tiebreakerMargin !== null ? (
                  <span className="winners-podium__badge winners-podium__badge--margin">
                    Tie Breaker Margin {winner.tiebreakerMargin}
                  </span>
                ) : null}
                {winner.winnings !== undefined ? (
                  <span className="winners-podium__badge winners-podium__badge--cash">
                    {`$${winner.winnings} winnings`}
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default WinnersPodium;

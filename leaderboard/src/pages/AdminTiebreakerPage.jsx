import { useState } from "react";
import { Alert, Button, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { dataClient } from "../auth/amplifyConfig";
import { useScoreboard } from "../context/NCAAFDataContext";
import Panel from "../components/common/Panel";
import { resolvedTiebreakerGame } from "../../shared/gameEligibility.mjs";

function TiebreakerSettings({ season, seasonConfig, games, reload }) {
  const currentId = resolvedTiebreakerGame(games, seasonConfig)?.id || "";
  const [selection, setSelection] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const value = selection ?? currentId;
  const canEdit = season.isActive && season.status === "draft";
  const canSave = typeof dataClient.mutations?.setSeasonTiebreaker === "function";
  const isChanged = value !== currentId || (!value && seasonConfig.tieBreakerRequired === true);
  const scheduled = games.filter((game) => game.status === "scheduled");
  const choices = scheduled.some((game) => game.id === currentId) || !currentId
    ? scheduled
    : [...scheduled, games.find((game) => game.id === currentId)];

  async function save(event) {
    event.preventDefault();
    if (!canEdit || !canSave || saving || !isChanged) return;
    setSaving(true);
    setMessage(null);
    try {
      const result = await dataClient.mutations.setSeasonTiebreaker(
        { seasonId: season.id, gameId: value || null },
        { authMode: "userPool" },
      );
      if (result.errors?.length || result.data !== true)
        throw new Error(result.errors?.[0]?.message || "The update could not be confirmed.");
      await reload();
      setMessage({ severity: "success", text: "Tiebreaker saved." });
    } catch (error) {
      setMessage({ severity: "error", text: error.message || "Unable to save the tiebreaker." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel sx={{ p: 2.5, maxWidth: 600 }}>
      <Stack component="form" spacing={2} onSubmit={save}>
        <Typography variant="h5">Tiebreaker</Typography>
        <Typography color="text.secondary">Players guess the combined final score of this game.</Typography>
        {!canEdit ? <Alert severity="info">Set the season to draft to change the tiebreaker.</Alert> : null}
        {!canSave ? <Alert severity="info">Preview only. Saving will be available after the backend is deployed.</Alert> : null}
        <TextField select fullWidth label="Tiebreaker game" value={value} disabled={!canEdit || saving}
          slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
          onChange={(event) => { setSelection(event.target.value); setMessage(null); }}>
          <MenuItem value="">No tiebreaker</MenuItem>
          {choices.map((game) =>
            <MenuItem key={game.id} value={game.id}>{game.bowlName} ({game.teamAAbbr} vs {game.teamBAbbr})</MenuItem>,
          )}
        </TextField>
        {message ? <Alert severity={message.severity}>{message.text}</Alert> : null}
        <Button type="submit" variant="contained" disabled={!canEdit || !canSave || saving || !isChanged}>
          {saving ? "Saving…" : "Save tiebreaker"}
        </Button>
      </Stack>
    </Panel>
  );
}

export default function AdminTiebreakerPage() {
  const { season, seasonConfig, rawGames, allGames, reload } = useScoreboard();
  if (!season || !seasonConfig) return <Alert severity="info">Season settings are unavailable.</Alert>;
  const eligible = new Set(allGames.map((game) => game.id));
  return <TiebreakerSettings key={season.id} season={season} seasonConfig={seasonConfig}
    games={rawGames.filter((game) => eligible.has(game.id))} reload={reload} />;
}

import { getDefaultLeagueGames, getLeagueGames, saveLeagueGames } from "@/services/league-game.service";
import { ILeagueGameType } from "@/types/league-game.type";
import { TLeague } from "@/types/team.type";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";

interface LeagueFormationEditorProps {
  league: TLeague;
  onSaved: () => void;
  onCancel: () => void;
}

const PARTS: ILeagueGameType["part"][] = [1, 2, 3];

const LeagueFormationEditor = ({ league, onSaved, onCancel }: LeagueFormationEditorProps) => {
  const [games, setGames] = useState<ILeagueGameType[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadFailed(false);

    getLeagueGames({ league })
      .then((loadedGames) => {
        if (active) setGames(loadedGames);
      })
      .catch((error) => {
        console.error("Failed to load league formation", error);
        if (active) setLoadFailed(true);
        toast.error("Could not load this league's formation.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [league, retryKey]);

  const updateGame = (index: number, updates: Partial<ILeagueGameType>) => {
    setGames((previous) =>
      previous.map((game, gameIndex) => (gameIndex === index ? { ...game, ...updates } : game))
    );
  };

  const moveGame = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= games.length) return;

    setGames((previous) => {
      const next = [...previous];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  };

  const save = async () => {
    const normalizedGames = games.map((game) => ({ ...game, match: game.match.trim() }));
    if (normalizedGames.length === 0) {
      toast.error("Add at least one game to the formation.");
      return;
    }

    if (normalizedGames.some((game) => !game.match || !Number.isInteger(game.gamePpl) || game.gamePpl < 1 || game.gamePpl > 20)) {
      toast.error("Every game needs a name and a player count between 1 and 20.");
      return;
    }

    setSaving(true);
    try {
      await saveLeagueGames({ league, games: normalizedGames });
      toast.success("Formation saved on this device.");
      onSaved();
    } catch (error) {
      console.error("Failed to save league formation", error);
      toast.error("Could not save this league's formation.");
    } finally {
      setSaving(false);
    }
  };

  const addGame = () => {
    setGames((previous) => [
      ...previous,
      {
        league,
        part: previous[previous.length - 1]?.part ?? 1,
        match: `Game ${previous.length + 1}`,
        gamePpl: 1,
      },
    ]);
  };

  return (
    <section className="flex flex-col gap-4 rounded border border-slate-700 bg-slate-900/60 p-4">
      <div>
        <h2 className="text-sm font-semibold uppercase text-slate-200">Edit {league === "DARTSLIVE" ? "Dartslive" : "Phoenix Darts"} formation</h2>
        <p className="mt-1 text-xs text-slate-400">
          Set the game order and number of players{league === "DARTSLIVE" ? ", and assign games to parts" : ""}. Changes are saved in this browser.
        </p>
      </div>

      {loading ? (
        <div className="text-sm text-slate-400">Loading games…</div>
      ) : loadFailed ? (
        <div className="flex items-center justify-between gap-3 text-sm text-rose-300">
          <span>Could not load the saved formation.</span>
          <div className="flex gap-2">
            <button type="button" onClick={() => setRetryKey((key) => key + 1)} className="rounded border border-slate-700 px-3 py-2 text-xs text-slate-200">
              Retry
            </button>
            <button type="button" onClick={onCancel} className="rounded border border-slate-700 px-3 py-2 text-xs text-slate-300">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {games.map((game, index) => (
              <div key={index} className="grid grid-cols-12 items-end gap-2 rounded border border-slate-800 p-2">
                <label className={`col-span-12 flex flex-col gap-1 text-xs text-slate-400 ${league === "DARTSLIVE" ? "sm:col-span-5" : "sm:col-span-6"}`}>
                  Game name
                  <input
                    value={game.match}
                    onChange={(event) => updateGame(index, { match: event.target.value })}
                    className="min-w-0 rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-slate-100"
                    maxLength={80}
                  />
                </label>
                <label className="col-span-5 flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
                  Players
                  <input
                    type="number"
                    min={1}
                    max={20}
                    step={1}
                    value={game.gamePpl}
                    onChange={(event) => updateGame(index, { gamePpl: Number(event.target.value) })}
                    className="rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-slate-100"
                  />
                </label>
                {league === "DARTSLIVE" && (
                  <label className="col-span-4 flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
                    Part
                    <select
                      value={game.part}
                      onChange={(event) => updateGame(index, { part: Number(event.target.value) as 1 | 2 | 3 })}
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-slate-100"
                    >
                      {PARTS.map((part) => <option key={part} value={part}>{part}</option>)}
                    </select>
                  </label>
                )}
                <div className={`col-span-3 flex justify-end gap-1 ${league === "DARTSLIVE" ? "sm:col-span-3" : "sm:col-span-4"}`}>
                  <button
                    type="button"
                    aria-label={`Move ${game.match} up`}
                    onClick={() => moveGame(index, -1)}
                    disabled={index === 0}
                    className="rounded border border-slate-700 px-2 py-2 text-xs text-slate-300 disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${game.match} down`}
                    onClick={() => moveGame(index, 1)}
                    disabled={index === games.length - 1}
                    className="rounded border border-slate-700 px-2 py-2 text-xs text-slate-300 disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${game.match}`}
                    onClick={() => setGames((previous) => previous.filter((_, gameIndex) => gameIndex !== index))}
                    className="rounded border border-rose-900 px-2 py-2 text-xs text-rose-300"
                  >
                    Remove
                  </button>
                </div>
                <label className="col-span-6 flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={Boolean(game.femaleOnly)}
                    onChange={(event) => updateGame(index, { femaleOnly: event.target.checked })}
                    className="accent-pink-500"
                  />
                  Female-only game
                </label>
                <label className="col-span-6 flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={Boolean(game.femaleRequired)}
                    onChange={(event) => updateGame(index, { femaleRequired: event.target.checked })}
                    className="accent-pink-500"
                  />
                  Requires at least one female
                </label>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-between gap-2">
            <div className="flex gap-2">
              <button type="button" onClick={addGame} className="rounded border border-slate-700 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800">
                Add game
              </button>
              <button
                type="button"
                onClick={() => setGames(getDefaultLeagueGames(league))}
                className="rounded border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
              >
                Restore defaults
              </button>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={onCancel} className="rounded border border-slate-700 px-3 py-2 text-xs text-slate-300">
                Cancel
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving || loading}
                className="rounded border border-sky-700 bg-sky-950 px-3 py-2 text-xs text-sky-100 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save formation"}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
};

export default LeagueFormationEditor;

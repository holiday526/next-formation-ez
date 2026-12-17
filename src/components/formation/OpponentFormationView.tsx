import { IFormationShareBundle } from "@/services/formation-sharing.service";

interface OpponentFormationViewProps {
  formation: IFormationShareBundle;
}

const OpponentFormationView = ({ formation }: OpponentFormationViewProps) => {
  let lineupOffset = 0;

  return (
    <section className="flex flex-col gap-2 rounded border border-slate-700 bg-slate-900/60 p-3">
      <div>
        <h2 className="font-semibold text-sky-300">Opponent’s formation</h2>
        <p className="text-xs text-slate-400">
          {formation.part ? `Dartslive Part ${formation.part}` : "Phoenix"} · received{" "}
          {new Date(formation.exportedAt).toLocaleString()}
        </p>
      </div>
      {formation.games.map((game, index) => {
        const players = (formation.lineups[0] ?? []).slice(
          lineupOffset,
          lineupOffset + game.gamePpl
        );
        lineupOffset += game.gamePpl;

        return (
          <div
            key={`${game.part}-${game.match}-${index}`}
            className="flex flex-col gap-1 border-t border-slate-700 pt-2"
          >
            <div className="text-xs font-medium text-slate-300">{game.match}</div>
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${game.gamePpl}, minmax(0, 1fr))` }}
            >
              {players.map((member, playerIndex) => (
                <div
                  key={`${member?.name ?? "empty"}-${playerIndex}`}
                  className={`min-w-0 rounded border p-2 text-center text-xs text-white ${
                    member?.gender === "F"
                      ? "border-pink-400 bg-pink-600"
                      : member?.gender === "M"
                        ? "border-blue-400 bg-blue-600"
                        : "border-slate-700 bg-slate-800"
                  }`}
                >
                  {member?.name ?? "Unassigned"}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
};

export default OpponentFormationView;

import { IFormationShareBundle } from "@/services/formation-sharing.service";

interface OpponentFormationViewProps {
  formation: IFormationShareBundle;
}

const OpponentFormationView = ({ formation }: OpponentFormationViewProps) => {
  let lineupOffset = 0;

  return (
    <section className="flex flex-col gap-2 rounded border border-emerald-900 bg-emerald-950/20 p-3">
      <div>
        <h2 className="font-semibold text-emerald-200">Opponent’s formation</h2>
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
            className="flex flex-col gap-1 border-t border-emerald-900/70 pt-2"
          >
            <div className="text-xs font-medium text-slate-300">{game.match}</div>
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${game.gamePpl}, minmax(0, 1fr))` }}
            >
              {players.map((member, playerIndex) => (
                <div
                  key={`${member?.name ?? "empty"}-${playerIndex}`}
                  className="min-w-0 rounded border border-emerald-900 bg-slate-950/70 p-2 text-center text-xs text-emerald-100"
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

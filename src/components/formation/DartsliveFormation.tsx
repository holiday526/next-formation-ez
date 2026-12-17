import { ITeamMember, TLeague } from "@/types/team.type";
import { useEffect, useMemo, useState, memo } from "react";
import { getTeamMembers } from "@/services/team.service";
import TeamMemberAltPill from "@/components/pill/TeamMemberAltPill";
import { getLeagueGames } from "@/services/league-game.service";
import { ILeagueGameType } from "@/types/league-game.type";
import { toast } from "react-toastify";
import { IFormationShareBundle } from "@/services/formation-sharing.service";

interface DartsliveFormationProps {
  refreshKey?: number;
  league: TLeague;
  onLineupsChange?: (lineups: (ITeamMember | null)[][]) => void;
  opponentFormation?: IFormationShareBundle | null;
  onActivePartChange?: (part: 1 | 2 | 3) => void;
  activePart?: 1 | 2 | 3;
  teamName?: string;
}

const FORMATIONS = {
  1: [[1, 2], [3, 4], [5, 6]],
  2: [[1], [2, 3], [4, 5, 6]],
  3: [[1], [2], [3, 4, 5, 6]],
} as const;

type FormationKey = keyof typeof FORMATIONS;
type FormationRow = {
  rowIndexes: number[];
  gameName: string;
  gameIndex: number;
  femaleOnly: boolean;
  femaleRequired: boolean;
};

const DEFAULT_BOX_COUNT = Math.max(...Object.values(FORMATIONS).flat(2));

const DRAG_MEMBER_TYPE = "application/x-team-member";
const DRAG_BOX_INDEX_TYPE = "application/x-box-index";

const DartsliveFormation = ({
  refreshKey,
  league,
  onLineupsChange,
  opponentFormation,
  onActivePartChange,
  activePart,
  teamName = "Darts Team",
}: DartsliveFormationProps) => {
  const [members, setMembers] = useState<ITeamMember[]>([]);
  const [leagueGames, setLeagueGames] = useState<ILeagueGameType[]>([]);
  const [activeFormation, setActiveFormation] = useState<FormationKey>(1);

  const [boxNamesByFormation, setBoxNamesByFormation] = useState<Record<FormationKey, (ITeamMember | null)[]>>({
    1: Array(DEFAULT_BOX_COUNT).fill(null),
    2: Array(DEFAULT_BOX_COUNT).fill(null),
    3: Array(DEFAULT_BOX_COUNT).fill(null),
  });

  const boxNames = boxNamesByFormation[activeFormation];

  useEffect(() => {
    onLineupsChange?.([
      boxNamesByFormation[1],
      boxNamesByFormation[2],
      boxNamesByFormation[3],
    ]);
  }, [boxNamesByFormation, onLineupsChange]);

  useEffect(() => {
    onActivePartChange?.(activeFormation);
  }, [activeFormation, onActivePartChange]);

  useEffect(() => {
    if (activePart) setActiveFormation(activePart);
  }, [activePart]);

  useEffect(() => {
    let active = true;

    (async () => {
      const fetchedMembers = await getTeamMembers({ league });
      if (active) setMembers(fetchedMembers);
    })();

    return () => {
      active = false;
    };
  }, [league, refreshKey]);

  useEffect(() => {
    let active = true;

    (async () => {
      const games = await getLeagueGames({ league });
      if (active) setLeagueGames(games);
    })().catch((error) => {
      console.error("Failed to load league games", error);
    });

    return () => {
      active = false;
    };
  }, [league]);

  const availableMembers = useMemo(() => {
    const assignedNames = new Set(
      boxNames.filter((member): member is ITeamMember => Boolean(member)).map((member) => member.name)
    );
    return members.filter((member) => !assignedNames.has(member.name));
  }, [members, boxNames]);

  const rows = useMemo<FormationRow[]>(() => {
    const partGames = leagueGames.filter((game) => Number(game.part) === activeFormation);

    if (partGames.length === 0) {
      if (leagueGames.length > 0) return [];
      return FORMATIONS[activeFormation].map((row, index) => ({
        rowIndexes: row.map((n) => n - 1),
        gameName: `Game ${index + 1}`,
        gameIndex: index,
        femaleOnly: false,
        femaleRequired: false,
      }));
    }

    let nextSlot = 1;
    const dynamicRows = partGames
      .map((game, gameIndex) => {
        const count = Math.max(1, game.gamePpl);
        const row = Array.from({ length: count }, (_, index) => nextSlot + index)
          .map((slot) => slot - 1);

        nextSlot += count;
        return {
          rowIndexes: row,
          gameName: game.match,
          gameIndex: gameIndex,
          femaleOnly: Boolean(game.femaleOnly),
          femaleRequired: Boolean(game.femaleRequired),
        };
      })
      .filter((row) => row.rowIndexes.length > 0);

    return dynamicRows.length > 0
      ? dynamicRows
      : FORMATIONS[activeFormation].map((row, index) => ({
          rowIndexes: row.map((n) => n - 1),
          gameName: `Game ${index + 1}`,
          gameIndex: index,
          femaleOnly: false,
          femaleRequired: false,
        }));
  }, [activeFormation, leagueGames]);

  const requiredBoxCount = rows.reduce((total, row) => total + row.rowIndexes.length, 0);

  useEffect(() => {
    setBoxNamesByFormation((previous) => {
      const current = previous[activeFormation];
      if (current.length === requiredBoxCount) return previous;
      return {
        ...previous,
        [activeFormation]: Array.from({ length: requiredBoxCount }, (_, index) => current[index] ?? null),
      };
    });
  }, [activeFormation, requiredBoxCount]);

  const getRestrictionMessages = (nextBoxes: (ITeamMember | null)[]) => {
    const messages: string[] = [];

    rows.forEach((row) => {
      const participants = row.rowIndexes
        .map((rowIndex) => nextBoxes[rowIndex])
        .filter((member): member is ITeamMember => Boolean(member));
      const hasFemaleMember = participants.some((member) => member.gender === "F");

      if (row.femaleOnly && participants.some((member) => member.gender !== "F")) {
        messages.push(`${row.gameName} is a female-only game.`);
      }

      if (row.femaleRequired && participants.length === row.rowIndexes.length && !hasFemaleMember) {
        messages.push(`${row.gameName} requires at least one female player.`);
      }
    });

    return messages;
  };

  const setActiveBoxes = (updater: (prev: (ITeamMember | null)[]) => (ITeamMember | null)[]) => {
    setBoxNamesByFormation((prev) => ({
      ...prev,
      [activeFormation]: updater(prev[activeFormation]),
    }));
  };

  const onDragStartMember = (e: React.DragEvent<HTMLDivElement>, member: ITeamMember) => {
    e.dataTransfer.setData(DRAG_MEMBER_TYPE, JSON.stringify(member));
    e.dataTransfer.effectAllowed = "move";
  };

  const onDragStartBox = (e: React.DragEvent<HTMLDivElement>, fromIndex: number) => {
    if (!boxNames[fromIndex]) return;
    e.dataTransfer.setData(DRAG_BOX_INDEX_TYPE, String(fromIndex));
    e.dataTransfer.effectAllowed = "move";
  };

  const onDragOverBox = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const onDropToBox = (e: React.DragEvent<HTMLDivElement>, boxIndex: number) => {
    e.preventDefault();

    const fromIndexRaw = e.dataTransfer.getData(DRAG_BOX_INDEX_TYPE);
    if (fromIndexRaw !== "") {
      const fromIndex = Number(fromIndexRaw);
      if (!Number.isNaN(fromIndex) && fromIndex !== boxIndex) {
        const next = [...boxNames];
        const temp = next[boxIndex];
        next[boxIndex] = next[fromIndex];
        next[fromIndex] = temp;

        const restrictionMessages = getRestrictionMessages(next);
        if (restrictionMessages.length > 0) {
          restrictionMessages.forEach((message) => toast.error(message));
          return;
        }

        setActiveBoxes(() => next);
      }
      return;
    }

    const raw = e.dataTransfer.getData(DRAG_MEMBER_TYPE);
    if (!raw) return;

    try {
      const member = JSON.parse(raw) as ITeamMember;
      const next = [...boxNames];
      next[boxIndex] = member;

      const restrictionMessages = getRestrictionMessages(next);
      if (restrictionMessages.length > 0) {
        restrictionMessages.forEach((message) => toast.error(message));
        return;
      }

      setActiveBoxes(() => next);
    } catch {
      // ignore malformed payload
    }
  };

  const onDoubleClickBox = (boxIndex: number) => {
    if (!boxNames[boxIndex]) return;

    setActiveBoxes((prev) => {
      const next = [...prev];
      next[boxIndex] = null;
      return next;
    });
  };

  const getGenderBgClass = (gender: "M" | "F" | null) => {
    if (!gender) return "bg-slate-900/40 text-slate-500";
    if (gender === "M") return "bg-blue-600 text-white";
    if (gender === "F") return "bg-pink-600 text-white";
    return "bg-slate-700 text-white";
  };

  const opponentLineup =
    opponentFormation?.league === "DARTSLIVE" &&
    opponentFormation.part === activeFormation
      ? opponentFormation.lineups[0] ?? []
      : null;
  const opponentTeamName = opponentFormation?.teamName ?? "Darts Team";
  let opponentOffset = 0;

  return (
    <div id="dartslive-formation" className="flex flex-col gap-y-3">
      <div className="text-slate-300 uppercase">Members</div>
      <div className="flex flex-wrap gap-2">
        {availableMembers.map((member, idx) => (
          <div
            key={`${member.league}-${member.name}-${member.gender}-${idx}`}
            draggable
            onDragStart={(e) => onDragStartMember(e, member)}
            className="cursor-grab active:cursor-grabbing"
          >
            <TeamMemberAltPill member={member} />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-slate-300 uppercase">Part</span>
          {([1, 2, 3] as FormationKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveFormation(key)}
              className={`rounded border px-2 py-1 text-xs ${activeFormation === key
                  ? "border-slate-300 text-white"
                  : "border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}
            >
              {key}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            setBoxNamesByFormation((prev) => ({
              ...prev,
              [activeFormation]: Array(requiredBoxCount).fill(null),
            }))
          }
          className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
        >
          Clear
        </button>
      </div>

      {opponentLineup ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 flex flex-col gap-2">
            <div className="max-w-full break-words text-[10px] font-semibold text-slate-300">{teamName}</div>
            {rows.map(({ rowIndexes, gameName }, rowIdx) => (
              <div key={`user-${activeFormation}-${rowIdx}`} className="flex flex-col gap-1">
                <div className="text-xs text-slate-400">{gameName}</div>
                <div className="flex flex-col gap-1">
                  {rowIndexes.map((boxIndex) => (
                    <div
                      key={boxIndex}
                      draggable={Boolean(boxNames[boxIndex])}
                      onDragStart={(e) => onDragStartBox(e, boxIndex)}
                      onDragOver={onDragOverBox}
                      onDrop={(e) => onDropToBox(e, boxIndex)}
                      onDoubleClick={() => onDoubleClickBox(boxIndex)}
                      className={`min-w-0 rounded border border-slate-700 p-2 text-center text-xs transition-colors ${getGenderBgClass(boxNames[boxIndex]?.gender ?? null)
                        } ${boxNames[boxIndex] ? "cursor-move" : ""} select-none`}
                    >
                      {boxNames[boxIndex]?.name ?? "—"}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="min-w-0 flex flex-col gap-2">
            <div className="max-w-full break-words text-[10px] font-semibold text-sky-300">
              {opponentTeamName}
            </div>
            {rows.map(({ rowIndexes, gameName }, rowIdx) => {
              const opponentPlayers = opponentLineup.slice(opponentOffset, opponentOffset + rowIndexes.length);
              opponentOffset += rowIndexes.length;
              return (
                <div key={`opponent-${activeFormation}-${rowIdx}`} className="flex flex-col gap-1">
                  <div className="text-xs text-slate-400">{gameName}</div>
                  <div className="flex flex-col gap-1">
                    {opponentPlayers.map((member, opponentIndex) => (
                      <div
                        key={`${member?.name ?? "opponent-empty"}-${opponentIndex}`}
                        className={`min-w-0 rounded border p-2 text-center text-xs text-white ${
                          member?.gender === "F"
                            ? "border-pink-400 bg-pink-600"
                            : member?.gender === "M"
                              ? "border-blue-400 bg-blue-600"
                              : "border-slate-700 bg-slate-800"
                        }`}
                      >
                        {member?.name ?? "—"}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        rows.map(({ rowIndexes, gameName }, rowIdx) => (
          <div key={`${activeFormation}-${rowIdx}`} className="flex flex-col gap-2">
            <div className="text-xs text-slate-400">{gameName}</div>
            <div
              className="grid gap-2"
              style={{ gridTemplateColumns: `repeat(${rowIndexes.length}, minmax(0, 1fr))` }}
            >
              {rowIndexes.map((boxIndex) => (
                <div
                  key={boxIndex}
                  draggable={Boolean(boxNames[boxIndex])}
                  onDragStart={(e) => onDragStartBox(e, boxIndex)}
                  onDragOver={onDragOverBox}
                  onDrop={(e) => onDropToBox(e, boxIndex)}
                  onDoubleClick={() => onDoubleClickBox(boxIndex)}
                  className={`rounded border border-slate-700 p-3 min-h-12 transition-colors ${getGenderBgClass(boxNames[boxIndex]?.gender ?? null)
                    } ${boxNames[boxIndex] ? "cursor-move" : ""} select-none`}
                >
                  {boxNames[boxIndex]?.name ?? "NULL"}
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default memo(DartsliveFormation);
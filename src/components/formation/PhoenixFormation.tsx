import TeamMemberAltPill from "@/components/pill/TeamMemberAltPill";
import { getLeagueGames } from "@/services/league-game.service";
import { getTeamMembers } from "@/services/team.service";
import { ILeagueGameType } from "@/types/league-game.type";
import { ITeamMember, TLeague } from "@/types/team.type";
import { faCopy, faDice } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useMemo, useState, memo } from "react";
import { toast } from "react-toastify";
import { IFormationShareBundle } from "@/services/formation-sharing.service";

interface PhoenixFormationProps {
  refreshKey?: number;
  league: TLeague;
  onLineupsChange?: (lineups: (ITeamMember | null)[][]) => void;
  opponentFormation?: IFormationShareBundle | null;
  teamName?: string;
}

type FormationRow = {
  rowIndexes: number[];
  gameName: string;
  femaleOnly: boolean;
  femaleRequired: boolean;
};

const DRAG_MEMBER_TYPE = "application/x-team-member";
const DRAG_BOX_INDEX_TYPE = "application/x-box-index";

const isSameMember = (left: ITeamMember | null, right: ITeamMember | null) => {
  if (!left || !right) return false;
  return left.league === right.league && left.name === right.name && left.gender === right.gender;
};

const getMemberKey = (member: ITeamMember) => `${member.league}|${member.name}|${member.gender}`;

const PhoenixFormation = ({
  refreshKey,
  league,
  onLineupsChange,
  opponentFormation,
  teamName = "Darts Team",
}: PhoenixFormationProps) => {
  const [members, setMembers] = useState<ITeamMember[]>([]);
  const [leagueGames, setLeagueGames] = useState<ILeagueGameType[]>([]);
  const [boxNames, setBoxNames] = useState<(ITeamMember | null)[]>([]);

  useEffect(() => {
    onLineupsChange?.([boxNames]);
  }, [boxNames, onLineupsChange]);

  useEffect(() => {
    let active = true;

    (async () => {
      const fetchedMembers = await getTeamMembers({ league });
      if (active) setMembers(fetchedMembers);
    })().catch((error) => {
      console.error("Failed to load team members", error);
    });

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

  const rows = useMemo<FormationRow[]>(() => {
    let nextSlot = 1;

    return leagueGames
      .map((game) => {
        const count = Math.max(1, game.gamePpl);
        const row = Array.from({ length: count }, (_, index) => nextSlot + index).map((slot) => slot - 1);

        nextSlot += count;
        return {
          rowIndexes: row,
          gameName: game.match,
          femaleOnly: Boolean(game.femaleOnly),
          femaleRequired: Boolean(game.femaleRequired),
        };
      })
      .filter((row) => row.rowIndexes.length > 0);
  }, [leagueGames]);

  const boxCount = useMemo(
    () => rows.reduce((total, row) => total + row.rowIndexes.length, 0),
    [rows]
  );

  useEffect(() => {
    setBoxNames((prev) => {
      if (prev.length === boxCount) return prev;
      return Array.from({ length: boxCount }, (_, index) => prev[index] ?? null);
    });
  }, [boxCount]);

  const getRowIndexesForBox = (boxIndex: number) => rows.find((row) => row.rowIndexes.includes(boxIndex))?.rowIndexes ?? [];

  const hasDuplicateMemberInGame = ({
    member,
    targetBoxIndex,
    excludedBoxIndexes = [],
    nextBoxes,
  }: {
    member: ITeamMember;
    targetBoxIndex: number;
    excludedBoxIndexes?: number[];
    nextBoxes: (ITeamMember | null)[];
  }) => {
    const rowIndexes = getRowIndexesForBox(targetBoxIndex);

    return rowIndexes.some((rowIndex) => {
      if (excludedBoxIndexes.includes(rowIndex)) return false;
      return isSameMember(nextBoxes[rowIndex], member);
    });
  };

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
        messages.push(`${row.gameName} requires at least one female member.`);
      }
    });

    const game3 = rows[2];
    const game4 = rows[3];
    if (game3 && game4) {
      const game3Members = game3.rowIndexes
        .map((rowIndex) => nextBoxes[rowIndex])
        .filter((member): member is ITeamMember => Boolean(member));
      const game4Members = game4.rowIndexes
        .map((rowIndex) => nextBoxes[rowIndex])
        .filter((member): member is ITeamMember => Boolean(member));

      const game3Set = new Set(game3Members.map(getMemberKey));
      const overlapNames = Array.from(
        new Set(game4Members.filter((member) => game3Set.has(getMemberKey(member))).map((member) => member.name))
      );

      if (overlapNames.length > 0) {
        messages.push(`Game 3 and Game 4 cannot share players: ${overlapNames.join(", ")}.`);
      }
    }

    const lateGameMemberMap = new Map<string, { name: string; games: number[] }>();

    rows.slice(4, 9).forEach((row, offset) => {
      const gameNumber = 5 + offset;

      row.rowIndexes.forEach((rowIndex) => {
        const member = nextBoxes[rowIndex];
        if (!member) return;

        const memberKey = getMemberKey(member);
        const existing = lateGameMemberMap.get(memberKey);

        if (!existing) {
          lateGameMemberMap.set(memberKey, { name: member.name, games: [gameNumber] });
          return;
        }

        if (!existing.games.includes(gameNumber)) {
          existing.games.push(gameNumber);
        }
      });
    });

    const duplicatedLateGameMembers = Array.from(lateGameMemberMap.values()).filter((entry) => entry.games.length > 1);

    if (duplicatedLateGameMembers.length > 0) {
      const details = duplicatedLateGameMembers
        .map((entry) => `${entry.name} (Games ${entry.games.sort((a, b) => a - b).join("/")})`)
        .join(", ");
      messages.push(`For Games 5-9, each player can only participate in one game: ${details}.`);
    }

    return messages;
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
        const sourceMember = next[fromIndex];
        const targetMember = next[boxIndex];

        if (!sourceMember) return;

        if (
          hasDuplicateMemberInGame({
            member: sourceMember,
            targetBoxIndex: boxIndex,
            excludedBoxIndexes: [fromIndex, boxIndex],
            nextBoxes: next,
          })
        ) {
          return;
        }

        if (!next[boxIndex]) {
          next[boxIndex] = sourceMember;
          next[fromIndex] = null;
        } else {
          if (
            targetMember &&
            hasDuplicateMemberInGame({
              member: targetMember,
              targetBoxIndex: fromIndex,
              excludedBoxIndexes: [fromIndex, boxIndex],
              nextBoxes: next,
            })
          ) {
            return;
          }

          const temp = next[boxIndex];
          next[boxIndex] = next[fromIndex];
          next[fromIndex] = temp;
        }

        const restrictionMessages = getRestrictionMessages(next);
        if (restrictionMessages.length > 0) {
          restrictionMessages.forEach((msg) => toast.error(msg));
          return;
        }

        setBoxNames(next);
      }
      return;
    }

    const raw = e.dataTransfer.getData(DRAG_MEMBER_TYPE);
    if (!raw) return;

    try {
      const member = JSON.parse(raw) as ITeamMember;

      if (
        hasDuplicateMemberInGame({
          member,
          targetBoxIndex: boxIndex,
          excludedBoxIndexes: [boxIndex],
          nextBoxes: boxNames,
        })
      ) {
        return;
      }

      const next = [...boxNames];
      next[boxIndex] = member;

      const restrictionMessages = getRestrictionMessages(next);
      if (restrictionMessages.length > 0) {
        restrictionMessages.forEach((msg) => toast.error(msg));
        return;
      }

      setBoxNames(next);
    } catch {
      // ignore malformed payload
    }
  };

  const onAutoFill = () => {
    if (members.length === 0 || rows.length === 0) return;

    const shuffle = <T extends unknown>(arr: T[]): T[] => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };

    const next: (ITeamMember | null)[] = Array(boxCount).fill(null);

    // Track how many games each member has been assigned to
    const memberGameCount = new Map<string, number>();
    members.forEach((m) => memberGameCount.set(getMemberKey(m), 0));

    const game3MemberKeys: Set<string> = new Set();
    const lateGameUsedKeys: Set<string> = new Set();

    rows.forEach((row, gameIndex) => {
      const slotsNeeded = row.rowIndexes.length;
      const isFemaleRequired = row.femaleRequired || row.femaleOnly;
      const isGame4 = gameIndex === 3;
      const isLateGame = gameIndex >= 4 && gameIndex <= 8;

      // Filter available members based on restrictions
      const availableMembers = members.filter((member) => {
        if (isGame4 && game3MemberKeys.has(getMemberKey(member))) return false;
        if (isLateGame && lateGameUsedKeys.has(getMemberKey(member))) return false;
        if (row.femaleOnly && member.gender !== "F") return false;
        return true;
      });

      // Sort by game count (ascending) for load balancing, then shuffle within same count
      const sortedByGameCount = availableMembers.sort((a, b) => {
        const countA = memberGameCount.get(getMemberKey(a)) || 0;
        const countB = memberGameCount.get(getMemberKey(b)) || 0;
        if (countA !== countB) return countA - countB;
        return Math.random() - 0.5;
      });

      const assigned: ITeamMember[] = [];
      const usedInThisGame: Set<string> = new Set();

      // First priority: ensure female requirement if needed
      if (isFemaleRequired) {
        const female = sortedByGameCount.find((m) => m.gender === "F" && !usedInThisGame.has(getMemberKey(m)));
        if (female) {
          assigned.push(female);
          usedInThisGame.add(getMemberKey(female));
        }
      }

      // Fill remaining slots with members having lowest game counts
      for (const member of sortedByGameCount) {
        if (assigned.length >= slotsNeeded) break;
        if (usedInThisGame.has(getMemberKey(member))) continue;
        assigned.push(member);
        usedInThisGame.add(getMemberKey(member));
      }

      // Update game count for assigned members
      assigned.forEach((m) => {
        memberGameCount.set(getMemberKey(m), (memberGameCount.get(getMemberKey(m)) || 0) + 1);
      });

      // Shuffle the assigned members before placing into slots
      const shuffledAssigned = shuffle(assigned);

      row.rowIndexes.forEach((boxIndex, slotIdx) => {
        next[boxIndex] = shuffledAssigned[slotIdx] ?? null;
      });

      if (gameIndex === 2) {
        assigned.forEach((m) => game3MemberKeys.add(getMemberKey(m)));
      }

      if (isLateGame) {
        assigned.forEach((m) => lateGameUsedKeys.add(getMemberKey(m)));
      }
    });

    setBoxNames(next);
  };

  const onCopyFormation = () => {
    const lines = rows.map((row, rowIdx) => {
      const players = row.rowIndexes
        .map((boxIndex) => boxNames[boxIndex]?.name ?? null)
        .filter((name): name is string => name !== null);
      const playersText = players.length > 0 ? players.join(", ") : "(empty)";
      return `${rowIdx + 1}. ${row.gameName}: ${playersText}`;
    });

    navigator.clipboard.writeText(lines.join("\n"));
    toast.success("Formation copied to clipboard!");
  };

  const onDoubleClickBox = (boxIndex: number) => {
    if (!boxNames[boxIndex]) return;

    setBoxNames((prev) => {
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

  const memberGameStats = useMemo(() => {
    const stats = new Map<string, { member: ITeamMember; gameCount: number; games: number[] }>();

    members.forEach((member) => {
      stats.set(getMemberKey(member), { member, gameCount: 0, games: [] });
    });

    // Track each box index to its game index
    boxNames.forEach((member, boxIndex) => {
      if (!member) return;

      const stat = stats.get(getMemberKey(member));
      if (stat) {
        stat.gameCount += 1;

        // Find which game/row this box index belongs to
        const gameIndex = rows.findIndex((row) => row.rowIndexes.includes(boxIndex));
        if (gameIndex >= 0 && !stat.games.includes(gameIndex + 1)) {
          stat.games.push(gameIndex + 1);
        }
      }
    });

    return Array.from(stats.values()).sort((a, b) => {
      if (a.gameCount !== b.gameCount) return b.gameCount - a.gameCount;
      return a.member.name.localeCompare(b.member.name);
    });
  }, [boxNames, members, rows]);

  const opponentLineup =
    opponentFormation?.league === "PHOENIX"
      ? opponentFormation.lineups[0] ?? []
      : null;
  const opponentTeamName = opponentFormation?.teamName ?? "Darts Team";
  let opponentOffset = 0;

  return (
    <div id="phoenix-formation" className="flex flex-col gap-y-0.5">
      <div className="text-slate-300 uppercase">Members</div>
      <div className="flex flex-wrap gap-2">
        {members.map((member, idx) => (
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

      <div className="flex items-center justify-end gap-x-1">
        <button
          type="button"
          onClick={onCopyFormation}
          className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 mr-2"
          >
            <FontAwesomeIcon icon={faCopy} className="" />
        </button>
        <button
          type="button"
          onClick={onAutoFill}
          className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
        >
          9 Gen
        </button>
        <button
          type="button"
          onClick={() => setBoxNames(Array(boxCount).fill(null))}
          className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
        >
          Clear
        </button>
      </div>

      {opponentLineup ? (
        <div className="grid grid-cols-2 gap-2 mt-2">
          <div className="min-w-0 flex flex-col gap-2">
            <div className="max-w-full break-words text-[10px] font-semibold text-slate-300">{teamName}</div>
            {rows.map(({ rowIndexes, gameName }, rowIdx) => (
              <div key={`user-${league}-${rowIdx}`} className="flex flex-col gap-1">
                <div className="text-[10px] text-slate-400">{gameName}</div>
                <div className="flex flex-col gap-1">
                  {rowIndexes.map((boxIndex) => (
                    <div
                      key={boxIndex}
                      draggable={Boolean(boxNames[boxIndex])}
                      onDragStart={(e) => onDragStartBox(e, boxIndex)}
                      onDragOver={onDragOverBox}
                      onDrop={(e) => onDropToBox(e, boxIndex)}
                      onDoubleClick={() => onDoubleClickBox(boxIndex)}
                      className={`min-w-0 rounded border border-slate-700 p-2 text-center text-xs transition-colors ${getGenderBgClass(
                        boxNames[boxIndex]?.gender ?? null
                      )} ${boxNames[boxIndex] ? "cursor-move" : ""} select-none`}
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
                <div key={`opponent-${league}-${rowIdx}`} className="flex flex-col gap-1">
                  <div className="text-[10px] text-slate-400">{gameName}</div>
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
          <div key={`${league}-${rowIdx}`} className="flex flex-col gap-1">
            <div className="flex items-center">
              <div className="text-[8px] text-slate-400 w-16">{gameName}</div>
              <div
                className="grid gap-1 w-full"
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
                    className={`rounded border border-slate-700 p-1 text-xs transition-colors ${getGenderBgClass(
                      boxNames[boxIndex]?.gender ?? null
                    )} ${boxNames[boxIndex] ? "cursor-move" : ""} select-none`}
                  >
                    {boxNames[boxIndex]?.name ?? "NULL"}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))
      )}

      <div className="flex flex-col gap-2 mt-4">
        <div className="text-slate-300 uppercase text-sm font-semibold">Game Count Summary</div>
        <div className="flex flex-col">
          {memberGameStats.map((stat) => (
            <div
              key={getMemberKey(stat.member)}
              className={`px-2 py-1 text-xs font-medium transition-colors flex`}
            >
              <div className="min-w-24">{stat.member.name}</div>
              <div className="opacity-90">
                {stat.gameCount} game{stat.gameCount !== 1 ? "s" : ""} {stat.games.length > 0 && `(Game${stat.games.length > 1 ? "s" : ""} ${stat.games.join(", ")})`}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default memo(PhoenixFormation);
import { ITeamMember, TLeague } from "@/types/team.type";
import { useEffect, useMemo, useState } from "react";
import { getTeamMembers } from "@/services/team.service";
import TeamMemberAltPill from "@/components/pill/TeamMemberAltPill";

interface DartsliveFormationProps {
  refreshKey?: number;
  league: TLeague;
}

const FORMATIONS = {
  A: [[1, 2], [3, 4], [5, 6]],
  B: [[1], [2, 3], [4, 5, 6]],
  C: [[1], [2], [3, 4, 5, 6]],
} as const;

type FormationKey = keyof typeof FORMATIONS;

const BOX_COUNT = Math.max(...Object.values(FORMATIONS).flat(2));

const DRAG_MEMBER_TYPE = "application/x-team-member";
const DRAG_BOX_INDEX_TYPE = "application/x-box-index";

const DartsliveFormation = ({ refreshKey, league }: DartsliveFormationProps) => {
  const [members, setMembers] = useState<ITeamMember[]>([]);
  const [activeFormation, setActiveFormation] = useState<FormationKey>("A");

  const [boxNamesByFormation, setBoxNamesByFormation] = useState<Record<FormationKey, (ITeamMember | null)[]>>({
    A: Array(BOX_COUNT).fill(null),
    B: Array(BOX_COUNT).fill(null),
    C: Array(BOX_COUNT).fill(null),
  });

  const boxNames = boxNamesByFormation[activeFormation];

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

  const availableMembers = useMemo(() => {
    const assignedNames = new Set(
      boxNames.filter((member): member is ITeamMember => Boolean(member)).map((member) => member.name)
    );
    return members.filter((member) => !assignedNames.has(member.name));
  }, [members, boxNames]);

  const rows = useMemo(
    () => FORMATIONS[activeFormation].map((row) => row.map((n) => n - 1)),
    [activeFormation]
  );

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
        setActiveBoxes((prev) => {
          const next = [...prev];
          const temp = next[boxIndex];
          next[boxIndex] = next[fromIndex];
          next[fromIndex] = temp;
          return next;
        });
      }
      return;
    }

    const raw = e.dataTransfer.getData(DRAG_MEMBER_TYPE);
    if (!raw) return;

    try {
      const member = JSON.parse(raw) as ITeamMember;
      setActiveBoxes((prev) => {
        const next = [...prev];
        next[boxIndex] = member;
        return next;
      });
    } catch {
      // ignore malformed payload
    }
  };

  const getGenderBgClass = (gender: "M" | "F" | null) => {
    if (!gender) return "bg-slate-900/40 text-slate-500";
    if (gender === "M") return "bg-blue-600 text-white";
    if (gender === "F") return "bg-pink-600 text-white";
    return "bg-slate-700 text-white";
  };

  return (
    <div className="flex flex-col gap-y-3">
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
          {(["A", "B", "C"] as FormationKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveFormation(key)}
              className={`rounded border px-2 py-1 text-xs ${
                activeFormation === key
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
              [activeFormation]: Array(BOX_COUNT).fill(null),
            }))
          }
          className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
        >
          Clear
        </button>
      </div>

      {rows.map((rowIndexes, rowIdx) => (
        <div
          key={rowIdx}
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
              className={`rounded border border-slate-700 p-3 min-h-12 transition-colors ${
                getGenderBgClass(boxNames[boxIndex]?.gender ?? null)
              } ${boxNames[boxIndex] ? "cursor-move" : ""}`}
            >
              {boxNames[boxIndex]?.name ?? "NULL"}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};

export default DartsliveFormation;
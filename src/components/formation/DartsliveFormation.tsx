import { ITeamMember, TLeague } from "@/types/team.type";
import { useEffect, useMemo, useState } from "react";
import { getTeamMembers } from "@/services/team.service";
import TeamMemberAltPill from "@/components/pill/TeamMemberAltPill";

interface DartsliveFormationProps {
  refreshKey?: number;
  league: TLeague;
}

const BOX_COUNT = 6;
const DRAG_MEMBER_TYPE = "application/x-team-member";
const DRAG_BOX_INDEX_TYPE = "application/x-box-index";

const DartsliveFormation = ({ refreshKey, league }: DartsliveFormationProps) => {
  const [members, setMembers] = useState<ITeamMember[]>([]);
  const [boxNames, setBoxNames] = useState<(ITeamMember | null)[]>(Array(BOX_COUNT).fill(null));

  useEffect(() => {
    let active = true;

    (async () => {
      const fetchedMembers = await getTeamMembers({ league });
      if (active) {
        setMembers(fetchedMembers);
      }
    })();

    return () => {
      active = false;
    };
  }, [league, refreshKey]);

  const availableMembers = useMemo(() => {
    const assignedNames = new Set(boxNames.filter((member): member is ITeamMember => Boolean(member)).map((member) => member.name));
    return members.filter((member) => !assignedNames.has(member.name));
  }, [members, boxNames]);

  const rows = useMemo(() => {
    return [
      [0, 1],
      [2, 3],
      [4, 5],
    ];
  }, []);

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

    // 1) Swap when dragging from another box
    const fromIndexRaw = e.dataTransfer.getData(DRAG_BOX_INDEX_TYPE);
    if (fromIndexRaw !== "") {
      const fromIndex = Number(fromIndexRaw);
      if (!Number.isNaN(fromIndex) && fromIndex !== boxIndex) {
        setBoxNames((prev) => {
          const next = [...prev];
          const temp = next[boxIndex];
          next[boxIndex] = next[fromIndex];
          next[fromIndex] = temp;
          return next;
        });
      }
      return;
    }

    // 2) Normal member -> box drop (replace)
    const raw = e.dataTransfer.getData(DRAG_MEMBER_TYPE);
    if (!raw) return;

    try {
      const member = JSON.parse(raw) as ITeamMember;
      setBoxNames((prev) => {
        const next = [...prev];
        next[boxIndex] = member;
        return next;
      });
    } catch {
      // ignore malformed payload
    }
  };

  const getGenderBgClass = (gender: 'M' | 'F' | null) => {
    if (!gender) return "bg-slate-900/40 text-slate-500"; // dim when empty

    if (gender === "M") return "bg-blue-600 text-white";
    if (gender === "F") return "bg-pink-600 text-white";

    return "bg-slate-700 text-white"; // fallback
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
        <div className="text-slate-300 uppercase">Part 1</div>
        <button
          type="button"
          onClick={() => setBoxNames(Array(BOX_COUNT).fill(null))}
          className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
        >
          Clear
        </button>
      </div>

      {rows.map(([leftIndex, rightIndex], row) => (
        <div key={row} className="grid grid-cols-2 gap-2">
          <div
            draggable={Boolean(boxNames[leftIndex])}
            onDragStart={(e) => onDragStartBox(e, leftIndex)}
            onDragOver={onDragOverBox}
            onDrop={(e) => onDropToBox(e, leftIndex)}
            className={`rounded border border-slate-700 p-3 min-h-12 transition-colors ${getGenderBgClass(boxNames[leftIndex]?.gender ?? null)} ${boxNames[leftIndex] ? "cursor-move" : ""}`}
          >
            {boxNames[leftIndex]?.name ?? `${leftIndex + 1} box`}
          </div>

          <div
            draggable={Boolean(boxNames[rightIndex])}
            onDragStart={(e) => onDragStartBox(e, rightIndex)}
            onDragOver={onDragOverBox}
            onDrop={(e) => onDropToBox(e, rightIndex)}
            className={`rounded border border-slate-700 p-3 min-h-12 transition-colors ${getGenderBgClass(boxNames[rightIndex]?.gender ?? null)} ${boxNames[rightIndex] ? "cursor-move" : ""}`}
          >
            {boxNames[rightIndex]?.name ?? `${rightIndex + 1} box`}
          </div>
        </div>
      ))}
    </div>
  );
};

export default DartsliveFormation;
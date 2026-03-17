import { removeTeamMember } from "@/services/team.service";
import { ITeamMember } from "@/types/team.type";
import { useEffect, useRef, useState } from "react";

interface TeamMemberPillProps {
  member: ITeamMember;
  onMemberRemoved?: () => void;
}

const TeamMemberPill = ({ member, onMemberRemoved }: TeamMemberPillProps) => {
  const [removeOpen, setRemoveOpen] = useState(false);

  const divRef = useRef<HTMLDivElement>(null);

  const handleOnClickRemove = () => {
    removeTeamMember(member).then(() => {
      setRemoveOpen(false);
      onMemberRemoved?.();
    });
  }

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (divRef.current && !divRef.current.contains(event.target as Node)) {
        setRemoveOpen(false);
      }
    };

    if (removeOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [removeOpen]);

  return (
    <div className="flex items-center gap-x-2 relative" onClick={() => {
      setRemoveOpen(true);
    }}>
      <span className={`h-2.5 w-2.5 rounded-full ${member.gender === 'M' ? 'bg-blue-500' : 'bg-pink-500'}`} />
      <span className="text-sm text-slate-300 uppercase">{member.name}</span>
      {removeOpen && (
        <div ref={divRef} className="absolute w-full bg-slate-700 text-slate-300 text-xs rounded-md px-2 py-1 text-center" onClick={handleOnClickRemove}>
          Rollback
        </div>
      )}
    </div>
  )
}

export default TeamMemberPill;
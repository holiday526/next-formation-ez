import { ITeamMember } from "@/types/team.type";
import clsx from "clsx";

interface TeamMemberAltPillProps {
  member: ITeamMember;
}

const TeamMemberAltPill = ({ member }: TeamMemberAltPillProps) => {
  return (<div className={clsx('flex items-center rounded-full text-slate-100 text-sm select-none', member.gender === 'M' ? 'bg-blue-600' : 'bg-pink-600', 'px-2 py-1'  )}>
    {member.name}
  </div>)
}

export default TeamMemberAltPill;
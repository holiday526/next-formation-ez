import clsx from "clsx";
import TeamMemberAltPill from "../pill/TeamMemberAltPill";
import { ITeamMember } from "@/types/team.type";

interface MemberListProps {
  members: ITeamMember[];
}

const MemberList = ({ members }: MemberListProps) => {
  return <div className={clsx('flex flex-wrap gap-4')}>
    {members.map((member, index) => (
      <TeamMemberAltPill key={index} member={member} />
    ))}
  </div>
}

export default MemberList;
'use client';

import Collapse from "@/components/collapse/Collapse";
import { getTeamMembers, getTeamMembersCount } from "@/services/team.service";
import AddTeamMemberButton from "@/components/button/AddTeamMemberButton";
import { useEffect, useState } from "react";
import TeamMemberPill from "@/components/pill/TeamMemberPill";
import { ITeamMember, TLeague } from "@/types/team.type";

interface TeamSquadCollapseProps {
  league: TLeague;
  onMemberUpdated?: () => void;
}

const TeamSquadCollapse = ({ league, onMemberUpdated }: TeamSquadCollapseProps) => {
  const [loading, setLoading] = useState(true);
  const [teamMembersCount, setTeamMembersCount] = useState(0);
  const [teamMembers, setTeamMembers] = useState<ITeamMember[]>([]);

  const onMemberAdded = () => {
    getTeamMembersCount({ league }).then(setTeamMembersCount);
    getTeamMembers({ league }).then(setTeamMembers);
    onMemberUpdated?.();
  }

  const onMemberRemoved = () => {
    getTeamMembersCount({ league }).then(setTeamMembersCount);
    getTeamMembers({ league }).then(setTeamMembers);
    onMemberUpdated?.();
  }

  useEffect(() => {
    let active = true;

    (async () => {
      const count = await getTeamMembersCount({ league });
      const members = await getTeamMembers({ league });
      if (active) {
        setTeamMembersCount(count);
        setTeamMembers(members);
        setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [league]);

  return (
    <Collapse title={`TEAM SQUAD (${teamMembersCount})`}>
      <div className="grid grid-cols-4 gap-2 mb-2">
        {loading ? (
          <div className="col-span-4 text-center text-sm text-slate-500">
            Loading team members...
          </div>
        ) : (
          teamMembers.map((member, index) => (
            <TeamMemberPill key={index} member={member} onMemberRemoved={onMemberRemoved} />
          ))
        )}
      </div>
      <AddTeamMemberButton league={league} onMemberAdded={onMemberAdded} />
    </Collapse>
  );
}

export default TeamSquadCollapse;
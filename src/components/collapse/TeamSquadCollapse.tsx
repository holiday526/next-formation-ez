'use client';

import Collapse from "@/components/collapse/Collapse";
import { getTeamMembers, getTeamMembersCount } from "@/services/team.service";
import AddTeamMemberButton from "@/components/button/AddTeamMemberButton";
import { useEffect, useState } from "react";
import TeamMemberPill from "../pill/TeamMemberPill";

const TeamSquadCollapse = () => {
  const [teamMembersCount, setTeamMembersCount] = useState(0);
  const [teamMembers, setTeamMembers] = useState<{ name: string, gender: 'M' | 'F' }[]>([]);

  const onMemberAdded = () => {
    getTeamMembersCount().then(setTeamMembersCount);
    getTeamMembers().then(setTeamMembers);
  }

  const onMemberRemoved = () => {
    getTeamMembersCount().then(setTeamMembersCount);
    getTeamMembers().then(setTeamMembers);
  }

  useEffect(() => {
    let active = true;

    (async () => {
      const count = await getTeamMembersCount();
      const members = await getTeamMembers();
      if (active) {
        setTeamMembersCount(count);
        setTeamMembers(members);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return (
    <Collapse title={`TEAM SQUAD (${teamMembersCount})`}>
      <div className="grid grid-cols-4 gap-2 mb-2">
        {teamMembers.map((member, index) => (
          <TeamMemberPill key={index} member={member} onMemberRemoved={onMemberRemoved} />
        ))}
      </div>
      <AddTeamMemberButton onMemberAdded={onMemberAdded} />
    </Collapse>
  );
}

export default TeamSquadCollapse;
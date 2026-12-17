'use client';

import Collapse from "@/components/collapse/Collapse";
import { getTeamMembers, getTeamMembersCount } from "@/services/team.service";
import AddTeamMemberButton from "@/components/button/AddTeamMemberButton";
import { useEffect, useState } from "react";
import TeamMemberPill from "@/components/pill/TeamMemberPill";
import { ITeamMember, TLeague } from "@/types/team.type";
import { getTeamName, setTeamName } from "@/services/team-name.service";

interface TeamSquadCollapseProps {
  league: TLeague;
  onMemberUpdated?: () => void;
  onTeamNameChange?: (teamName: string) => void;
}

const TeamSquadCollapse = ({ league, onMemberUpdated, onTeamNameChange }: TeamSquadCollapseProps) => {
  const [loading, setLoading] = useState(true);
  const [teamMembersCount, setTeamMembersCount] = useState(0);
  const [teamMembers, setTeamMembers] = useState<ITeamMember[]>([]);
  const [teamName, setTeamNameState] = useState(() => getTeamName(league));

  useEffect(() => {
    const savedName = getTeamName(league);
    setTeamNameState(savedName);
    onTeamNameChange?.(savedName);
  }, [league, onTeamNameChange]);

  const updateTeamName = (value: string) => {
    setTeamNameState(value);
    if (value.trim()) {
      setTeamName(league, value);
      onTeamNameChange?.(value.trim().slice(0, 60));
    }
  };

  const saveTeamName = () => {
    const savedName = setTeamName(league, teamName);
    setTeamNameState(savedName);
    onTeamNameChange?.(savedName);
  };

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
    <Collapse
      title={
        <span className="block min-w-0 break-words whitespace-normal text-left">
          <span className="block font-semibold text-sky-300">{teamName}</span>
          <span className="mt-0.5 block text-xs text-slate-300">TEAM SQUAD ({teamMembersCount})</span>
        </span>
      }
    >
      <label className="mb-3 flex max-w-md flex-col gap-1 text-xs text-slate-400">
        Team name
        <input
          type="text"
          value={teamName}
          maxLength={60}
          onChange={(event) => updateTeamName(event.target.value)}
          onBlur={saveTeamName}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
          className="min-w-0 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-blue-500"
        />
      </label>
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
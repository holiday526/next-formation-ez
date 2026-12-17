import { TLeague } from "@/types/team.type";

export const DEFAULT_TEAM_NAME = "Darts Team";

const teamNameStorageKey = (league: TLeague) => `next-formation-ez:team-name:${league}`;

export const getTeamName = (league: TLeague): string => {
  if (typeof window === "undefined") return DEFAULT_TEAM_NAME;
  const saved = window.localStorage.getItem(teamNameStorageKey(league));
  return normalizeTeamName(saved);
};

export const normalizeTeamName = (teamName: string | null | undefined): string => {
  const normalized = teamName?.trim();
  return normalized ? normalized.slice(0, 60) : DEFAULT_TEAM_NAME;
};

export const setTeamName = (league: TLeague, teamName: string): string => {
  const normalized = normalizeTeamName(teamName);
  window.localStorage.setItem(teamNameStorageKey(league), normalized);
  return normalized;
};

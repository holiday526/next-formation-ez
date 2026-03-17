export interface ITeam {
  team: ITeamMember[];
}

export interface ITeamMember {
  league: TLeague;
  name: string;
  gender: 'M' | 'F';
}

export type TLeague = 'DARTSLIVE' | 'PHOENIX';
export interface ITeam {
  team: ITeamMember[];
}

export interface ITeamMember {
  name: string;
  gender: 'M' | 'F';
}
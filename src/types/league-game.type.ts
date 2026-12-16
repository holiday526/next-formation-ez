import { TLeague } from "./team.type";

export interface ILeagueGameType {
  league: TLeague;
  part: 1 | 2 | 3 | 'A' | 'B' | 'C';
  match: string;
  gamePpl: number;
  femaleOnly?: boolean;
  femaleRequired?: boolean;
}
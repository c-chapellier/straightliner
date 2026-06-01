import { User } from '../user.model';
import { Mission, MissionWithUserDTO, SLMPointDTO } from './mission.model';

export class MissionFull extends Mission {
  private _user: User;
  private _pathBeforeLine: SLMPointDTO[];
  private _pathOnLine: SLMPointDTO[];
  private _pathAfterLine: SLMPointDTO[];
  private _score: number;
  private _pathFile: string | null;

  constructor(missionWithUserDTO: MissionWithUserDTO) {
    super(missionWithUserDTO);
    this._user = new User(missionWithUserDTO.user);
    this._pathBeforeLine = missionWithUserDTO.path_before_line ?? [];
    this._pathOnLine = missionWithUserDTO.path_on_line ?? [];
    this._pathAfterLine = missionWithUserDTO.path_after_line ?? [];
    this._score = 0;
    this._pathFile = missionWithUserDTO.path_file ?? null;
  }

  public get user(): User {
    return this._user;
  }

  public get pathBeforeLine(): SLMPointDTO[] {
    return this._pathBeforeLine;
  }

  public get pathOnLine(): SLMPointDTO[] {
    return this._pathOnLine;
  }

  public get pathAfterLine(): SLMPointDTO[] {
    return this._pathAfterLine;
  }

  public get score(): number {
    return this._score;
  }

  public get pathFile(): string | null {
    return this._pathFile;
  }
}

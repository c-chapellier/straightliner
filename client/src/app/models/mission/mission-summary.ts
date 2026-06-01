import { User, UserDTO } from '../user.model';
import { CoordinatesDTO, MedalDTO, Mission } from './mission.model';

export interface MissionSummaryDTO {
  id: string;
  user: UserDTO;
  title: string;
  description?: string;
  type: 'straight' | 'circle';
  start_point: CoordinatesDTO;
  end_point: CoordinatesDTO;
  created_at: string;
  updated_at: string;
  duration?: number; // seconds
  average_deviation?: number; // m
  completion_percentage?: number;
  is_completed?: boolean;
  line_length?: number; // m
  average_speed_on_line?: number; // m/s
  real_distance_traveled?: number; // m
  max_deviation?: number; // m
  medal?: MedalDTO;
  is_geodesic?: boolean;
  mission_date_start?: string;
  mission_date_end?: string;
  youtube_url?: string;
}

export class MissionSummary extends Mission {
  private _user: User;

  constructor(missionDTO: MissionSummaryDTO) {
    super(missionDTO);
    this._user = new User(missionDTO.user);
  }

  public get user(): User {
    return this._user;
  }
}

import { MetricFormatter } from '../metric-formatter';
import { UserDTO } from '../user.model';
import { MissionSummaryDTO } from './mission-summary';

export interface CoordinatesDTO {
  latitude: number;
  longitude: number;
}

export interface SLMPointDTO extends CoordinatesDTO {
  elevation?: number; // m
  timestamp?: string;
  deviation?: number; // m
  slope?: number; // %
  speed?: number; // km/h
  smoothSpeed?: number; // km/h smoothed using gaussian filter
}

export type MedalDTO = 'platinum' | 'gold' | 'silver' | 'bronze' | 'none';

export interface MissionBaseDTO {
  title: string;
  description?: string;
  type: 'straight' | 'circle';
  start_point: CoordinatesDTO;
  end_point: CoordinatesDTO;
  path_before_line?: SLMPointDTO[];
  path_on_line?: SLMPointDTO[];
  path_after_line?: SLMPointDTO[];
  path_file?: string;
  is_geodesic?: boolean;
  mission_date_start?: string;
  mission_date_end?: string;
  youtube_url?: string;
}

export interface MissionDTO extends MissionBaseDTO {
  id: string;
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
}

export interface MissionWithUserDTO extends MissionDTO {
  user: UserDTO;
}

export interface MissionCreateDTO extends MissionBaseDTO {
  user_id: string;
}

export class Mission {
  private _title: string;
  private _description: string | null;
  private _type: 'straight' | 'circle';
  private _startPoint: CoordinatesDTO;
  private _endPoint: CoordinatesDTO;
  private _id: string;
  private _createdAt: string;
  private _updatedAt: string;
  private _duration: number;
  private _averageDeviation: number;
  private _completionPercentage: number;
  private _isCompleted: boolean;
  private _lineLength: number;
  private _averageSpeedOnLine: number; // km/h
  private _realDistanceTraveled: number; // km
  private _maxDeviation: number;
  private _medal: MedalDTO;
  private _isGeodesic: boolean;
  private _missionDateStart: string | null;
  private _missionDateEnd: string | null;
  private _youtubeUrl: string | null;

  constructor(missionDTO: MissionSummaryDTO | MissionDTO) {
    this._title = missionDTO.title;
    this._description = missionDTO.description ?? null;
    this._type = missionDTO.type;
    this._startPoint = missionDTO.start_point;
    this._endPoint = missionDTO.end_point;
    this._id = missionDTO.id;
    this._createdAt = missionDTO.created_at;
    this._updatedAt = missionDTO.updated_at;
    this._duration = missionDTO.duration ?? 0;
    this._averageDeviation = missionDTO.average_deviation ?? 0;
    this._completionPercentage = missionDTO.completion_percentage ?? 0;
    this._isCompleted = missionDTO.is_completed ?? false;
    this._lineLength = missionDTO.line_length ?? 0;
    this._averageSpeedOnLine = (missionDTO.average_speed_on_line ?? 0) * 3.6;
    this._realDistanceTraveled = (missionDTO.real_distance_traveled ?? 0) / 1000;
    this._maxDeviation = missionDTO.max_deviation ?? 0;
    this._medal = missionDTO.medal ?? 'none';
    this._isGeodesic = missionDTO.is_geodesic ?? true;
    this._missionDateStart = missionDTO.mission_date_start ?? null;
    this._missionDateEnd = missionDTO.mission_date_end ?? null;
    this._youtubeUrl = missionDTO.youtube_url ?? null;
  }

  public get id(): string {
    return this._id;
  }

  public get title(): string {
    return this._title;
  }

  public get description(): string | null {
    return this._description;
  }

  public get type(): 'straight' | 'circle' {
    return this._type;
  }

  public get startPoint(): CoordinatesDTO {
    return this._startPoint;
  }

  public get endPoint(): CoordinatesDTO {
    return this._endPoint;
  }

  public formattedDescription(maxLength: number = 100): string {
    if (this._description === null) {
      return MetricFormatter.getDefaultValue();
    }
    if (this._description.length > maxLength) {
      return this._description.substring(0, maxLength) + '...';
    }
    return this._description;
  }

  public get createdAt(): string {
    return this._createdAt;
  }

  public formattedCreatedAt(): string {
    return MetricFormatter.formatDate(this._createdAt);
  }

  public get lineLength(): number {
    return this._lineLength;
  }

  public get medal(): MedalDTO {
    return this._medal;
  }

  public get averageDeviation(): number {
    return this._averageDeviation;
  }

  public get completionPercentage(): number {
    return this._completionPercentage;
  }

  public get isCompleted(): boolean {
    return this._isCompleted;
  }

  public get averageSpeedOnLine(): number {
    return this._averageSpeedOnLine;
  }

  public get realDistanceTraveled(): number {
    return this._realDistanceTraveled;
  }

  public get duration(): number {
    return this._duration;
  }

  public get maxDeviation(): number {
    return this._maxDeviation;
  }

  public medalColorClass(): string {
    const colorMap: Record<string, string> = {
      platinum: 'text-indigo-600',
      gold: 'text-yellow-500',
      silver: 'text-gray-400',
      bronze: 'text-orange-600',
      none: 'text-gray-500',
    };
    return colorMap[this._medal || 'none'] || 'text-gray-500';
  }

  public get isGeodesic(): boolean {
    return this._isGeodesic;
  }

  public get missionDateStart(): string | null {
    return this._missionDateStart;
  }

  public get missionDateEnd(): string | null {
    return this._missionDateEnd;
  }

  public get youtubeUrl(): string | null {
    return this._youtubeUrl;
  }

  public formattedMissionDate(): string {
    if (this._missionDateStart === null) {
      return MetricFormatter.getDefaultValue();
    }
    // If both start and end dates exist and are different, show range
    if (this._missionDateEnd && this._missionDateStart !== this._missionDateEnd) {
      return `${MetricFormatter.formatDate(this._missionDateStart)} - ${MetricFormatter.formatDate(this._missionDateEnd)}`;
    }
    // Otherwise show just the start date
    return MetricFormatter.formatDate(this._missionDateStart);
  }
}

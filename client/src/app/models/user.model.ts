import { MetricFormatter } from './metric-formatter';

export interface UserRegistrationDTO {
  username: string;
  email: string;
  firstname: string;
  lastname: string;
  password: string;
  profile_picture?: string;
  bio?: string;
  youtube_url?: string;
  country?: string;
}

interface UserBaseDTO {
  id: string;
  username: string;
  firstname: string;
  lastname: string;
  profile_picture?: string;
  bio?: string;
  created_at: string;
  updated_at?: string;
  youtube_url?: string;
  country?: string;
}

export interface UserDTO extends UserBaseDTO {
  email: string;
}

export interface UserPrivateDTO extends UserBaseDTO {}

export interface UserUpdateDTO {
  profile_picture?: string;
  bio?: string;
  new_password?: string;
  current_password?: string;
  youtube_url?: string;
  country?: string;
}

export class User {
  private _id: string;
  private _username: string;
  private _email: string | null;
  private _firstname: string;
  private _lastname: string;
  private _profilePicture: string | null;
  private _bio: string | null;
  private _createdAt: string;
  private _updatedAt: string | null;
  private _youtubeUrl: string | null;
  private _country: string | null;

  constructor(userDTO: UserDTO | UserPrivateDTO) {
    this._id = userDTO.id;
    this._username = userDTO.username;
    this._email = 'email' in userDTO ? (userDTO.email ?? null) : null;
    this._firstname = userDTO.firstname;
    this._lastname = userDTO.lastname;
    this._profilePicture = userDTO.profile_picture ?? null;
    this._bio = userDTO.bio ?? null;
    this._createdAt = userDTO.created_at;
    this._updatedAt = userDTO.updated_at ?? null;
    this._youtubeUrl = userDTO.youtube_url ?? null;
    this._country = userDTO.country ?? null;
  }

  public get id(): string {
    return this._id;
  }

  public get fullName(): string {
    return `${this._firstname} ${this._lastname}`.trim();
  }

  public get initials(): string {
    return `${this._firstname.charAt(0)}${this._lastname.charAt(0)}`.toUpperCase();
  }

  public get initial(): string {
    return this._firstname.charAt(0).toUpperCase();
  }

  public get username(): string {
    return this._username;
  }

  public get profilePicture(): string | null {
    return this._profilePicture;
  }

  public get bio(): string | null {
    return this._bio;
  }

  public get youtubeUrl(): string | null {
    return this._youtubeUrl;
  }

  public get country(): string | null {
    return this._country;
  }

  public get createdAt(): string {
    return MetricFormatter.formatDate(this._createdAt);
  }
}

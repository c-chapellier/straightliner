import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { UserDTO, UserPrivateDTO, UserRegistrationDTO, UserUpdateDTO } from '../models/user.model';

export interface AuthTokenDTO {
  access_token: string;
  token_type: string;
}

export interface LoginCredentialsDTO {
  username: string;
  password: string;
}

export interface AvailabilityResponseDTO {
  available: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);

  private apiUrl = `${environment.apiUrl}/auth/`;

  private _authUser = signal<UserDTO | null>(null);
  private token = signal<string | null>(this.getStoredToken());

  public authUser = this._authUser.asReadonly();
  public isAuthenticated = computed(() => !!this.token());

  constructor() {
    if (this.getStoredToken()) {
      this.loadAuthUser().subscribe();
    }
  }

  public checkUsernameAvailability(username: string): Observable<AvailabilityResponseDTO> {
    return this.http.get<AvailabilityResponseDTO>(
      `${this.apiUrl}check-username?username=${encodeURIComponent(username)}`
    );
  }

  public checkEmailAvailability(email: string): Observable<AvailabilityResponseDTO> {
    return this.http.get<AvailabilityResponseDTO>(`${this.apiUrl}check-email?email=${encodeURIComponent(email)}`);
  }

  public register(registrationData: UserRegistrationDTO): Observable<UserDTO> {
    return this.http.post<UserDTO>(`${this.apiUrl}register`, registrationData);
  }

  public login(credentials: LoginCredentialsDTO): Observable<AuthTokenDTO> {
    return this.http.post<AuthTokenDTO>(`${this.apiUrl}login`, credentials).pipe(
      tap(response => {
        this.storeToken(response.access_token);
        this.loadAuthUser().subscribe();
      })
    );
  }

  public logout(): void {
    this.removeToken();
    this._authUser.set(null);
  }

  public getToken(): string | null {
    return this.token();
  }

  private getStoredToken(): string | null {
    return localStorage.getItem('auth_token');
  }

  private storeToken(tokenValue: string): void {
    localStorage.setItem('auth_token', tokenValue);
    this.token.set(tokenValue);
  }

  private removeToken(): void {
    localStorage.removeItem('auth_token');
    this.token.set(null);
  }

  public loadAuthUser(): Observable<UserDTO> {
    return this.http.get<UserDTO>(`${this.apiUrl}me`).pipe(
      tap({
        next: user => {
          this._authUser.set(user);
        },
      })
    );
  }

  public updateProfile(profileData: UserUpdateDTO): Observable<UserDTO> {
    return this.http.patch<UserDTO>(`${this.apiUrl}me`, profileData).pipe(
      tap(user => {
        this._authUser.set(user);
      })
    );
  }

  public getUser(userId: string): Observable<UserPrivateDTO | null> {
    return this.http.get<UserPrivateDTO>(`${this.apiUrl}users/${userId}`);
  }

  public getAllUsers(): Observable<UserPrivateDTO[]> {
    return this.http.get<UserPrivateDTO[]>(`${this.apiUrl}users`);
  }
}

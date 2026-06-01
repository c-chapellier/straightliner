import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { MissionFull } from '../models/mission/mission-full.model';
import { MissionSummary, MissionSummaryDTO } from '../models/mission/mission-summary';
import {
  Mission,
  MissionBaseDTO,
  MissionCreateDTO,
  MissionDTO,
  MissionWithUserDTO,
} from '../models/mission/mission.model';

@Injectable({
  providedIn: 'root',
})
export class MissionService {
  private http = inject(HttpClient);

  private apiUrl = `${environment.apiUrl}/missions/`;
  private cachedMission: MissionFull | null = null;

  private compressWithGzip(data: string): Promise<Blob> {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(data));
        controller.close();
      },
    });
    const compressedStream = stream.pipeThrough(new CompressionStream('gzip'));
    return new Response(compressedStream).blob();
  }

  public createMission(mission: MissionCreateDTO): Observable<MissionDTO> {
    return new Observable(observer => {
      this.compressWithGzip(JSON.stringify(mission))
        .then(blob => {
          this.http
            .post<MissionDTO>(this.apiUrl, blob, {
              headers: { 'Content-Encoding': 'gzip', 'Content-Type': 'application/json' },
            })
            .subscribe({
              next: data => observer.next(data),
              error: err => observer.error(err),
              complete: () => observer.complete(),
            });
        })
        .catch(err => observer.error(err));
    });
  }

  public getUserMissions(userId: string): Observable<MissionSummary[]> {
    return this.http
      .get<MissionSummaryDTO[]>(this.apiUrl, {
        params: { user_id: userId },
      })
      .pipe(
        map(missionDTOs => {
          return missionDTOs.map(missionDTO => new MissionSummary(missionDTO));
        })
      );
  }

  public getMissionSummaries(): Observable<MissionSummary[]> {
    return this.http.get<MissionSummaryDTO[]>(this.apiUrl).pipe(
      map(missionDTOs => {
        return missionDTOs.map(missionDTO => new MissionSummary(missionDTO));
      })
    );
  }

  public getMissionFull(id: string): Observable<MissionFull> {
    return this.http.get<MissionWithUserDTO>(`${this.apiUrl}${id}`).pipe(
      map(missionDTO => {
        const mission = new MissionFull(missionDTO);
        this.cachedMission = mission;
        return mission;
      })
    );
  }

  public getCachedMission(): MissionFull | null {
    return this.cachedMission;
  }

  public setCachedMission(mission: MissionFull | null): void {
    this.cachedMission = mission;
  }

  public clearCachedMission(): void {
    this.cachedMission = null;
  }

  public updateMission(id: string, mission: Partial<MissionBaseDTO>): Observable<Mission> {
    return new Observable(observer => {
      this.compressWithGzip(JSON.stringify(mission))
        .then(blob => {
          this.http
            .patch<MissionDTO>(`${this.apiUrl}${id}`, blob, {
              headers: { 'Content-Encoding': 'gzip', 'Content-Type': 'application/json' },
            })
            .pipe(
              map(missionDTO => {
                return new Mission(missionDTO);
              })
            )
            .subscribe({
              next: data => observer.next(data),
              error: err => observer.error(err),
              complete: () => observer.complete(),
            });
        })
        .catch(err => observer.error(err));
    });
  }

  public deleteMission(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}${id}`);
  }
}

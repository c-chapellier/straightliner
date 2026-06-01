import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MissionFormComponent, MissionFormData } from '../../components/mission-form/mission-form.component';
import { MissionFull } from '../../models/mission/mission-full.model';
import { LoadingService } from '../../services/loading.service';
import { MissionService } from '../../services/mission.service';

@Component({
  selector: 'app-mission-edit',
  standalone: true,
  imports: [CommonModule, MissionFormComponent, RouterModule],
  templateUrl: './mission-edit.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MissionEditComponent {
  private readonly missionService = inject(MissionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly loadingService = inject(LoadingService);

  protected missionId: string = '';
  protected mission = signal<MissionFull | null>(null);
  protected error = signal<string | null>(null);
  protected initialFormData = signal<Partial<MissionFormData> | null>(null);
  protected isLoading = signal(false);

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('Mission ID is required');
      this.router.navigate(['/']);
      return;
    }
    this.missionId = id;

    this.loadMission();
  }

  private loadMission(): void {
    this.loadingService.setLoading(true, 'Loading mission...');

    // Try to use cached mission first
    const cachedMission = this.missionService.getCachedMission();
    if (cachedMission && cachedMission.id === this.missionId) {
      this.setMissionData(cachedMission);
      this.loadingService.setLoading(false);
      return;
    }

    // Otherwise, fetch from server
    this.missionService.getMissionFull(this.missionId).subscribe({
      next: mission => {
        this.setMissionData(mission);
        this.loadingService.setLoading(false);
      },
      error: err => {
        console.error('Failed to load mission:', err);
        this.error.set('Failed to load mission. Please try again.');
        this.loadingService.setLoading(false);
      },
    });
  }

  private setMissionData(mission: MissionFull): void {
    this.mission.set(mission);

    this.initialFormData.set({
      title: mission.title,
      description: mission.description || undefined,
      type: mission.type,
      startLatitude: mission.startPoint!.latitude,
      startLongitude: mission.startPoint!.longitude,
      endLatitude: mission.endPoint!.latitude,
      endLongitude: mission.endPoint!.longitude,
      isGeodesic: mission.isGeodesic,
      missionDateStart: mission.missionDateStart || undefined,
      missionDateEnd: mission.missionDateEnd || undefined,
      youtubeUrl: mission.youtubeUrl || undefined,
    });
  }

  protected onMissionFormSubmit(formData: MissionFormData): void {
    this.isLoading.set(true);
    this.error.set(null);

    const missionData = {
      title: formData.title,
      description: formData.description,
      type: formData.type,
      start_point: {
        latitude: formData.startLatitude,
        longitude: formData.startLongitude,
      },
      end_point: {
        latitude: formData.endLatitude,
        longitude: formData.endLongitude,
      },
      is_geodesic: formData.isGeodesic,
      mission_date_start: formData.missionDateStart,
      mission_date_end: formData.missionDateEnd,
      youtube_url: formData.youtubeUrl,
    };

    this.missionService.updateMission(this.missionId, missionData).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.missionService.clearCachedMission();
        this.router.navigate(['/mission', this.missionId]);
      },
      error: error => {
        this.isLoading.set(false);
        this.error.set('Failed to update mission. Please try again.');
        console.error('Error updating mission:', error);
      },
    });
  }

  protected onDeleteMission(): void {
    if (!confirm('Are you sure you want to delete this mission? This action cannot be undone.')) {
      return;
    }

    this.isLoading.set(true);
    this.error.set(null);

    this.missionService.deleteMission(this.missionId).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.missionService.clearCachedMission();
        this.router.navigate(['/']);
      },
      error: error => {
        this.isLoading.set(false);
        this.error.set('Failed to delete mission. Please try again.');
        console.error('Error deleting mission:', error);
      },
    });
  }
}

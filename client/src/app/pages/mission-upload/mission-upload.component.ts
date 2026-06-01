import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MissionFormComponent, MissionFormData } from '../../components/mission-form/mission-form.component';
import { MissionCreateDTO } from '../../models/mission/mission.model';
import { AuthService } from '../../services/auth.service';
import { MissionService } from '../../services/mission.service';

@Component({
  selector: 'app-mission-upload',
  standalone: true,
  imports: [MissionFormComponent],
  templateUrl: './mission-upload.component.html',
})
export class MissionUploadComponent {
  private missionService = inject(MissionService);
  private router = inject(Router);
  private authService = inject(AuthService);

  protected isLoading = signal<boolean>(false);
  protected error = signal<string | null>(null);

  protected onMissionFormSubmit(formData: MissionFormData): void {
    this.isLoading.set(true);
    this.error.set(null);

    const missionData: MissionCreateDTO = {
      user_id: this.authService.authUser()?.id ?? 'guest',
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
      path_file: undefined,
    };

    if (formData.gpxFile) {
      const reader = new FileReader();
      reader.onload = () => {
        const base64Content = reader.result as string;
        // Remove the data:application/gpx+xml;base64, prefix
        missionData.path_file = base64Content.split(',')[1];
        this.sendMission(missionData);
      };
      reader.readAsDataURL(formData.gpxFile);
    } else {
      this.sendMission(missionData);
    }
  }

  private sendMission(missionData: MissionCreateDTO): void {
    this.missionService.createMission(missionData).subscribe({
      next: mission => {
        this.isLoading.set(false);
        this.router.navigate(['/mission', mission.id]);
      },
      error: error => {
        this.isLoading.set(false);
        this.error.set('Failed to create mission. Please try again.');
        console.error('Error creating mission:', error);
      },
    });
  }
}

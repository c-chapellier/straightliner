import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectionStrategy, Component, computed, inject, signal, ViewChild } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { MedalDisplayComponent } from '../../components/medal-display/medal-display.component';
import { MedalInfoPopupComponent } from '../../components/medal-info-popup/medal-info-popup.component';
import { MedalService } from '../../models/medal.config';
import { MetricFormatter } from '../../models/metric-formatter';
import { MissionFull } from '../../models/mission/mission-full.model';
import { AuthService } from '../../services/auth.service';
import { LoadingService } from '../../services/loading.service';
import { MissionService } from '../../services/mission.service';
import { MissionChartComponent } from './mission-chart/mission-chart.component';
import { MissionMapComponent } from './mission-map/mission-map.component';

export interface OverlayVisibility {
  platinum: boolean;
  gold: boolean;
  silver: boolean;
  bronze: boolean;
}

export type OverlayType = keyof OverlayVisibility;

interface MissionStat {
  value: string;
  label: string;
}

interface OverlayOption {
  type: OverlayType;
  label: string;
  distance: string;
  colorClass: string;
}

@Component({
  selector: 'app-mission-details',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MissionMapComponent,
    MissionChartComponent,
    MedalInfoPopupComponent,
    MedalDisplayComponent,
  ],
  templateUrl: './mission-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MissionDetailsComponent implements AfterViewInit {
  private readonly route = inject(ActivatedRoute);
  protected readonly authService = inject(AuthService);
  private readonly missionService = inject(MissionService);
  private readonly loadingService = inject(LoadingService);

  @ViewChild(MedalInfoPopupComponent) medalPopup!: MedalInfoPopupComponent;

  protected mission = signal<MissionFull | null>(null);

  protected overlayVisibility = signal<OverlayVisibility>({
    platinum: true,
    gold: true,
    silver: true,
    bronze: true,
  });

  protected readonly overlayOptions: OverlayOption[] = MedalService.getOverlayMedals().map(medal => {
    const config = MedalService.getMedalConfig(medal);
    return {
      type: medal as OverlayType,
      label: config.name.replace(' Medal', ''),
      distance: `${config.maxDeviation}m`,
      colorClass: config.mapColorClass || config.color,
    };
  });

  protected missionStats = computed<MissionStat[]>(() => {
    return [
      // { value: this.mission()?.score?.toString() || MetricFormatter.getDefaultValue(), label: 'Score' },
      { value: this.formattedCompletionPercentage(), label: 'Completion' },
      { value: this.formattedMaxDeviation(), label: 'Max deviation' },
      { value: this.formattedAverageDeviation(), label: 'Avg deviation' },
      { value: this.formattedLineLength(), label: 'Line length' },
      { value: this.formattedRealDistanceTraveled(), label: 'Distance traveled' },
      { value: this.formattedDuration(), label: 'Duration' },
      { value: this.formattedAverageSpeedOnLine(), label: 'Avg speed on line' },
    ];
  });

  public ngAfterViewInit(): void {
    const missionId = this.getMissionIdFromRoute();
    this.loadMission(missionId);
  }

  private getMissionIdFromRoute(): string {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      throw new Error('Mission ID is required');
    }
    return id;
  }

  private loadMission(id: string): void {
    this.loadingService.setLoading(true, 'Loading mission...');
    this.missionService.getMissionFull(id).subscribe({
      next: mission => {
        this.mission.set(mission);
        this.missionService.setCachedMission(mission);
        this.loadingService.setLoading(false);
      },
      error: err => {
        console.error('Failed to load mission:', err);
        this.loadingService.setLoading(false);
      },
    });
  }

  protected isAuthUserMission = computed(() => {
    const authUser = this.authService.authUser();
    const mission = this.mission();
    return !!(authUser !== null && mission !== null && authUser.id === mission.user!.id);
  });

  protected toggleOverlay(type: OverlayType): void {
    this.overlayVisibility.update(current => ({
      ...current,
      [type]: !current[type],
    }));
  }

  private formattedMaxDeviation = computed(() => {
    const maxDeviation = this.mission()?.maxDeviation ?? null;
    if (maxDeviation === null) {
      return MetricFormatter.getDefaultValue();
    }
    return MetricFormatter.formatMetric(maxDeviation, MetricFormatter.UNITS.DEVIATION);
  });

  private formattedAverageDeviation = computed(() => {
    const avgDeviation = this.mission()?.averageDeviation ?? null;
    if (avgDeviation === null) {
      return MetricFormatter.getDefaultValue();
    }
    return MetricFormatter.formatMetric(avgDeviation, MetricFormatter.UNITS.DEVIATION);
  });

  private formattedAverageSpeedOnLine = computed(() => {
    const avgSpeed = this.mission()?.averageSpeedOnLine ?? null;
    if (avgSpeed === null) {
      return MetricFormatter.getDefaultValue();
    }
    return MetricFormatter.formatMetric(avgSpeed, MetricFormatter.UNITS.SPEED);
  });

  private formattedLineLength = computed(() => {
    let distance = this.mission()?.lineLength ?? null;
    if (distance === null) {
      return MetricFormatter.getDefaultValue();
    }
    return MetricFormatter.formatMetric(distance / 1000, MetricFormatter.UNITS.DISTANCE);
  });

  private formattedRealDistanceTraveled = computed(() => {
    const distance = this.mission()?.realDistanceTraveled ?? null;
    if (distance === null) {
      return MetricFormatter.getDefaultValue();
    }
    return MetricFormatter.formatMetric(distance, MetricFormatter.UNITS.DISTANCE);
  });

  private formattedDuration = computed(() => {
    const durationSeconds = this.mission()?.duration ?? null;
    if (durationSeconds === null) {
      return MetricFormatter.getDefaultValue();
    }
    return MetricFormatter.formatDuration(0, durationSeconds);
  });

  private formattedCompletionPercentage = computed(() => {
    const percentage = this.mission()?.completionPercentage ?? null;
    if (percentage === null) {
      return MetricFormatter.getDefaultValue();
    }
    return `${percentage.toFixed(0)}%`;
  });

  protected openMedalInfo(): void {
    this.medalPopup.openPopup();
  }

  protected downloadGPX(): void {
    const pathFile = this.mission()?.pathFile;
    if (!pathFile) return;

    const binaryString = atob(pathFile);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: 'application/gpx+xml' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.mission()?.title}.gpx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }
}

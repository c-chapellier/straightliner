import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import {
  ColumnDefinition,
  SortableTableComponent,
  TableRow,
} from '../../components/sortable-table/sortable-table.component';
import { MetricFormatter } from '../../models/metric-formatter';
import { MissionSummary } from '../../models/mission/mission-summary';
import { MissionService } from '../../services/mission.service';

@Component({
  selector: 'app-missions',
  standalone: true,
  imports: [CommonModule, SortableTableComponent],
  templateUrl: './missions.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MissionsComponent implements OnInit {
  private missionService = inject(MissionService);

  protected missions = signal<MissionSummary[]>([]);
  protected isLoading = signal(true);
  protected error = signal<string | null>(null);

  protected columns: ColumnDefinition[] = [
    {
      key: 'title',
      label: 'Title',
      type: 'string',
    },
    {
      key: 'user.fullName',
      label: 'Adventurer',
      type: 'string',
      showAvatar: true,
      avatarUrlKey: 'user.profilePicture',
    },
    {
      key: 'medal',
      label: 'Medal',
      type: 'string',
    },
    {
      key: 'max_deviation',
      label: 'Max Deviation',
      type: 'number',
      format: value => (value ? MetricFormatter.formatMetric(value, MetricFormatter.UNITS.DEVIATION) : '-'),
    },
    {
      key: 'line_length',
      label: 'Line Length',
      type: 'number',
      format: value => (value ? MetricFormatter.formatMetric(value / 1000, MetricFormatter.UNITS.DISTANCE) : '-'),
    },
    {
      key: 'created_at',
      label: 'Created',
      type: 'date',
      format: value => MetricFormatter.formatDate(value),
    },
    {
      key: 'duration',
      label: 'Duration',
      type: 'number',
      format: value => (value ? MetricFormatter.formatDuration(value / 60) : '-'),
    },
    {
      key: 'average_deviation',
      label: 'Avg Deviation',
      type: 'number',
      format: value => (value ? MetricFormatter.formatMetric(value, MetricFormatter.UNITS.DEVIATION) : '-'),
    },
    {
      key: 'completion_percentage',
      label: 'Completion %',
      type: 'number',
      format: value => (value ? `${value.toFixed(1)}%` : '-'),
    },
    {
      key: 'average_speed_on_line',
      label: 'Avg Speed',
      type: 'number',
      format: value => (value ? MetricFormatter.formatMetric(value, MetricFormatter.UNITS.SPEED) : '-'),
    },
    {
      key: 'real_distance_traveled',
      label: 'Real Distance',
      type: 'number',
      format: value => (value ? MetricFormatter.formatMetric(value, MetricFormatter.UNITS.DISTANCE) : '-'),
    },
    {
      key: 'is_completed',
      label: 'Completed',
      type: 'boolean',
    },
  ];

  ngOnInit() {
    this.loadMissions();
  }

  private async loadMissions() {
    try {
      const missions = await this.missionService.getMissionSummaries().toPromise();
      if (missions === undefined) {
        return;
      }
      this.missions.set(missions);
      this.isLoading.set(false);
    } catch (error) {
      console.error('Error loading missions:', error);
      this.error.set('Failed to load missions. Please try again later.');
      this.isLoading.set(false);
    }
  }

  protected getTableData(): TableRow[] {
    return this.missions().map(mission => ({
      id: mission.id,
      title: mission.title,
      'user.fullName': mission.user.fullName,
      'user.profilePicture': mission.user.profilePicture,
      'user.id': mission.user.id,
      created_at: mission.createdAt,
      duration: mission.duration,
      average_deviation: mission.averageDeviation,
      completion_percentage: mission.completionPercentage,
      line_length: mission.lineLength,
      average_speed_on_line: mission.averageSpeedOnLine,
      real_distance_traveled: mission.realDistanceTraveled,
      max_deviation: mission.maxDeviation,
      is_completed: mission.isCompleted,
      medal: mission.medal,
    }));
  }
}

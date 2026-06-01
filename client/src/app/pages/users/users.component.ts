import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import {
  ColumnDefinition,
  SortableTableComponent,
  TableRow,
} from '../../components/sortable-table/sortable-table.component';
import { getCountryFlag, getCountryName } from '../../models/countries';
import { User, UserPrivateDTO } from '../../models/user.model';
import { AuthService } from '../../services/auth.service';
import { MissionService } from '../../services/mission.service';

class UserWithMissionCount extends User {
  private _missionsCount: number | null;

  constructor(userDTO: UserPrivateDTO, missionsCount: number | null) {
    super(userDTO);
    this._missionsCount = missionsCount;
  }

  public get missionsCount(): number | null {
    return this._missionsCount;
  }
}

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, SortableTableComponent],
  templateUrl: './users.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersComponent implements OnInit {
  private authService = inject(AuthService);
  private missionService = inject(MissionService);

  protected users = signal<UserWithMissionCount[]>([]);
  protected isLoading = signal(true);
  protected error = signal<string | null>(null);

  protected columns: ColumnDefinition[] = [
    {
      key: 'fullName',
      label: 'User',
      type: 'string',
      format: value => value,
      showAvatar: true,
      avatarUrlKey: 'profilePicture',
    },
    {
      key: 'country',
      label: 'Country',
      type: 'string',
      format: (countryCode: string) => {
        if (!countryCode) return '';
        return `${getCountryFlag(countryCode)} ${getCountryName(countryCode)}`;
      },
    },
    {
      key: 'createdAt',
      label: 'Joined',
      type: 'date',
      format: value => new Date(value).toLocaleDateString(),
    },
    {
      key: 'missionsCount',
      label: 'Missions',
      type: 'number',
    },
  ];

  ngOnInit() {
    this.loadUsers();
  }

  private async loadUsers() {
    try {
      const users = await this.authService.getAllUsers().toPromise();
      if (users === undefined) {
        return;
      }

      this.users.set(users.map(userDTO => new UserWithMissionCount(userDTO, null)));
      this.isLoading.set(false);

      // load missions count for each user
      users.map(async user => {
        const missions = await this.missionService.getUserMissions(user.id).toPromise();
        this.users.set([
          ...this.users().filter(u => u.id !== user.id),
          new UserWithMissionCount(user, missions?.length || 0),
        ]);
      });
    } catch (error) {
      console.error('Error loading users:', error);
      this.error.set('Failed to load users. Please try again later.');
      this.isLoading.set(false);
    }
  }

  protected getTableData(): TableRow[] {
    return this.users().map(user => ({
      id: user.id,
      fullName: user.fullName,
      profilePicture: user.profilePicture,
      country: user.country,
      createdAt: user.createdAt,
      missionsCount: user.missionsCount,
    }));
  }
}

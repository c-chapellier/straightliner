import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { MEDAL_CONFIGURATIONS, MedalService, MedalType } from '../../models/medal.config';

@Component({
  selector: 'app-medal-info-popup',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './medal-info-popup.component.html',
  styleUrl: './medal-info-popup.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MedalInfoPopupComponent {
  protected isOpen = signal(false);
  protected readonly medals = MedalService.getAllMedals();

  public openPopup(): void {
    this.isOpen.set(true);
  }

  public closePopup(): void {
    this.isOpen.set(false);
  }

  protected getMedalConfig(medal: MedalType) {
    return MEDAL_CONFIGURATIONS[medal];
  }

  protected getMaxDeviationDisplay(medal: MedalType): string {
    return MedalService.getMaxDeviationDisplay(medal);
  }

  protected getMedalColorClass(medal: MedalType): string {
    return MedalService.getColorClass(medal);
  }
}

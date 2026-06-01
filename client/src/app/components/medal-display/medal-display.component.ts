import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MEDAL_CONFIGURATIONS, MedalService, MedalType } from '../../models/medal.config';

@Component({
  selector: 'app-medal-display',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './medal-display.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MedalDisplayComponent {
  public medal = input<MedalType | null>(null);
  public showIcon = input(true);
  public showName = input(true);
  public clickable = input(false);

  protected medalClick = output<MedalType>();

  protected medalName = computed(() => {
    const medal = this.medal();
    if (!medal) return null;
    return medal === 'none' ? 'No Medal' : MEDAL_CONFIGURATIONS[medal].name;
  });

  protected medalColorClass = computed(() => {
    const medal = this.medal();
    if (!medal) return 'text-black';
    return MedalService.getMapColorClass(medal);
  });

  protected hasMedal = computed(() => {
    const medal = this.medal();
    return medal && medal !== 'none';
  });

  protected onClick() {
    if (this.clickable() && this.medal()) {
      this.medalClick.emit(this.medal()!);
    }
  }
}

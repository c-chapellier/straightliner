import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LoadingService } from '../../services/loading.service';

@Component({
  selector: 'app-loading-indicator',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (loadingService.getIsLoading()()) {
      <div class="fixed inset-0 flex justify-center items-center bg-white bg-opacity-80 z-50 top-[4rem]">
        <div class="flex flex-col items-center gap-4">
          <i class="material-icons animate-spin text-primary text-5xl">refresh</i>
          <span class="text-lg text-gray-600">{{ loadingService.getLoadingMessage()() }}</span>
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadingIndicatorComponent {
  loadingService = inject(LoadingService);
}

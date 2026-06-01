import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class LoadingService {
  private isLoading = signal<boolean>(false);
  private loadingMessage = signal<string>('Loading...');

  public setLoading(isLoading: boolean, message: string = 'Loading...'): void {
    this.isLoading.set(isLoading);
    this.loadingMessage.set(message);
  }

  public getIsLoading() {
    return this.isLoading.asReadonly();
  }

  public getLoadingMessage() {
    return this.loadingMessage.asReadonly();
  }
}

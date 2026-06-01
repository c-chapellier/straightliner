import { Injectable, signal } from '@angular/core';

export interface Notification {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
  duration?: number;
}

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private notifications = signal<Notification[]>([]);
  public notifications$ = this.notifications.asReadonly();

  private readonly DEFAULT_DURATION = 5000; // 5 seconds

  private show(message: string, type: Notification['type'] = 'info', duration?: number): void {
    const id = `notification-${Date.now()}-${Math.random()}`;
    const notificationDuration = duration ?? this.DEFAULT_DURATION;
    const notification: Notification = {
      id,
      message,
      type,
      duration: notificationDuration,
    };

    this.notifications.update(notifications => [...notifications, notification]);

    // Auto-remove after duration
    if (notificationDuration > 0) {
      setTimeout(() => {
        this.remove(id);
      }, notificationDuration);
    }
  }

  public success(message: string, duration?: number): void {
    this.show(message, 'success', duration);
  }

  public error(message: string, duration?: number): void {
    this.show(message, 'error', duration);
  }

  public warning(message: string, duration?: number): void {
    this.show(message, 'warning', duration);
  }

  public info(message: string, duration?: number): void {
    this.show(message, 'info', duration);
  }

  public remove(id: string): void {
    this.notifications.update(notifications => notifications.filter(notification => notification.id !== id));
  }

  public clear(): void {
    this.notifications.set([]);
  }
}

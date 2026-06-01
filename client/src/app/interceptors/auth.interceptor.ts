import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError } from 'rxjs';
import { environment } from '../../environments/environment';
import { NotificationService } from '../services/notification.service';

export const AuthInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const notificationService = inject(NotificationService);

  const token = localStorage.getItem('auth_token');

  if (token && req.url.startsWith(environment.apiUrl)) {
    const authReq = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });

    return next(authReq).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 0) {
          // Network error - cannot connect to server
          notificationService.error('Cannot connect to the server. Please check your connection and try again.', 8000);
        } else if (error.status === 401) {
          // Token is expired or invalid - clear it and redirect to login
          localStorage.removeItem('auth_token');
          const currentUrl = router.url;
          router.navigate(['/login'], {
            queryParams: { returnUrl: currentUrl },
          });
        } else if (error.status >= 500) {
          // Server error
          notificationService.error('Server error. Please try again later.', 6000);
        }
        throw error;
      })
    );
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 0) {
        // Network error - cannot connect to server
        notificationService.error('Cannot connect to the server. Please check your connection and try again.', 8000);
      } else if (error.status >= 500) {
        // Server error
        notificationService.error('Server error. Please try again later.', 6000);
      }
      throw error;
    })
  );
};

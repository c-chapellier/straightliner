import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/home',
    pathMatch: 'full',
  },
  {
    path: 'home',
    loadComponent: () => import('./pages/home/home.component').then(m => m.HomeComponent),
  },
  {
    path: 'mission/new',
    loadComponent: () => import('./pages/mission-upload/mission-upload.component').then(m => m.MissionUploadComponent),
    canActivate: [authGuard],
  },
  {
    path: 'map',
    loadComponent: () => import('./pages/map/map.component').then(m => m.MapComponent),
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () => import('./pages/register/register.component').then(m => m.RegisterComponent),
  },
  {
    path: 'user',
    redirectTo: 'user/me',
    pathMatch: 'full',
  },
  {
    path: 'user/me',
    loadComponent: () => import('./pages/user/user.component').then(m => m.UserComponent),
    canActivate: [authGuard],
  },
  {
    path: 'user/:id',
    loadComponent: () => import('./pages/user/user.component').then(m => m.UserComponent),
  },
  {
    path: 'mission/:id',
    loadComponent: () =>
      import('./pages/mission-details/mission-details.component').then(m => m.MissionDetailsComponent),
  },
  {
    path: 'mission/:id/edit',
    loadComponent: () => import('./pages/mission-edit/mission-edit.component').then(m => m.MissionEditComponent),
    canActivate: [authGuard],
  },
  {
    path: 'users',
    loadComponent: () => import('./pages/users/users.component').then(m => m.UsersComponent),
  },
  {
    path: 'missions',
    loadComponent: () => import('./pages/missions/missions.component').then(m => m.MissionsComponent),
  },
  {
    path: '**',
    redirectTo: '/home',
  },
];

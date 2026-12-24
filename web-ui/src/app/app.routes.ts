import { Routes } from '@angular/router';

import { AppShell } from './layout/app-shell';

export const routes: Routes = [
  {
    path: '',
    component: AppShell,
    loadChildren: () => import('./features/charter/charter.routes').then((m) => m.CHARTER_ROUTES),
  },
  { path: '**', redirectTo: '' },
];

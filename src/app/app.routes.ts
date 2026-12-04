import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'folder/Inicio',
    pathMatch: 'full',
  },
  {
    path: 'folder/Inbox',
    redirectTo: 'folder/Inicio',
    pathMatch: 'full',
  },
  {
    path: 'folder',
    loadComponent: () => import('./folder/tabs.page').then((m) => m.TabsPage),
    children: [
      {
        path: '',
        redirectTo: 'Inicio',
        pathMatch: 'full',
      },
      {
        path: ':folder',
        loadComponent: () => import('./folder/folder.page').then((m) => m.FolderPage),
      },
    ],
  },
];

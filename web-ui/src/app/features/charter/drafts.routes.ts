import type { Routes } from '@angular/router';

import { DraftState } from './state/draft.state';

/**
 * The drafts area. Loaded apart, so that no other page carries what only a draft needs:
 * its parts are imported from their own files, not through the `index.ts` every page loads.
 */
export const DRAFTS_ROUTES: Routes = [
  {
    path: '',
    // Here and not on the pages: the draft stays when the person looks at another page and comes back.
    providers: [DraftState],
    children: [
      { path: '', pathMatch: 'full', title: 'Drafts', loadComponent: () => import('./pages/drafts.page').then((m) => m.DraftsPage) },
      { path: 'content', title: 'Draft', loadComponent: () => import('./pages/draft-content.page').then((m) => m.DraftContentPage) },
    ],
  },
];

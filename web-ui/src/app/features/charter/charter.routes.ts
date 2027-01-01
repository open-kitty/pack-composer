import type { Routes } from '@angular/router';

/** The Charter administration feature (Pack Composer). Every page is lazy. */
export const CHARTER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: 'Connection', loadComponent: () => import('./pages/connection.page').then((m) => m.ConnectionPage) },
  { path: 'packs', title: 'Offering', loadComponent: () => import('./pages/offering.page').then((m) => m.OfferingPage) },
  { path: 'packs/:packId', title: 'Pack', loadComponent: () => import('./pages/pack.page').then((m) => m.PackPage) },
  {
    path: 'packs/:packId/:kind/:artifactId',
    title: 'Artefact',
    loadComponent: () => import('./pages/artifact.page').then((m) => m.ArtifactPage),
  },
  { path: 'drafts', loadChildren: () => import('./drafts.routes').then((m) => m.DRAFTS_ROUTES) },
  { path: 'register', title: 'Register packs', loadComponent: () => import('./pages/registration.page').then((m) => m.RegistrationPage) },
  { path: 'activations', title: 'Activations', loadComponent: () => import('./pages/activations.page').then((m) => m.ActivationsPage) },
  {
    // No id leads here: after `activations`, an id fills one segment, and this path has two.
    path: 'activations/-/new',
    title: 'New activation',
    loadComponent: () => import('./pages/new-activation.page').then((m) => m.NewActivationPage),
  },
  {
    path: 'activations/:activationId',
    title: 'Activation',
    loadComponent: () => import('./pages/activation.page').then((m) => m.ActivationPage),
  },
  {
    path: 'activations/:activationId/:kind/:artifactId',
    title: 'Effective artefact',
    loadComponent: () => import('./pages/effective-artifact.page').then((m) => m.EffectiveArtifactPage),
  },
];

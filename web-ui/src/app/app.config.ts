import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';

import { routes } from './app.routes';
import { provideCharterHttp } from './features/charter/data-access/charter-http.adapter';
import { ThemeService } from './layout/theme.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideSpartanHlm(),
    ...provideCharterHttp(),
    provideAppInitializer(() => {
      // Eagerly construct ThemeService so the stored/system theme applies before first paint settles.
      inject(ThemeService);
    }),
  ],
};

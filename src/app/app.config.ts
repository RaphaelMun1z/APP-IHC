import { provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import type { ApplicationConfig } from '@angular/core';
import { provideRouter, RouteReuseStrategy, withRouterConfig } from '@angular/router';
import { routes } from './app.routes';
import { apiInterceptor, mockInterceptor } from './core/api/api.interceptors';
import { ContextRouteReuseStrategy } from './core/navigation/route-context';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withRouterConfig({ canceledNavigationResolution: 'computed' })),
    { provide: RouteReuseStrategy, useClass: ContextRouteReuseStrategy },
    provideHttpClient(withInterceptors([apiInterceptor, mockInterceptor])),
  ],
};

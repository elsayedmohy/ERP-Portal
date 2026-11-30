import { InjectionToken } from '@angular/core';
import { environment } from '../../../environment/environment.development';

export interface AppConfig {
  readonly apiBaseUrl: string;
  readonly production: boolean;
  readonly appName: string;
  /** Only UI preferences (e.g. dark mode) are persisted. */
  readonly themeStorageKey: string;
}

export const appConfig: AppConfig = {
  ...environment,
  appName: 'ERP',
  themeStorageKey: 'tuiDark',
};

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG', {
  factory: () => appConfig,
});

import { InjectionToken } from '@angular/core';
import { environment } from '../../../environment/environment';

/** Set only in the demo build: one public account per role. */
export interface DemoConfig {
  readonly password: string;
  readonly accounts: readonly { email: string; role: string; does: string }[];
}

export interface AppConfig {
  readonly apiBaseUrl: string;
  readonly production: boolean;
  readonly demoUrl: string;
  readonly demo: DemoConfig | null;
  readonly appName: string;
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

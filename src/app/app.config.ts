import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideTaiga, tuiDateFormatProvider } from '@taiga-ui/core';
import { routes } from './app.routes';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { authInterceptor } from '@core/interceptors/auth.interceptor';
import { errorInterceptor } from '@core/interceptors/error.interceptor';
import { tuiInputDateOptionsProvider } from '@taiga-ui/kit';
import { TuiDay } from '@taiga-ui/cdk';
import { ProfileService } from './modules/profile/data/profile.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideAppInitializer(() => inject(ProfileService).bootstrap()),
    provideTaiga(),
    tuiDateFormatProvider({
      mode: 'dd/mm/yyyy',
      separator: '-',
    }),
    tuiInputDateOptionsProvider({
      valueTransformer: {
        // Form values are the API's yyyy-MM-dd strings, both ways.
        fromControlValue: (value: string | null): TuiDay | null =>
          value ? TuiDay.jsonParse(value) : null,
        toControlValue: (value: TuiDay | null): string | null => value?.toJSON() ?? null,
      },
    }),
  ],
};

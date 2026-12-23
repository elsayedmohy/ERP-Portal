import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { APP_CONFIG, appConfig, AppConfig } from '@core/config/app-config';
import { environment as demo } from '../../../environment/environment.demo';
import { Landing } from './landing';

describe('Landing demo button', () => {
  const demoLinks = (config: Partial<AppConfig>): (string | null)[] => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: APP_CONFIG, useValue: { ...appConfig, demo: null, demoUrl: '', ...config } },
      ],
    });
    const fixture = TestBed.createComponent(Landing);
    fixture.detectChanges();
    const links: HTMLAnchorElement[] = [...fixture.nativeElement.querySelectorAll('a.button')];
    return links
      .filter((link) => link.textContent?.trim() === 'Try the demo')
      .map((link) => link.getAttribute('href'));
  };

  it('is hidden while there is no demo site', () => {
    expect(demoLinks({})).toEqual([]);
  });

  it('opens the demo site from the real portal', () => {
    const demoUrl = 'https://demo.example';
    expect(demoLinks({ demoUrl })).toEqual([demoUrl, demoUrl]);
  });

  it('opens the role list on the demo site itself', () => {
    expect(demoLinks(demo)).toEqual(['/auth/login', '/auth/login']);
  });
});

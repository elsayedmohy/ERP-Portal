import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { APP_CONFIG, appConfig, AppConfig } from '@core/config/app-config';
import { environment as company } from '../../../environment/environment.company';
import { environment as demo } from '../../../environment/environment.demo';
import { Landing } from './landing';

describe('Landing buttons', () => {
  const buttons = (config: Partial<AppConfig>): (string | undefined)[] => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: APP_CONFIG, useValue: { ...appConfig, ...config } },
      ],
    });
    const fixture = TestBed.createComponent(Landing);
    fixture.detectChanges();
    const links: HTMLAnchorElement[] = [...fixture.nativeElement.querySelectorAll('a.button')];
    return links.map((link) => link.textContent?.trim());
  };

  it('invite a visitor to the demo by default', () => {
    expect(buttons(demo)).toEqual(['Try the demo', 'Try the demo', 'Try the demo']);
  });

  it("ask for a sign-in in a company's own portal", () => {
    expect(buttons(company)).toEqual(['Sign in', 'Sign in', 'Sign in']);
  });
});

import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { APP_CONFIG, appConfig, AppConfig } from '@core/config/app-config';
import { AlertService } from '@core/services/alert.service';
import { environment as company } from '../../../../environment/environment.company';
import { environment as demo } from '../../../../environment/environment.demo';
import { Login } from './login';

describe('Login', () => {
  const login = vi.fn(() => of(null));

  const render = (config: AppConfig): HTMLElement => {
    login.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: APP_CONFIG, useValue: config },
        { provide: AuthService, useValue: { login } },
        { provide: AlertService, useValue: {} },
        { provide: Router, useValue: { navigate: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    return fixture.nativeElement;
  };

  it('signs a demo visitor in with one click on a role', () => {
    const page = render({ ...appConfig, ...demo });
    const roles = page.querySelectorAll<HTMLButtonElement>('button.role');
    expect(roles.length).toBe(5);

    roles[3].click();
    expect(login).toHaveBeenCalledWith({
      email: 'accountant@demo.example',
      password: demo.demo.password,
    });
  });

  it("shows the normal form in a company's portal", () => {
    const page = render({ ...appConfig, ...company });
    expect(page.querySelector('button.role')).toBeNull();
    expect(page.querySelector('input[type=password]')).not.toBeNull();
  });
});

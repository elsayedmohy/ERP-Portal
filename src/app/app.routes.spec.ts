import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TokenService } from '@core/auth/token.service';
import { routes } from './app.routes';
import { Landing } from './modules/landing/landing';
import { Shell } from './layout/shell/shell';

describe('the root address', () => {
  // Children are dropped so the shell's own pages do not load here.
  const pageAtRoot = async (): Promise<unknown> => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    return router.routerState.snapshot.root.firstChild?.component;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes.map(({ children, ...route }) => route))],
    });
  });

  it('is the landing page for a visitor', async () => {
    expect(await pageAtRoot()).toBe(Landing);
  });

  it('is the portal for a signed-in user', async () => {
    TestBed.inject(TokenService).save('token');
    expect(await pageAtRoot()).toBe(Shell);
  });
});

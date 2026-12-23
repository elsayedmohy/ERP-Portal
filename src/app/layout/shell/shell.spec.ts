import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TUI_BREAKPOINT } from '@taiga-ui/core';
import { TokenService } from '@core/auth/token.service';
import { appConfig } from '../../app.config';
import { PaymentAttention } from '../../modules/payments/data/models';
import { PaymentsService } from '../../modules/payments/data/payments.service';
import { ProfileService } from '../../modules/profile/data/profile.service';
import { Shell } from './shell';

describe('Shell payment badges', () => {
  const refreshAttention = vi.fn();

  const badges = (permissions: string[], attention: PaymentAttention): (string | undefined)[] => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
    refreshAttention.mockReset();
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        {
          provide: PaymentsService,
          useValue: { attention: signal(attention), refreshAttention },
        },
        {
          provide: ProfileService,
          useValue: { profile: signal(null), load: () => undefined, bootstrap: () => undefined },
        },
      ],
    });
    TestBed.inject(TokenService).setUser({
      id: 'u1',
      firstName: 'A',
      lastName: 'B',
      email: 'a@b.c',
      phoneNumber: '',
      role: { id: 'r1', name: 'Custom' },
      permissions,
    });
    const fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    return [...fixture.nativeElement.querySelectorAll('tui-badge-notification')].map((badge) =>
      badge.textContent?.trim(),
    );
  };

  it('shows what waits, and nothing for a zero', () => {
    const both = ['payments.resolve', 'payments.webhooks.read'];
    expect(badges(both, { refundsFailed: 2, webhookEventsToReview: 0 })).toEqual(['2']);
    expect(refreshAttention).toHaveBeenCalled();
  });

  it('asks for no counts without the permission', () => {
    const waiting = { refundsFailed: 2, webhookEventsToReview: 3 };
    expect(badges(['payments.webhooks.read'], waiting)).toEqual([]);
    expect(refreshAttention).not.toHaveBeenCalled();
  });
});

describe('Shell menu', () => {
  const setup = (size: 'mobile' | 'desktopLarge') => {
    const breakpoint = signal(size);
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        provideRouter([{ path: '**', children: [] }]),
        { provide: TUI_BREAKPOINT, useValue: breakpoint },
        {
          provide: ProfileService,
          useValue: { profile: signal(null), load: () => undefined, bootstrap: () => undefined },
        },
      ],
    });
    const fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    return {
      toggle: () => page.querySelector<HTMLElement>('header button')!.click(),
      go: (url: string) => TestBed.inject(Router).navigateByUrl(url),
      open: () => {
        fixture.detectChanges();
        return page.querySelector('aside')!.classList.contains('_expanded');
      },
    };
  };

  it('starts closed on a phone and closes again after a page is picked', async () => {
    const menu = setup('mobile');
    expect(menu.open()).toBe(false);

    for (const url of ['/orders', '/orders']) {
      menu.toggle();
      expect(menu.open()).toBe(true);
      await menu.go(url);
      expect(menu.open()).toBe(false);
    }
  });

  it('stays open on a desktop', async () => {
    const menu = setup('desktopLarge');
    expect(menu.open()).toBe(true);
    await menu.go('/orders');
    expect(menu.open()).toBe(true);
  });
});

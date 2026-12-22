import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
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

import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TokenService } from '@core/auth/token.service';
import { WebhookEventStatus } from '@shared/data/labels';
import { appConfig } from '../../../app.config';
import { WebhookEventDetails } from '../data/models';
import { PaymentsService } from '../data/payments.service';
import { WebhookEventDetail } from './webhook-event-detail';

const details = (status: WebhookEventStatus): WebhookEventDetails => ({
  event: {
    id: 'e1',
    provider: 'Paymob',
    receivedAt: '2026-12-01T10:00:00Z',
    signatureValid: true,
    rejectionReason: null,
    status,
    result: 'Currency is USD, expected EGP',
    providerEventId: '777',
    attemptId: 'a1',
    invoiceId: 'i1',
    invoiceNumber: 'INV-2026-000001',
    success: true,
    amount: 12.5,
    currency: 'USD',
    processingAttempts: 1,
    nextAttemptAt: null,
    processedAt: null,
    resolvedByName: null,
    resolvedAt: null,
    resolutionNote: null,
  },
  payload: '{"note": "<b>not html</b>"}',
});

describe('WebhookEventDetail', () => {
  const render = (status: WebhookEventStatus, permissions: string[]): HTMLElement => {
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        { provide: PaymentsService, useValue: { webhookEvent: () => of(details(status)) } },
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
    const fixture = TestBed.createComponent(WebhookEventDetail);
    fixture.componentRef.setInput('id', 'e1');
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const canResolve = (page: HTMLElement): boolean =>
    [...page.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Resolve');

  beforeEach(() =>
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    }),
  );

  it.each([
    ['NeedsReview' as const, true],
    ['Failed' as const, true],
    ['Processed' as const, false],
    ['Resolved' as const, false],
  ])('offers to resolve a %s event: %s', (status, expected) => {
    expect(canResolve(render(status, ['payments.resolve']))).toBe(expected);
  });

  it('is read-only without the permission to resolve', () => {
    expect(canResolve(render('NeedsReview', ['payments.webhooks.read']))).toBe(false);
  });

  it('shows the real currency, and the payload as plain text', () => {
    const page = render('NeedsReview', []);
    expect(page.textContent).toContain('USD 12.50');
    expect(page.querySelector('pre')?.textContent).toBe('{"note": "<b>not html</b>"}');
  });
});

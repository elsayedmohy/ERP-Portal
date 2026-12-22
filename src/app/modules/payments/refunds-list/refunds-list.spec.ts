import { TestBed } from '@angular/core/testing';
import { TuiDialogService } from '@taiga-ui/core';
import { Observable, of, throwError } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { Refund, RefundQuery } from '../data/models';
import { PaymentsService } from '../data/payments.service';
import { RefundsList } from './refunds-list';

const refund: Refund = {
  attemptId: 'a1',
  invoiceId: null,
  invoiceNumber: null,
  orderId: 'order-123456',
  amount: 500,
  currency: 'EGP',
  status: 'RefundFailed',
  providerTransactionId: '777',
  refundAttempts: 3,
  refundError: 'Declined by the bank',
  paidAt: '2026-12-01T10:00:00Z',
  refundedAt: null,
  resolvedById: null,
  resolvedAt: null,
  resolutionNote: null,
};

describe('RefundsList', () => {
  const setup = (answer: Observable<Refund>, dialogResult: unknown) => {
    const service = {
      refunds: vi.fn((_: RefundQuery) => of({ items: [refund], page: 1, pageSize: 20, total: 1 })),
      retryRefund: vi.fn(() => answer),
      resolveRefund: vi.fn(() => answer),
      refreshAttention: vi.fn(),
    };
    const alert = { success: vi.fn(), error: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: PaymentsService, useValue: service },
        { provide: AlertService, useValue: alert },
        { provide: TuiDialogService, useValue: { open: () => of(dialogResult) } },
      ],
    });
    TestBed.overrideComponent(RefundsList, { set: { template: '', imports: [] } });
    const fixture = TestBed.createComponent(RefundsList);
    fixture.detectChanges();
    const act = (action: string) => {
      fixture.componentInstance['act'](action, 'a1');
      fixture.detectChanges();
    };
    return { service, alert, act };
  };

  it('starts with the failed refunds', () => {
    const { service } = setup(of(refund), true);
    expect(service.refunds).toHaveBeenCalledExactlyOnceWith({
      page: 1,
      pageSize: 20,
      status: 'RefundFailed',
    });
  });

  it('retries after a confirmation, then updates the list and the badge', () => {
    const { service, act } = setup(of(refund), true);
    act('retry');
    expect(service.retryRefund).toHaveBeenCalledExactlyOnceWith('a1');
    expect(service.refunds).toHaveBeenCalledTimes(2);
    expect(service.refreshAttention).toHaveBeenCalledOnce();
  });

  it('sends no refund without the confirmation', () => {
    const { service, act } = setup(of(refund), false);
    act('retry');
    expect(service.retryRefund).not.toHaveBeenCalled();
  });

  it('resolves by hand with the note', () => {
    const { service, act } = setup(of(refund), 'Bank transfer 42');
    act('resolve');
    expect(service.resolveRefund).toHaveBeenCalledExactlyOnceWith('a1', 'Bank transfer 42');
  });

  it('reloads when someone else handled the refund first', () => {
    const conflict = { message: 'This one is Refunded.', status: 409, code: 'invalid_transition' };
    const { service, alert, act } = setup(
      throwError(() => conflict),
      true,
    );
    act('retry');
    expect(alert.error).toHaveBeenCalledWith('This one is Refunded.');
    expect(service.refunds).toHaveBeenCalledTimes(2);
    expect(service.refreshAttention).toHaveBeenCalledOnce();
  });

  it('keeps the list when the server cannot be reached', () => {
    const { service, alert, act } = setup(
      throwError(() => ({ message: 'Network error.', status: 0 })),
      true,
    );
    act('retry');
    expect(alert.error).toHaveBeenCalledWith('Network error.');
    expect(service.refunds).toHaveBeenCalledOnce();
  });
});

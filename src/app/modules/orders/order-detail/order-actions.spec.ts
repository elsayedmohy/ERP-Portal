import { TestBed } from '@angular/core/testing';
import { EMPTY, of, throwError } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { TokenService } from '@core/auth/token.service';
import { AlertService } from '@core/services/alert.service';
import { CheckoutStatus, OrderStatus } from '@shared/data/labels';
import { appConfig } from '../../../app.config';
import { OrderDetail } from './order-detail';

const ALL = [
  'orders.read',
  'orders.create',
  'orders.write',
  'orders.update-status',
  'orders.approve-discount',
  'orders.checkout',
  'shipments.read',
  'shipments.book',
  'invoices.read',
  'invoices.write',
];
const ACTIONS = [
  'Edit',
  'Submit',
  'Pay online',
  'Approve',
  'Reject',
  'Start preparing',
  'Book shipment',
  'Mark shipped',
  'Mark delivered',
  'Create invoice',
  'Cancel order',
];

describe('OrderDetail', () => {
  /** What the API answers, by path; anything else is a 404. */
  let answers: Record<string, unknown>;
  const patch = vi.fn();

  beforeEach(() => {
    patch.mockReset();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
  });
  afterEach(() => vi.useRealTimers());

  const open = (
    status: OrderStatus,
    options: { permissions?: string[]; shipped?: boolean; checkout?: CheckoutStatus } = {},
  ) => {
    answers = {
      'orders/o1': { id: 'o1', version: 7, status, showroomName: 'Nile Homes', lines: [] },
      'orders/o1/history': [],
      ...(options.shipped && { 'orders/o1/shipment': { status: 'Booked', vehicles: [] } }),
      ...(options.checkout && { 'orders/o1/checkout': checkout(options.checkout) }),
    };
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        { provide: AlertService, useValue: { success: () => undefined, error: () => undefined } },
        {
          provide: ApiService,
          useValue: {
            get: (path: string) =>
              path === 'profile/me'
                ? EMPTY
                : path in answers
                  ? of(answers[path])
                  : throwError(() => new Error('404')),
            patch,
          },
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
      permissions: options.permissions ?? ALL,
    });
    const fixture = TestBed.createComponent(OrderDetail);
    fixture.componentRef.setInput('id', 'o1');
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const buttons = () =>
      [...page.querySelectorAll<HTMLElement>('.actions button, .actions a')].map((b) => ({
        label: b.textContent!.trim(),
        click: () => b.click(),
      }));
    return {
      page,
      actions: () =>
        buttons()
          .map((b) => b.label)
          .filter((label) => ACTIONS.includes(label)),
      click: (label: string) => {
        buttons()
          .find((b) => b.label === label)!
          .click();
        fixture.detectChanges();
      },
      refresh: () => fixture.detectChanges(),
    };
  };
  const checkout = (status: CheckoutStatus) => ({
    id: 'c1',
    orderId: 'o1',
    status,
    goodsAmount: 228,
    shippingAmount: 500,
    totalAmount: 728,
    checkoutUrl: 'https://pay.test/1',
    expiresAt: new Date(Date.now() + 90_000).toISOString(),
    customerMessage: null,
    vehicles: [],
  });

  it.each<[OrderStatus, boolean, string[]]>([
    ['Draft', false, ['Edit', 'Submit', 'Pay online', 'Cancel order']],
    ['PendingApproval', false, ['Approve', 'Reject', 'Cancel order']],
    ['Confirmed', false, ['Pay online', 'Start preparing', 'Book shipment', 'Cancel order']],
    ['Confirmed', true, ['Start preparing', 'Cancel order']],
    ['Preparing', false, ['Book shipment', 'Cancel order']],
    ['Preparing', true, ['Mark shipped', 'Cancel order']],
    ['Shipped', true, ['Mark delivered', 'Create invoice']],
    ['Delivered', true, ['Create invoice']],
    ['Cancelled', false, []],
  ])('offers the right actions on a %s order (shipment: %s)', (status, shipped, expected) => {
    expect(open(status, { shipped }).actions()).toEqual(expected);
  });

  it.each<[OrderStatus]>([
    ['Draft'],
    ['PendingApproval'],
    ['Confirmed'],
    ['Preparing'],
    ['Shipped'],
  ])('offers nothing on a %s order to a user who may only read it', (status) => {
    expect(open(status, { permissions: ['orders.read'] }).actions()).toEqual([]);
  });

  it('sends the version it shows, and loads the new one when the order changed meanwhile', () => {
    const { page, click, refresh } = open('Confirmed');
    patch.mockReturnValue(
      throwError(() => ({ message: 'The order was changed.', status: 409, code: 'order_changed' })),
    );
    answers['orders/o1'] = { ...(answers['orders/o1'] as object), version: 8, status: 'Cancelled' };

    click('Start preparing');
    refresh();

    expect(patch.mock.calls[0][0]).toBe('orders/o1/status');
    expect(patch.mock.calls[0][2].headers['If-Match']).toBe('"7"');
    expect(page.textContent).toContain('The latest version has been loaded.');
    expect(page.textContent).toContain('This order was cancelled');
  });

  it('counts down an open payment and allows no second one or a separate shipment', () => {
    vi.useFakeTimers();
    const { page, actions, refresh } = open('Confirmed', { checkout: 'AwaitingPayment' });
    expect(actions()).toEqual(['Start preparing', 'Cancel order']);
    expect(page.textContent).toContain('1:30');
    expect(page.querySelector('a[href="https://pay.test/1"]')).not.toBeNull();

    vi.advanceTimersByTime(4_000);
    refresh();
    expect(page.textContent).toContain('1:26');
  });

  it.each<[CheckoutStatus, OrderStatus, string]>([
    ['Completed', 'Confirmed', 'Completed'],
    ['Expired', 'Cancelled', 'Expired'],
    ['Failed', 'Cancelled', 'Failed'],
  ])('follows a payment that becomes %s', (result, status, label) => {
    vi.useFakeTimers();
    const { page, refresh } = open('Confirmed', { checkout: 'AwaitingPayment' });
    answers['orders/o1/checkout'] = checkout(result);
    answers['orders/o1'] = { ...(answers['orders/o1'] as object), status };

    vi.advanceTimersByTime(5_000);
    refresh();

    expect(page.textContent).toContain(label);
    expect(page.querySelector('a[href="https://pay.test/1"]')).toBeNull();
    expect(page.textContent!.includes('This order was cancelled')).toBe(status === 'Cancelled');
  });
});

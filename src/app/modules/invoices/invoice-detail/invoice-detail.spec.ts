import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TokenService } from '@core/auth/token.service';
import { appConfig } from '../../../app.config';
import { InvoiceService } from '../data/invoice.service';
import { InvoiceDetails } from '../data/models';
import { InvoiceDetail } from './invoice-detail';

const invoice: InvoiceDetails = {
  id: 'i1',
  orderId: 'order-123456',
  showroomId: 's1',
  showroomName: 'Nile Homes',
  invoiceDate: '2026-12-01',
  dueDate: '2026-12-31',
  status: 'Issued',
  number: 'INV-2026-000001',
  subtotal: 1000,
  discountTotal: 0,
  taxAmount: 140,
  totalAmount: 1140,
  amountPaid: 300,
  creditedAmount: 0,
  balance: 840,
  refundDue: 0,
  paymentStatus: 'PartiallyPaid',
  lines: [],
  payments: [],
  creditNotes: [],
};

describe('InvoiceDetail', () => {
  /** What the API answers from now on, on top of the rendered invoice. */
  let later: Partial<InvoiceDetails> = {};
  let refresh = (): void => undefined;

  beforeEach(() => (later = {}));
  afterEach(() => vi.useRealTimers());

  const render = (changes: Partial<InvoiceDetails>, permissions: string[] = []): HTMLElement => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        {
          provide: InvoiceService,
          useValue: {
            getById: () => of({ ...invoice, ...changes, ...later }),
            startOnlinePayment: () => of({ checkoutUrl: 'https://pay.test/1', amount: 840 }),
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
      permissions,
    });
    const fixture = TestBed.createComponent(InvoiceDetail);
    fixture.componentRef.setInput('id', 'i1');
    fixture.detectChanges();
    refresh = () => fixture.detectChanges();
    return fixture.nativeElement;
  };
  const totals = (page: HTMLElement): string => page.querySelector('.totals')?.textContent ?? '';

  it('shows what is still owed', () => {
    const page = render({});
    expect(totals(page)).toMatch(/Balance\s*EGP\s840\.00/);
    expect(page.textContent).toContain('Partially paid');
  });

  it('shows a refund due instead of a negative balance', () => {
    const page = render({ balance: -114, refundDue: 114, paymentStatus: 'Paid' });
    expect(totals(page)).toMatch(/Refund due\s*EGP\s114\.00/);
    expect(totals(page)).not.toContain('Balance');
  });

  it('shows a draft without money owed or payments', () => {
    const page = render({ status: 'Draft', number: null, paymentStatus: null });
    expect(page.querySelector('h1')?.textContent).toContain('Draft invoice');
    expect(totals(page)).not.toContain('Balance');
    expect(page.textContent).not.toContain('Payments');
  });

  it('links to the showroom and order only for users who may open them', () => {
    const links = (page: HTMLElement) =>
      [...page.querySelectorAll('dl a')].map((a) => a.getAttribute('href'));

    const plain = render({});
    expect(links(plain)).toEqual([]);
    expect(plain.textContent).toContain('Nile Homes');
    expect(plain.textContent).toContain('#order-12');

    TestBed.resetTestingModule();
    expect(links(render({}, ['showrooms.read', 'orders.read']))).toEqual([
      '/showrooms/s1',
      '/orders/order-123456',
    ]);
  });

  const actions = (page: HTMLElement): string[] =>
    [...page.querySelectorAll('app-page-header button, app-page-header a')]
      .map((action) => action.textContent?.trim() ?? '')
      .filter((label) =>
        ['Edit', 'Delete', 'Issue', 'Credit note', 'Record payment', 'Pay online'].includes(label),
      );
  const accountant = ['invoices.write', 'invoices.pay'];

  it.each([
    ['a draft', { status: 'Draft' as const, orderId: null }, ['Edit', 'Delete', 'Issue']],
    ['a draft from an order', { status: 'Draft' as const }, []],
    ['an unpaid invoice', {}, ['Credit note', 'Record payment']],
    ['a paid invoice', { balance: 0, amountPaid: 1140 }, ['Credit note']],
    ['a fully credited invoice', { balance: 0, creditedAmount: 1140 }, []],
  ])('offers an accountant the right actions on %s', (_, changes, expected) => {
    expect(actions(render(changes, accountant))).toEqual(expected);
  });

  it('offers a showroom user only online payment', () => {
    expect(actions(render({}, ['invoices.read', 'invoices.pay-online']))).toEqual(['Pay online']);
  });

  it('waits for the invoice itself to say that the online payment arrived', () => {
    const page = render({}, ['invoices.pay-online']);
    vi.useFakeTimers();
    [...page.querySelectorAll('button')]
      .find((button) => button.textContent?.trim() === 'Pay online')!
      .click();
    refresh();
    const paymentLink = () => page.querySelector('a[href="https://pay.test/1"]');
    expect(paymentLink()).not.toBeNull();

    vi.advanceTimersByTime(10_000);
    refresh();
    expect(paymentLink()).not.toBeNull();

    later = { amountPaid: 1140, balance: 0, paymentStatus: 'Paid' };
    vi.advanceTimersByTime(5_000);
    refresh();
    expect(paymentLink()).toBeNull();
    expect(totals(page)).toMatch(/Balance\s*EGP\s0\.00/);
  });
});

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
        { provide: InvoiceService, useValue: { getById: () => of({ ...invoice, ...changes }) } },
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
});

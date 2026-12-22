import { TestBed } from '@angular/core/testing';
import { EMPTY, of, throwError } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { TokenService } from '@core/auth/token.service';
import { appConfig } from '../../../app.config';
import { InvoiceDetails } from '../../invoices/data/models';
import { OrderDetail } from './order-detail';

describe('OrderDetail: cancelling', () => {
  const render = async (invoice: Partial<InvoiceDetails> | null, permissions: string[]) => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
    const order = {
      id: 'order-123456',
      version: 1,
      status: 'Confirmed',
      invoiceId: invoice ? 'i1' : null,
      showroomName: 'Nile Homes',
      lines: [],
    };
    const answers: Record<string, unknown> = {
      'orders/order-123456': order,
      'orders/order-123456/history': [],
      'invoices/i1': { id: 'i1', number: 'INV-1', subtotal: 750, discountTotal: 50, ...invoice },
    };
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        {
          provide: ApiService,
          useValue: {
            get: (path: string) =>
              path === 'profile/me'
                ? EMPTY
                : path in answers
                  ? of(answers[path])
                  : throwError(() => new Error('404')),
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
    const fixture = TestBed.createComponent(OrderDetail);
    fixture.componentRef.setInput('id', order.id);
    await fixture.whenStable();
    const text: string = fixture.nativeElement.textContent;
    return { cancel: text.includes('Cancel order'), paid: text.includes('This order is paid') };
  };
  const notes = (...net: number[]) =>
    net.map((netAmount) => ({ netAmount })) as InvoiceDetails['creditNotes'];
  const manager = ['orders.read', 'orders.write', 'invoices.read'];

  it.each([
    ['an order without an invoice', null, { cancel: true, paid: false }],
    ['a paid order', { creditNotes: [] }, { cancel: false, paid: true }],
    ['a partly credited one', { creditNotes: notes(500) }, { cancel: false, paid: true }],
    [
      'a fully credited one',
      { creditNotes: notes(66.67, 66.67, 66.66, 500) },
      { cancel: true, paid: false },
    ],
  ])('shows a manager the right choice on %s', async (_, invoice, expected) => {
    expect(await render(invoice, manager)).toEqual(expected);
  });

  it('says nothing about cancelling to users who cannot cancel', async () => {
    expect(await render({ creditNotes: [] }, ['orders.read', 'invoices.read'])).toEqual({
      cancel: false,
      paid: false,
    });
  });
});

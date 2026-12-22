import { TestBed } from '@angular/core/testing';
import { POLYMORPHEUS_CONTEXT } from '@taiga-ui/polymorpheus';
import { of, throwError } from 'rxjs';
import { InvoiceService } from '../data/invoice.service';
import { PaymentDialog } from './payment-dialog';

describe('PaymentDialog', () => {
  const recordPayment = vi.fn();
  const completeWith = vi.fn();

  const setup = () => {
    recordPayment.mockReset();
    completeWith.mockReset();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: POLYMORPHEUS_CONTEXT,
          useValue: { data: { id: 'i1', balance: 840, invoiceDate: '2026-12-01' }, completeWith },
        },
        { provide: InvoiceService, useValue: { recordPayment } },
      ],
    }).overrideComponent(PaymentDialog, { set: { template: '', imports: [] } });
    return TestBed.createComponent(PaymentDialog).componentInstance;
  };

  it('offers the whole balance, and no more than that', () => {
    const dialog = setup();
    expect(dialog['form'].controls.amount.value).toBe(840);

    for (const amount of [840.01, 0]) {
      dialog['form'].patchValue({ amount });
      dialog['submit']();
    }
    expect(recordPayment).not.toHaveBeenCalled();
  });

  it('records a part of it and closes with the updated invoice', () => {
    const dialog = setup();
    const updated = { id: 'i1', balance: 540 };
    recordPayment.mockReturnValue(of(updated));
    dialog['form'].patchValue({ amount: 300, paymentDate: '2026-12-05', reference: '  ' });
    dialog['submit']();

    expect(recordPayment).toHaveBeenCalledExactlyOnceWith('i1', {
      amount: 300,
      method: 'Cash',
      paymentDate: '2026-12-05',
      reference: null,
    });
    expect(completeWith).toHaveBeenCalledExactlyOnceWith(updated);
  });

  it('keeps the dialog open with the reason when someone else paid meanwhile', () => {
    const dialog = setup();
    const message = 'Only 100.00 is still due.';
    recordPayment.mockReturnValue(
      throwError(() => ({ message, errors: [{ field: 'amount', message }] })),
    );
    dialog['submit']();

    expect(completeWith).not.toHaveBeenCalled();
    expect(dialog['form'].controls.amount.errors?.['server']).toBe(message);
    expect(dialog['saving']()).toBe(false);
  });
});

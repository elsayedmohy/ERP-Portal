import { TestBed } from '@angular/core/testing';
import { FormArray, FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { AlertService } from '@core/services/alert.service';
import { EntityFormState } from '@shared/forms/entity-form';
import { ProductOption } from '../../products/data/models';
import { InvoiceService } from '../data/invoice.service';
import { InvoiceDetails, InvoiceRequest } from '../data/models';
import { InvoiceForm } from './invoice-form';

describe('InvoiceForm', () => {
  const line = {
    id: 'l1',
    productId: 'chair',
    description: 'Chair, blue',
    quantity: 2,
    unitPrice: 80,
    discount: 10,
    taxRate: 14,
  };
  const chair: ProductOption = { id: 'chair', name: 'Chair', sku: 'C-1', unitPrice: 100 };

  const open = (invoice?: Partial<InvoiceDetails>) => {
    const sent: InvoiceRequest[] = [];
    const save = (request: InvoiceRequest) => {
      sent.push(request);
      return of({ id: 'i1' });
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: {} },
        { provide: AlertService, useValue: { success: () => undefined } },
        { provide: Router, useValue: { navigate: () => undefined } },
        {
          provide: InvoiceService,
          useValue: {
            getById: () => of(invoice),
            create: save,
            update: (_: string, request: InvoiceRequest) => save(request),
          },
        },
      ],
    }).overrideComponent(InvoiceForm, { set: { template: '', imports: [] } });
    const fixture = TestBed.createComponent(InvoiceForm);
    if (invoice) fixture.componentRef.setInput('id', 'i1');
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as {
      form: FormGroup;
      lines: FormArray<FormGroup>;
      state: EntityFormState;
      subtotal: () => number;
      onProduct(line: FormGroup, product: ProductOption): void;
    };
    return { page, sent };
  };

  it('leaves the due date and tax rate to the API when they are not given', () => {
    const { page, sent } = open();
    page.form.patchValue({ showroomId: 's1', invoiceDate: '2026-12-22' });
    page.lines.at(0).patchValue({ description: ' Repair ', quantity: 1, unitPrice: 50 });
    page.state.submit();

    expect(sent).toEqual([
      {
        showroomId: 's1',
        invoiceDate: '2026-12-22',
        dueDate: null,
        lines: [
          {
            productId: null,
            description: 'Repair',
            quantity: 1,
            unitPrice: 50,
            discount: 0,
            taxRate: null,
          },
        ],
      },
    ]);
  });

  it('loads every line of a draft, and does not reset an edited price when its product loads', () => {
    const { page } = open({
      status: 'Draft',
      orderId: null,
      showroomId: 's1',
      invoiceDate: '2026-12-01',
      dueDate: '2026-12-31',
      lines: [line, { ...line, id: 'l2' }] as InvoiceDetails['lines'],
    });
    expect(page.lines.length).toBe(2);
    expect(page.subtotal()).toBe(300);

    page.onProduct(page.lines.at(0), chair);
    expect(page.lines.at(0).value.unitPrice).toBe(80);

    page.onProduct(page.lines.at(0), { ...chair, id: 'table', name: 'Table', unitPrice: 900 });
    expect(page.lines.at(0).value).toMatchObject({ description: 'Table', unitPrice: 900 });
  });

  it('refuses an issued invoice', () => {
    const { page } = open({ status: 'Issued', orderId: null, lines: [] });
    expect(page.state.loadError()).toContain('Only draft invoices');
  });
});

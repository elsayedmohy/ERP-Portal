import { TestBed } from '@angular/core/testing';
import { FormArray, FormGroup } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { EMPTY, of } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { AlertService } from '@core/services/alert.service';
import { ProductOption } from '../../products/data/models';
import { OrderForm } from './order-form';

describe('OrderForm', () => {
  it('keeps what was entered when a product is picked, and prices the line', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AlertService, useValue: {} },
        {
          provide: ApiService,
          useValue: { get: (path: string) => (path === 'warehouses' ? of({ items: [] }) : EMPTY) },
        },
      ],
    }).overrideComponent(OrderForm, { set: { template: '', imports: [] } });
    const fixture = TestBed.createComponent(OrderForm);
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as {
      form: FormGroup;
      total: () => number;
      onProduct(product: ProductOption): void;
    };

    const showroom = page.form.controls['showroomId'];
    const line = (page.form.controls['lines'] as FormArray).at(0);

    showroom.setValue('showroom');
    line.setValue({ productId: 'chair', quantity: 2, discount: 10 });
    page.onProduct({ id: 'chair', name: 'Chair', sku: 'C-1', unitPrice: 100 });
    fixture.detectChanges();

    expect(showroom.value).toBe('showroom');
    expect((page.form.controls['lines'] as FormArray).at(0).value.productId).toBe('chair');
    expect(page.total()).toBe(190);
  });
});

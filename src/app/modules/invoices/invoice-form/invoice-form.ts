import { Component, inject, input, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable, map, startWith } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { RemoteSelect } from '@shared/components/remote-select/remote-select';
import { entityForm } from '@shared/forms/entity-form';
import { FieldError } from '@shared/forms/field-error';
import { minItems, requiredNumber, requiredText } from '@shared/forms/form-utils';
import { todayDateOnly } from '@shared/utils/format';
import { UI } from '@shared/ui';
import { PageQuery, PagedResult } from '../../models';
import { ProductOption } from '../../products/data/models';
import { ProductsService } from '../../products/data/products.service';
import { Showroom } from '../../showrooms/data/models';
import { ShowroomsService } from '../../showrooms/data/showrooms.service';
import { InvoiceService } from '../data/invoice.service';
import { InvoiceDetails, InvoiceLineRequest, InvoiceRequest } from '../data/models';

function lineForm(line?: InvoiceLineRequest) {
  const form = new FormGroup({
    productId: new FormControl<string | null>(null),
    description: requiredText(200),
    quantity: requiredNumber(
      1,
      Validators.min(1),
      Validators.max(1_000_000),
      Validators.pattern(/^\d+$/),
    ),
    unitPrice: requiredNumber(0, Validators.min(0.01), Validators.max(1_000_000_000)),
    discount: requiredNumber(0, Validators.min(0)),
    taxRate: new FormControl<number | null>(null, [Validators.min(0), Validators.max(100)]),
  });
  if (line) form.patchValue(line);
  return form;
}

type LineForm = ReturnType<typeof lineForm>;

@Component({
  selector: 'app-invoice-form',
  imports: [...UI, PageHeader, PageLoader, ErrorState, FieldError, RemoteSelect],
  templateUrl: './invoice-form.html',
  styles: `
    .line {
      display: grid;
      grid-template-columns: minmax(12rem, 3fr) repeat(4, minmax(6rem, 1fr)) auto;
      gap: 0.75rem;
      align-items: start;
      margin-block-end: 1rem;

      @media (max-width: 1024px) {
        grid-template-columns: 1fr 1fr;
      }
    }
    .line__text {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .subtotal {
      margin: 1rem 0 0;
      text-align: end;
    }
  `,
})
export class InvoiceForm {
  private readonly service = inject(InvoiceService);
  private readonly showroomsService = inject(ShowroomsService);
  private readonly productsService = inject(ProductsService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  readonly id = input<string>();

  /** Accountants write invoices without access to the catalog: they type the description. */
  protected readonly canPickProducts = inject(PermissionService).has('products.read');
  protected readonly subtotal = signal(0);

  protected readonly searchShowroom = (query: PageQuery) => this.showroomsService.list(query);
  protected readonly getShowroom = (id: string) => this.showroomsService.getById(id);
  protected readonly showroomLabel = (showroom: Showroom): string => showroom.name;
  protected readonly searchProduct = (query: PageQuery): Observable<PagedResult<ProductOption>> =>
    this.productsService.list(query);
  protected readonly getProduct = (id: string): Observable<ProductOption> =>
    this.productsService.getById(id);
  protected readonly productLabel = (product: ProductOption): string =>
    `${product.name} · ${product.sku}`;

  protected readonly lines = new FormArray<LineForm>([lineForm()], [minItems(1)]);
  protected readonly form = new FormGroup({
    showroomId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    invoiceDate: new FormControl(todayDateOnly(), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    dueDate: new FormControl('', { nonNullable: true }),
    lines: this.lines,
  });

  /** The product each line was last filled from, so reopening the list never undoes an edited price. */
  private readonly filledFrom = new WeakMap<LineForm, string | null>();

  protected readonly state = entityForm({
    form: this.form,
    id: this.id,
    load: (id) => this.service.getById(id).pipe(map((invoice) => this.fillLines(invoice))),
    toPayload: (value): InvoiceRequest => ({
      showroomId: value.showroomId,
      invoiceDate: value.invoiceDate,
      dueDate: value.dueDate || null,
      lines: value.lines.map((line) => ({
        ...line,
        productId: line.productId || null,
        description: line.description.trim(),
      })),
    }),
    create: (payload) => this.service.create(payload),
    update: (id, payload) => this.service.update(id, payload),
    onSaved: (invoice, { created }) => {
      this.alert.success(created ? 'Draft created.' : 'Draft updated.');
      void this.router.navigate(['/invoices', invoice.id]);
    },
  });

  constructor() {
    this.form.valueChanges.pipe(startWith(null)).subscribe(() => {
      const lines = this.lines.getRawValue();
      this.subtotal.set(lines.reduce((sum, l) => sum + l.quantity * l.unitPrice - l.discount, 0));
    });
  }

  protected addLine(): void {
    this.lines.push(lineForm());
  }

  protected onProduct(line: LineForm, product: ProductOption): void {
    if (this.filledFrom.get(line) === product.id) return;
    this.filledFrom.set(line, product.id);
    line.patchValue({ description: product.name, unitPrice: product.unitPrice });
  }

  private fillLines(invoice: InvoiceDetails): InvoiceDetails {
    if (invoice.status !== 'Draft' || invoice.orderId) {
      throw new Error('Only draft invoices that did not come from an order can be edited.');
    }

    this.lines.clear();
    for (const line of invoice.lines) {
      const form = lineForm(line);
      this.filledFrom.set(form, line.productId);
      this.lines.push(form);
    }
    return invoice;
  }
}

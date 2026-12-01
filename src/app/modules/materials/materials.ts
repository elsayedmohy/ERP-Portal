import { Component, inject, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { catchError, of } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { requiredText } from '@shared/forms/form-utils';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { UI } from '@shared/ui';
import { Material, MaterialsService } from './data/materials.service';

@Component({
  selector: 'app-materials',
  imports: [...UI, PageHeader, EmptyState, ErrorState, PageLoader, HasPermissionDirective],
  template: `
    <div class="page">
      <app-page-header
        heading="Materials"
        subtitle="Materials used on products"
        [breadcrumbs]="[{ label: 'Inventory' }, { label: 'Materials' }]"
      >
        <button
          *hasPermission="'products.write'"
          tuiButton
          size="m"
          iconStart="@tui.plus"
          type="button"
          (click)="openNew()"
        >
          New material
        </button>
      </app-page-header>

      @if (loading()) {
        <page-loader />
      } @else if (error()) {
        <app-error-state [message]="error()!" (retry)="load()" />
      } @else if (materials().length === 0) {
        <app-empty-state icon="@tui.box" heading="No materials yet" message="Create a material to assign it to products.">
          <button *hasPermission="'products.write'" tuiButton size="s" iconStart="@tui.plus" type="button" (click)="openNew()">New material</button>
        </app-empty-state>
      } @else {
        <div class="table-wrap">
          <table tuiTable size="m" class="table">
            <thead><tr><th tuiTh>Name</th><th tuiTh class="actions-col"></th></tr></thead>
            <tbody tuiTbody>
              @for (m of materials(); track m.id) {
                <tr>
                  <td tuiTd><strong>{{ m.name }}</strong></td>
                  <td tuiTd class="actions-col">
                    <div class="row-actions">
                      <button *hasPermission="'products.write'" tuiIconButton appearance="flat-grayscale" size="xs" iconStart="@tui.pencil" type="button" (click)="edit(m)">Edit</button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <ng-template let-observer [tuiDialogOptions]="{ size: 's', label: editId() ? 'Edit material' : 'New material' }" [(tuiDialog)]="dialogOpen">
        <form tuiForm="m" [formGroup]="form" (ngSubmit)="save()">
          @if (formError()) {
            <div tuiNotification appearance="negative" size="s">{{ formError() }}</div>
          }
          <tui-textfield>
            <label tuiLabel>Name</label>
            <input formControlName="name" tuiInput placeholder="Steel" maxlength="100" />
          </tui-textfield>
          <footer>
            <button tuiButton appearance="secondary" size="m" type="button" (click)="observer.complete()">Cancel</button>
            <button tuiButton size="m" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : editId() ? 'Update' : 'Save' }}</button>
          </footer>
        </form>
      </ng-template>
    </div>
  `,
})
export class Materials {
  private readonly service = inject(MaterialsService);
  private readonly alert = inject(AlertService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly materials = signal<Material[]>([]);
  protected readonly dialogOpen = signal(false);
  protected readonly editId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = new FormGroup({ name: requiredText(100) });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.list().pipe(catchError((e) => { this.error.set(toApiErrorResponse(e).message); return of([] as Material[]); })).subscribe((items) => {
      this.materials.set(items);
      this.loading.set(false);
    });
  }

  protected openNew(): void {
    this.editId.set(null);
    this.form.reset({ name: '' });
    this.formError.set(null);
    this.dialogOpen.set(true);
  }

  protected edit(m: Material): void {
    this.editId.set(m.id);
    this.form.reset({ name: m.name });
    this.formError.set(null);
    this.dialogOpen.set(true);
  }

  protected save(): void {
    if (this.saving() || this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true);
    this.formError.set(null);
    const payload = { name: this.form.controls.name.value.trim() };
    const req = this.editId() ? this.service.update(this.editId()!, payload) : this.service.create(payload);
    req.subscribe({
      next: () => {
        this.saving.set(false);
        this.dialogOpen.set(false);
        this.alert.success(this.editId() ? 'Material updated.' : 'Material created.');
        this.load();
      },
      error: (e) => {
        this.saving.set(false);
        this.formError.set(toApiErrorResponse(e).message);
      },
    });
  }
}

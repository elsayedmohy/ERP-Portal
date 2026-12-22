import { Component, inject } from '@angular/core';
import { TuiDialogContext } from '@taiga-ui/core';
import { injectContext } from '@taiga-ui/polymorpheus';
import { FieldError } from '@shared/forms/field-error';
import { requiredText } from '@shared/forms/form-utils';
import { UI } from '@shared/ui';

export interface ReasonDialogData {
  message: string;
  confirmLabel: string;
  /** 'Reason' when left out. */
  fieldLabel?: string;
}

@Component({
  selector: 'app-reason-dialog',
  imports: [...UI, FieldError],
  template: `
    <p>{{ context.data.message }}</p>

    <div class="field">
      <tui-textfield>
        <label tuiLabel>{{ context.data.fieldLabel ?? 'Reason' }}</label>
        <textarea tuiTextarea [formControl]="reason" maxlength="500" [rows]="3"></textarea>
      </tui-textfield>
      <app-field-error [control]="reason" />
    </div>

    <footer>
      <button tuiButton appearance="secondary" size="m" type="button" (click)="cancel()">
        Back
      </button>
      <button tuiButton appearance="primary-destructive" size="m" type="button" (click)="confirm()">
        {{ context.data.confirmLabel }}
      </button>
    </footer>
  `,
  styles: `
    .field {
      margin-top: 1rem;
    }
    footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-top: 1.5rem;
    }
  `,
})
export class ReasonDialog {
  protected readonly context = injectContext<TuiDialogContext<string, ReasonDialogData>>();
  protected readonly reason = requiredText(500);

  protected confirm(): void {
    if (this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }

    this.context.completeWith(this.reason.value.trim());
  }

  protected cancel(): void {
    this.context.$implicit.complete();
  }
}

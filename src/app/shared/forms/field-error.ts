import { Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { TuiError } from '@taiga-ui/core';
import { switchMap } from 'rxjs';
import { errorMessage } from './form-utils';

@Component({
  selector: 'app-field-error',
  imports: [TuiError],
  // Read out when the message appears.
  host: { 'aria-live': 'polite' },
  template: `<tui-error class="my-2" [error]="message()" />`,
})
export class FieldError {
  readonly control = input.required<AbstractControl>();

  /** Form state is not a signal: without this the message is drawn once and never again. */
  private readonly changed = toSignal(
    toObservable(this.control).pipe(switchMap((control) => control.events)),
  );
  protected readonly message = computed(() => {
    this.changed();
    return errorMessage(this.control());
  });
}

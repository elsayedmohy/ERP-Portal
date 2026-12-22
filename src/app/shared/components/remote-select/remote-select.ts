import { Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { Observable, catchError, debounceTime, filter, of, startWith, switchMap } from 'rxjs';
import { lookup } from '../../data/lookup';
import { UI } from '../../ui';
import { PagedResult } from '../../../modules/models';

const PAGE_SIZE = 20;

/**
 * Picks one record by id, searching on the server, for lists too long to load whole.
 * Enter only picks here: it never sends the form around it.
 */
@Component({
  selector: 'app-remote-select',
  imports: [...UI],
  template: `
    <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="stringify">
      @if (label()) {
        <label tuiLabel>{{ label() }}</label>
      }
      <input
        tuiComboBox
        [formControl]="control()"
        [placeholder]="placeholder()"
        [matcher]="matcher"
        (focus)="term.set('')"
        (input)="onInput($any($event.target).value)"
        (keydown.enter)="$event.preventDefault()"
      />
      <tui-data-list
        *tuiDropdown
        [emptyContent]="failed() ? 'Could not load the list' : 'Nothing found'"
      >
        @for (item of items(); track item.id) {
          <button tuiOption type="button" [value]="item.id">{{ format()(item) }}</button>
        }
        @if (hasMore()) {
          <small class="more muted">Showing the first {{ items().length }}. Type to search.</small>
        }
      </tui-data-list>
    </tui-textfield>
  `,
  styles: `
    :host {
      display: block;
    }
    .more {
      padding: 0.5rem 0.625rem;
    }
  `,
})
export class RemoteSelect<T extends { id: string }> {
  readonly control = input.required<FormControl<string | null> | FormControl<string>>();
  readonly search =
    input.required<
      (query: { page: number; pageSize: number; search?: string }) => Observable<PagedResult<T>>
    >();
  readonly getById = input.required<(id: string) => Observable<T>>();
  readonly format = input.required<(item: T) => string>();
  readonly label = input('');
  readonly placeholder = input('');
  /** The full record behind the current value, once known. */
  readonly picked = output<T>();

  /** Null until the first focus, so a form with many lines does not load the same list for each. */
  protected readonly term = signal<string | null>(null);
  protected readonly failed = signal(false);

  private readonly result = toSignal(
    toObservable(this.term).pipe(
      filter((term) => term !== null),
      debounceTime(300),
      switchMap((term) => {
        this.failed.set(false);
        return this.search()({
          page: 1,
          pageSize: PAGE_SIZE,
          search: term.trim() || undefined,
        }).pipe(
          catchError(() => {
            this.failed.set(true);
            return of(null);
          }),
        );
      }),
    ),
    { initialValue: null },
  );
  protected readonly items = computed(() => this.result()?.items ?? []);
  protected readonly hasMore = computed(() => (this.result()?.total ?? 0) > this.items().length);

  private readonly value = toSignal(
    toObservable(this.control).pipe(
      switchMap((control) =>
        (control.valueChanges as Observable<string | null>).pipe(startWith(control.value)),
      ),
    ),
    { initialValue: null },
  );
  private readonly seen = signal<ReadonlyMap<string, T>>(new Map());
  private readonly missing = computed(() => {
    const id = this.value();
    return id && !this.seen().has(id) ? [id] : [];
  });
  private readonly fetched = lookup(this.missing, (id) => this.getById()(id));
  private readonly current = computed(() => {
    const id = this.value();
    return id ? (this.seen().get(id) ?? this.fetched().get(id) ?? null) : null;
  });

  constructor() {
    effect(() => {
      const items = this.items();
      if (!items.length) return;
      this.seen.update(
        (map) => new Map([...map, ...items.map((item) => [item.id, item] as const)]),
      );
    });
    effect(() => {
      const item = this.current();
      if (item) untracked(() => this.picked.emit(item));
    });
  }

  protected readonly stringify = (id: string | null): string => {
    const item = id ? (this.seen().get(id) ?? this.fetched().get(id)) : null;
    return item ? this.format()(item) : '';
  };

  /** Two records can share a label: keep the picked one rather than jump to the first match. */
  protected readonly matcher = (
    id: string,
    text: string,
    stringify: (id: string) => string,
  ): boolean => {
    const value = this.control().value;
    return stringify(id) === text && (!value || stringify(value) !== text || id === value);
  };

  protected onInput(text: string): void {
    // Picking an option also writes its label into the field; that is not a search.
    this.term.set(this.items().some((item) => this.format()(item) === text) ? '' : text);
  }
}

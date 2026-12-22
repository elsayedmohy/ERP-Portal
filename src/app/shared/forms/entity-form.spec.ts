import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';
import { entityForm } from './entity-form';
import { requiredText } from './form-utils';

describe('entityForm in a dialog', () => {
  it('reloads a record reopened after closing, and drops a load that finishes late', () => {
    const loads: Subject<{ name: string }>[] = [];
    const id = signal<string | undefined>(undefined);
    const form = new FormGroup({ name: requiredText(100) });
    const state = TestBed.runInInjectionContext(() =>
      entityForm({
        form,
        id,
        load: () => {
          const load = new Subject<{ name: string }>();
          loads.push(load);
          return load;
        },
        create: () => new Subject<{ name: string }>(),
        update: () => new Subject<{ name: string }>(),
        onSaved: () => undefined,
      }),
    );
    const open = (value: string | undefined): void => {
      id.set(value);
      if (!value) state.reset();
      TestBed.tick();
    };

    open('a');
    loads[0].next({ name: 'Chairs' });
    form.setValue({ name: 'unsaved text' });
    open(undefined);
    expect(form.value.name).toBe('');

    open('a');
    expect(loads.length).toBe(2);
    open(undefined);
    loads[1].next({ name: 'late' });
    expect(form.value.name).toBe('');
    expect(state.loading()).toBe(false);
  });
});

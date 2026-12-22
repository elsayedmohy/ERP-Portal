import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { FieldError } from './field-error';
import { applyServerErrors } from './form-utils';

describe('FieldError', () => {
  it('follows the field: touched, answered by the server, then edited', async () => {
    const email = new FormControl('', { nonNullable: true, validators: [Validators.required] });
    const form = new FormGroup({ email });
    const fixture = TestBed.createComponent(FieldError);
    fixture.componentRef.setInput('control', email);
    const text = async () => {
      await fixture.whenStable();
      return fixture.nativeElement.textContent.trim();
    };
    expect(await text()).toBe('');

    form.markAllAsTouched();
    expect(await text()).toBe('This field is required.');

    email.setValue('a@b.c');
    expect(await text()).toBe('');

    applyServerErrors(form, { message: 'x', errors: [{ field: 'email', message: 'Taken.' }] });
    expect(await text()).toBe('Taken.');
  });
});

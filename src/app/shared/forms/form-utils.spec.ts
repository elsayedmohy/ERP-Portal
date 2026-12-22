import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { applyServerErrors, clearServerErrors } from './form-utils';

describe('server errors on a form', () => {
  const build = () => ({
    invoiceDate: new FormControl('2026-12-22'),
    dueDate: new FormControl('2026-12-01', Validators.required),
    lines: new FormArray([
      new FormGroup({ netAmount: new FormControl(1) }),
      new FormGroup({ netAmount: new FormControl(2) }),
    ]),
  });
  const fail = (field: string, message: string) => ({
    message,
    errors: [{ field, message }],
  });

  it('puts an error on the field of the right line, in either casing', () => {
    const controls = build();
    const form = new FormGroup(controls);

    expect(applyServerErrors(form, fail('Lines[1].NetAmount', 'Only 1.00 left.'))).toBeNull();
    expect(controls.lines.at(1).controls.netAmount.errors).toEqual({ server: 'Only 1.00 left.' });
    expect(controls.lines.at(0).valid).toBe(true);
  });

  it('returns the message when the field is not on the form', () => {
    const form = new FormGroup(build());
    for (const field of ['lines[5].netAmount', 'lines[0].other', 'dueDate.year', 'nope']) {
      expect(applyServerErrors(form, fail(field, 'Problem.'))).toBe('Problem.');
    }
  });

  it('unblocks the form on the next submit, and keeps real validation errors', () => {
    const controls = build();
    const form = new FormGroup(controls);
    applyServerErrors(form, fail('dueDate', 'Before the invoice date.'));
    applyServerErrors(form, fail('lines', 'Products not found.'));

    controls.invoiceDate.setValue('2026-11-01');
    expect(form.valid).toBe(false);

    clearServerErrors(form);
    expect(form.valid).toBe(true);

    controls.dueDate.setValue('');
    clearServerErrors(form);
    expect(controls.dueDate.errors).toEqual({ required: true });
  });
});

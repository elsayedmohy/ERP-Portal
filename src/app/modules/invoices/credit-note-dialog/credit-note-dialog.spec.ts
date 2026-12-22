import { TestBed } from '@angular/core/testing';
import { FormArray, FormGroup } from '@angular/forms';
import { POLYMORPHEUS_CONTEXT } from '@taiga-ui/polymorpheus';
import { throwError } from 'rxjs';
import { InvoiceService } from '../data/invoice.service';
import { CreditNoteRequest } from '../data/models';
import { CreditNoteDialog } from './credit-note-dialog';

describe('CreditNoteDialog', () => {
  it('sends only the filled lines, and shows an error on the line it belongs to', () => {
    const sent: CreditNoteRequest[] = [];
    TestBed.configureTestingModule({
      providers: [
        {
          provide: POLYMORPHEUS_CONTEXT,
          useValue: {
            data: {
              id: 'i1',
              lines: ['a', 'b', 'c'].map((id) => ({ id, lineNet: 100 })),
            },
          },
        },
        {
          provide: InvoiceService,
          useValue: {
            issueCreditNote: (_: string, request: CreditNoteRequest) => {
              sent.push(request);
              const message = 'Only 20.00 of this line can still be credited.';
              return throwError(() => ({
                message,
                errors: [{ field: 'lines[1].netAmount', message }],
              }));
            },
          },
        },
      ],
    }).overrideComponent(CreditNoteDialog, { set: { template: '', imports: [] } });
    const dialog = TestBed.createComponent(CreditNoteDialog).componentInstance as unknown as {
      form: FormGroup;
      lines: FormArray<FormGroup>;
      submit(): void;
    };

    dialog.form.patchValue({ reason: ' Scratched ' });
    dialog.submit();
    expect(sent).toEqual([]);

    // The first line is skipped, so the API's line 1 is the form's line 2.
    dialog.lines.patchValue([{}, { netAmount: 10 }, { netAmount: 50 }]);
    dialog.submit();

    expect(sent).toEqual([
      {
        reason: 'Scratched',
        lines: [
          { invoiceLineId: 'b', netAmount: 10 },
          { invoiceLineId: 'c', netAmount: 50 },
        ],
      },
    ]);
    expect(dialog.lines.at(1).valid).toBe(true);
    expect(dialog.lines.at(2).controls['netAmount'].errors?.['server']).toContain('Only 20.00');
  });
});

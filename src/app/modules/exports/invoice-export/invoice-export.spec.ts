import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { appConfig } from '../../../app.config';
import { ExportsService } from '../data/exports.service';
import { ExportJob } from '../data/models';
import { InvoiceExport } from './invoice-export';

const job: ExportJob = {
  id: 'x1',
  year: 2026,
  status: 'Pending',
  createdAt: '2026-12-01T10:00:00Z',
  completedAt: null,
  rowCount: null,
  fileSize: null,
  error: null,
};

describe('InvoiceExport', () => {
  const getById = vi.fn();

  const start = () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        { provide: ExportsService, useValue: { startInvoices: () => of(job), getById } },
      ],
    });
    const fixture = TestBed.createComponent(InvoiceExport);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const button = (label: string) =>
      [...page.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
    vi.useFakeTimers();
    button('Start export')!.click();
    fixture.detectChanges();
    const wait = (ms: number) => {
      vi.advanceTimersByTime(ms);
      fixture.detectChanges();
    };
    return { fixture, page, button, wait };
  };

  beforeEach(() => getById.mockReset());
  afterEach(() => vi.useRealTimers());

  it('checks until the file is ready, past a failed check, and then stops', () => {
    getById
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValueOnce(of({ ...job, status: 'Running' }))
      .mockReturnValue(of({ ...job, status: 'Completed', rowCount: 1234, fileSize: 2_100_000 }));
    const { page, button, wait } = start();

    expect(button('Exporting…')!.hasAttribute('disabled')).toBe(true);
    wait(4_000);
    expect(page.textContent).toContain('Running');
    expect(button('Download Excel file')).toBeUndefined();

    wait(2_000);
    expect(page.textContent).toContain('1,234');
    expect(page.textContent).toContain('2,051 KB');
    expect(button('Download Excel file')).toBeDefined();
    expect(button('Start export')).toBeDefined();

    wait(10_000);
    expect(getById).toHaveBeenCalledTimes(3);
  });

  it('shows why an export failed and lets the user start again', () => {
    getById.mockReturnValue(of({ ...job, status: 'Failed', error: 'The export failed.' }));
    const { page, button, wait } = start();
    wait(2_000);
    expect(page.textContent).toContain('The export failed.');
    expect(button('Download Excel file')).toBeUndefined();
    expect(button('Start export')!.hasAttribute('disabled')).toBe(false);
  });

  it('stops checking when the user leaves', () => {
    getById.mockReturnValue(of(job));
    const { fixture } = start();
    fixture.destroy();
    vi.advanceTimersByTime(10_000);
    expect(getById).not.toHaveBeenCalled();
  });
});

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PageHeader } from './page-header';

describe('PageHeader', () => {
  it('names the browser tab after the page, also when the name arrives later', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(PageHeader);
    fixture.componentRef.setInput('heading', 'Invoice');
    fixture.detectChanges();
    expect(document.title).toBe('Invoice · ERP');

    fixture.componentRef.setInput('heading', 'INV-2026-000001');
    fixture.detectChanges();
    expect(document.title).toBe('INV-2026-000001 · ERP');
  });
});

import { Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { appConfig } from '../../app.config';
import { Dashboard } from './dashboard';
import { DashboardService } from './data/dashboard.service';
import { DashboardData } from './data/models';

const empty: DashboardData = {
  generatedAt: '2026-12-22T10:00:00Z',
  from: '2026-01-01',
  to: '2026-12-22',
  monthlySales: Array.from({ length: 12 }, (_, i) => ({ year: 2026, month: i + 1, netSales: 0 })),
  topProducts: [],
  topShowrooms: [],
  overdue: { count: 0, amount: 0 },
  belowReorderLevel: { count: 0, items: [] },
};

describe('Dashboard', () => {
  const render = (answer: Observable<DashboardData>, providers: Provider[] = []): HTMLElement => {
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
        { provide: DashboardService, useValue: { get: () => answer } },
        ...providers,
      ],
    });
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    return fixture.nativeElement;
  };

  it('draws a credited month below zero and subtracts it from the total', () => {
    const monthlySales = empty.monthlySales.map((m) => ({
      ...m,
      netSales: m.month === 1 ? 3000 : m.month === 2 ? -1000 : 0,
    }));
    const page = render(
      of({
        ...empty,
        monthlySales,
        topProducts: [
          { productId: 'p1', name: 'Oak table', sku: 'OAK', netSales: 3000 },
          { productId: 'p2', name: 'Pine chair', sku: 'PINE', netSales: -1000 },
        ],
      }),
    );

    expect(page.querySelector('.figure')?.textContent).toMatch(/EGP\s2,000\.00/);
    const [january, february] = [...page.querySelectorAll<HTMLElement>('.column')];
    // The axis runs from 3,000 to -1,000, so zero is three quarters of the way down.
    expect([january.style.top, january.style.height]).toEqual(['0%', '75%']);
    expect([february.style.top, february.style.height]).toEqual(['75%', '25%']);
    expect([...page.querySelectorAll<HTMLElement>('.bar')].map((b) => b.style.inlineSize)).toEqual([
      '100%',
      '0%',
    ]);
  });

  it('marks only the current month as unfinished', () => {
    const monthlySales = empty.monthlySales.map((m) => ({ ...m, netSales: m.month * 1000 }));
    const page = render(of({ ...empty, monthlySales }));

    expect([...page.querySelectorAll('dt')].map((e) => e.textContent)).toEqual([
      'Nov 2026',
      'Dec 2026 so far',
    ]);
    expect(page.querySelectorAll('.column_current').length).toBe(1);
    expect(page.querySelector('tbody tr:last-child')?.textContent).toContain('Dec 2026 so far');
  });

  it('links to records only for users who may open them', () => {
    const answer = of({
      ...empty,
      topProducts: [{ productId: 'p1', name: 'Oak table', sku: 'OAK', netSales: 3000 }],
      topShowrooms: [{ showroomId: 's1', name: 'Lotus', netSales: 3000 }],
      overdue: { count: 2, amount: 500 },
      belowReorderLevel: { count: 1, items: [] },
    });
    const links = (page: HTMLElement) =>
      [...page.querySelectorAll('a')].map((a) => a.getAttribute('href'));

    expect(links(render(answer))).toEqual([]);

    TestBed.resetTestingModule();
    const all = { has: () => true, hasAny: () => true };
    expect(links(render(answer, [{ provide: PermissionService, useValue: all }]))).toEqual([
      '/invoices?paymentStatus=Overdue',
      '/stock/low',
      '/products/p1',
      '/showrooms/s1',
    ]);
  });

  it('says so when there is nothing to show', () => {
    const page = render(of(empty));
    expect(page.textContent).toContain('Nothing was sold in this period.');
    expect(page.textContent).toContain('No invoice is past its due date.');
    expect(page.textContent).toContain('Every item is at or above its reorder level.');
  });

  it('shows why it could not load', () => {
    const page = render(throwError(() => ({ message: 'Server unavailable.' })));
    expect(page.textContent).toContain('Server unavailable.');
    expect(page.querySelector('.figure')).toBeNull();
  });
});

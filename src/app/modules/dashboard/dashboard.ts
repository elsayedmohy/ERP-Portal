import { Component, computed, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { DataTable } from '@shared/components/data-table/data-table';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { StatCard } from '@shared/components/stat-card/stat-card';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { UI } from '@shared/ui';
import { formatDateTime, formatMoney, formatNumber } from '@shared/utils/format';
import { Column } from '../models';
import { LowStockItem } from '../stock/data/models';
import { DashboardService } from './data/dashboard.service';
import { DashboardData } from './data/models';
import { MonthlySalesChart } from './monthly-sales/monthly-sales';
import { Ranking, RankingRow } from './ranking/ranking';

const SHORT = new Intl.NumberFormat('en-EG', { notation: 'compact', maximumFractionDigits: 2 });

@Component({
  selector: 'app-dashboard',
  imports: [
    ...UI,
    PageHeader,
    PageLoader,
    ErrorState,
    StatCard,
    DataTable,
    MonthlySalesChart,
    Ranking,
    HasPermissionDirective,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly service = inject(DashboardService);

  protected readonly data = signal<DashboardData | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly money = formatMoney;
  protected readonly count = formatNumber;
  /** From a million up, the short form fits a card; the full amount is its tooltip. */
  protected readonly amount = (value: number): string =>
    Math.abs(value) < 1_000_000 ? formatMoney(value) : `EGP ${SHORT.format(value)}`;

  protected readonly period = computed(() => {
    const data = this.data();
    return data
      ? `${data.from} to ${data.to} · Updated ${formatDateTime(data.generatedAt)}`
      : 'Sales, overdue invoices and stock';
  });
  protected readonly netSales = computed(
    () => this.data()?.monthlySales.reduce((sum, month) => sum + month.netSales, 0) ?? 0,
  );
  protected readonly products = computed<RankingRow[]>(() =>
    (this.data()?.topProducts ?? []).map((p) => ({ ...p, id: p.productId, note: p.sku })),
  );
  protected readonly showrooms = computed<RankingRow[]>(() =>
    (this.data()?.topShowrooms ?? []).map((s) => ({ ...s, id: s.showroomId })),
  );

  protected readonly stockColumns: Column<LowStockItem>[] = [
    { key: 'warehouseCode', label: 'Warehouse', type: 'mono' },
    { key: 'productName', label: 'Product', type: 'strong' },
    { key: 'sku', label: 'SKU', type: 'mono' },
    { key: 'available', label: 'Available', type: 'number' },
    { key: 'reorderLevel', label: 'Reorder level', type: 'number' },
    { key: 'shortage', label: 'Shortage', type: 'number' },
  ];

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service
      .get()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (data) => this.data.set(data),
        error: (e) => this.error.set(toApiErrorResponse(e).message),
      });
  }
}

import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { DataTable } from '@shared/components/data-table/data-table';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column } from '../../models';
import { StockReconciliation } from '../data/models';
import { StockService } from '../data/stock.service';

@Component({
  selector: 'app-reconciliation',
  imports: [...UI, DatePipe, PageHeader, DataTable, ErrorState, TableSkeleton],
  template: `
    <div class="page">
      <app-page-header
        heading="Stock reconciliation"
        subtitle="Balance vs ledger and reserved vs open orders"
        [breadcrumbs]="[{ label: 'Stock', link: '/stock/warehouses' }, { label: 'Reconciliation' }]"
      >
        <button tuiButton appearance="secondary" size="m" iconStart="@tui.rotate-cw" type="button" (click)="load()">
          Refresh
        </button>
      </app-page-header>
      @if (loading()) {
        <app-table-skeleton [columns]="balanceColumns" [rows]="5" />
      } @else if (error()) {
        <app-error-state [message]="error()!" (retry)="load()" />
      } @else if (report(); as item) {
        <div tuiNotification appearance="info" size="m" class="checked">
          Checked at {{ item.checkedAt | date: 'medium' }}
        </div>
        <header tuiHeader="h4"><h3 tuiTitle>Balance vs ledger</h3></header>
        <app-data-table
          [columns]="balanceColumns"
          [rows]="item.mismatches"
          [actions]="[]"
          [total]="item.mismatches.length"
          [pageSize]="item.mismatches.length || 1"
        />
        <header tuiHeader="h4"><h3 tuiTitle>Reserved vs open orders</h3></header>
        <app-data-table
          [columns]="reservationColumns"
          [rows]="item.reservationMismatches"
          [actions]="[]"
          [total]="item.reservationMismatches.length"
          [pageSize]="item.reservationMismatches.length || 1"
        />
      }
    </div>
  `,
  styles: `
    .checked { margin-bottom: 1.5rem; }
  `,
})
export class Reconciliation {
  private readonly service = inject(StockService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly report = signal<StockReconciliation | null>(null);
  protected readonly balanceColumns: Column[] = [
    { key: 'warehouseCode', label: 'Warehouse', type: 'mono' },
    { key: 'sku', label: 'SKU', type: 'mono' },
    { key: 'balance', label: 'Balance', type: 'number' },
    { key: 'ledgerTotal', label: 'Ledger total', type: 'number' },
    { key: 'difference', label: 'Difference', type: 'number' },
  ];
  protected readonly reservationColumns: Column[] = [
    { key: 'warehouseCode', label: 'Warehouse', type: 'mono' },
    { key: 'sku', label: 'SKU', type: 'mono' },
    { key: 'reserved', label: 'Reserved', type: 'number' },
    { key: 'openOrdersTotal', label: 'Open orders', type: 'number' },
    { key: 'difference', label: 'Difference', type: 'number' },
  ];

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.reconciliation().subscribe({
      next: (item) => {
        this.report.set(item);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set((e as { message?: string }).message ?? 'Could not load reconciliation.');
        this.loading.set(false);
      },
    });
  }
}

import { Component, computed, input } from '@angular/core';
import { UI } from '@shared/ui';

export interface RankingRow {
  id: string;
  name: string;
  note?: string;
  netSales: number;
}

/** Best sellers, longest bar first. */
@Component({
  selector: 'app-ranking',
  imports: [...UI],
  template: `
    @if (rows().length) {
      <ol>
        @for (row of rows(); track row.id) {
          <li>
            <span class="name">
              {{ row.name }}
              @if (row.note) {
                <small class="muted">{{ row.note }}</small>
              }
            </span>
            <span class="value">{{ row.netSales | money }}</span>
            <span class="bar" [style.inline-size.%]="width(row)"></span>
          </li>
        }
      </ol>
    } @else {
      <p class="muted">Nothing was sold in this period.</p>
    }
  `,
  styles: `
    ol {
      display: grid;
      gap: 0.75rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 0.25rem 1rem;
    }
    .name {
      overflow-wrap: anywhere;
    }
    small {
      display: block;
    }
    .value {
      font-variant-numeric: tabular-nums;
    }
    .bar {
      grid-column: 1 / -1;
      block-size: 0.5rem;
      border-radius: 0 4px 4px 0;
      background: var(--tui-background-accent-1);
    }
  `,
})
export class Ranking {
  readonly rows = input.required<readonly RankingRow[]>();

  private readonly highest = computed(() => Math.max(0, ...this.rows().map((r) => r.netSales)));

  /** A row credited more than it sold has no bar; its amount says so. */
  protected width(row: RankingRow): number {
    return this.highest() ? Math.max(0, (row.netSales / this.highest()) * 100) : 0;
  }
}

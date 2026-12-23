import { Component, computed, input } from '@angular/core';
import { UI } from '@shared/ui';

export interface RankingRow {
  id: string;
  name: string;
  note?: string;
  netSales: number;
  /** Left out when the user may not open the record. */
  link?: string;
}

/** Best sellers, longest bar first. The bar lies behind its row, so ten rows stay readable. */
@Component({
  selector: 'app-ranking',
  imports: [...UI],
  template: `
    @if (rows().length) {
      <ol>
        @for (row of rows(); track row.id) {
          <li>
            <span class="bar" [style.inline-size.%]="width(row)"></span>
            <span class="name">
              @if (row.link) {
                <a [routerLink]="row.link">{{ row.name }}</a>
              } @else {
                {{ row.name }}
              }
              @if (row.note) {
                <small>{{ row.note }}</small>
              }
            </span>
            <span class="value">{{ row.netSales | money }}</span>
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
      gap: 0.25rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      position: relative;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 1rem;
      min-block-size: 2.25rem;
      padding: 0.25rem 0.625rem;
      box-sizing: border-box;
      font: var(--tui-typography-body-s);
    }
    .bar {
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      border-radius: 8px;
      background: var(--tui-background-accent-1);
      opacity: 0.22;
    }
    li:has(a):hover .bar {
      opacity: 0.34;
    }
    .name {
      flex: 1 1 9rem;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    a {
      color: inherit;
      text-decoration: none;

      /* The whole row opens the record. */
      &::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: 8px;
      }
      &:hover {
        text-decoration: underline;
        text-underline-offset: 0.2em;
      }
      &:focus-visible {
        outline: none;
      }
      &:focus-visible::after {
        outline: 2px solid var(--tui-border-focus);
      }
    }
    small {
      display: inline-block;
      margin-inline-start: 0.375rem;
      color: var(--tui-text-secondary);
      font: var(--tui-typography-body-xs);
    }
    .name,
    .value {
      position: relative;
    }
    .name:has(a) {
      position: static;
    }
    .value {
      flex-shrink: 0;
      font-variant-numeric: tabular-nums;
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

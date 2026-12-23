import { Component, computed, input } from '@angular/core';
import { UI } from '@shared/ui';
import { formatMoney } from '@shared/utils/format';
import { MonthlySales } from '../data/models';
import { axisTicks } from './chart-axis';

const COMPACT = new Intl.NumberFormat('en-EG', { notation: 'compact', maximumFractionDigits: 2 });
const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });

export const monthName = ({ year, month }: MonthlySales): string =>
  `${MONTH.format(Date.UTC(year, month - 1))} ${year}`;

/** One column per month, and the same figures as a table for keyboard and screen reader users. */
@Component({
  selector: 'app-monthly-sales',
  imports: [...UI],
  template: `
    @if (ticks().length === 1) {
      <p class="muted">Nothing was sold in this period.</p>
    } @else {
      <div class="chart" aria-hidden="true">
        @for (tick of ticks(); track tick) {
          <div class="line" [class.line_zero]="tick === 0" [style.top.%]="position(tick)">
            <span class="tick">{{ compact(tick) }}</span>
          </div>
        }
        <div class="columns">
          @for (month of months(); track month.name) {
            <div class="slot" [tuiHint]="month.label + ': ' + month.sales">
              <div
                class="column"
                [class.column_negative]="month.negative"
                [class.column_current]="$last"
                [style.top.%]="month.top"
                [style.height.%]="month.height"
              ></div>
            </div>
          }
        </div>
      </div>
      <div class="months" aria-hidden="true">
        @for (month of months(); track month.name) {
          <span>
            {{ month.short }}
            @if ($last) {
              <small>so far</small>
            }
          </span>
        }
      </div>
      <details>
        <summary>Show as table</summary>
        <table tuiTable size="s" class="full-width">
          <thead>
            <tr>
              <th tuiTh>Month</th>
              <th tuiTh class="num">Net sales</th>
            </tr>
          </thead>
          <tbody tuiTbody>
            @for (month of months(); track month.name) {
              <tr>
                <td tuiTd>{{ month.label }}</td>
                <td tuiTd class="num">{{ month.sales }}</td>
              </tr>
            }
          </tbody>
        </table>
      </details>
    }
  `,
  styleUrl: './monthly-sales.scss',
})
export class MonthlySalesChart {
  readonly sales = input.required<readonly MonthlySales[]>();

  protected readonly ticks = computed(() => axisTicks(this.sales().map((m) => m.netSales)));
  protected readonly months = computed(() =>
    this.sales().map((month, i, all) => {
      const { netSales } = month;
      const name = monthName(month);
      const top = this.position(Math.max(0, netSales));
      return {
        name,
        short: name.slice(0, 3),
        // The last month is the current one, so its low column is not a drop in sales.
        label: i === all.length - 1 ? `${name} so far` : name,
        sales: formatMoney(netSales),
        negative: netSales < 0,
        top,
        height: this.position(Math.min(0, netSales)) - top,
      };
    }),
  );

  protected readonly compact = (value: number): string => COMPACT.format(value);

  /** Distance from the top of the plot, in percent. */
  protected position(value: number): number {
    const ticks = this.ticks();
    const top = ticks[0];
    const bottom = ticks[ticks.length - 1];
    return top === bottom ? 0 : ((top - value) / (top - bottom)) * 100;
  }
}

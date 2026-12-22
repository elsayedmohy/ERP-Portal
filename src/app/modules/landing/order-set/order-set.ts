import { Component, computed, signal } from '@angular/core';
import { MoneyPipe } from '@shared/pipes/format.pipes';
import { formatMoney } from '@shared/utils/format';
import { orderCopies, SAMPLE } from './order-copies';

/** A sample order the visitor can change; every department's copy follows it. */
@Component({
  selector: 'app-order-set',
  imports: [MoneyPipe],
  templateUrl: './order-set.html',
  styleUrl: './order-set.scss',
})
export class OrderSet {
  protected readonly sample = SAMPLE;
  protected readonly quantity = signal(12);
  protected readonly discount = signal(1200);
  protected readonly governorate = signal<string>(SAMPLE.trucks[0].governorate);

  protected readonly copies = computed(() =>
    orderCopies({
      quantity: this.quantity(),
      discount: this.discount(),
      governorate: this.governorate(),
    }),
  );

  /** What each copy says: one headline and one line under it. */
  protected readonly sheets = computed(() => {
    const c = this.copies();
    const stopped = 'Nothing yet. The order was refused.';

    return [
      {
        name: 'Warehouse copy',
        colour: 'canary',
        value: c.refused ? 'Refused' : `${this.quantity()} reserved`,
        note: c.refused
          ? `${this.quantity()} requested, ${SAMPLE.onHand} available.`
          : `${c.left} of ${SAMPLE.onHand} still free to sell.`,
      },
      {
        name: 'Manager copy',
        colour: 'green',
        value: c.refused
          ? 'Blank'
          : c.needsApproval
            ? 'Waiting for approval'
            : 'No approval needed',
        note: c.refused
          ? stopped
          : `The discount is ${c.discountPercent.toFixed(1)}%. Above 10% needs a manager.`,
      },
      {
        name: 'Transport copy',
        colour: 'pink',
        value: c.refused ? 'Blank' : formatMoney(c.truckPrice),
        note: c.refused
          ? stopped
          : `${c.companyTruck ? 'Company truck' : 'Outside truck'} to ${this.governorate()}, the cheapest with a price.`,
      },
      {
        name: 'Accounts copy',
        colour: 'blue',
        value: c.refused ? 'Blank' : formatMoney(c.total),
        note: c.refused
          ? stopped
          : c.needsApproval
            ? 'No payment link until the discount is approved.'
            : `With ${formatMoney(c.tax)} tax and the truck. Invoiced once paid online.`,
      },
    ];
  });

  protected setQuantity(value: number): void {
    this.quantity.set(clamp(Math.round(value), 1, 99));
    this.setDiscount(this.discount());
  }

  protected setDiscount(value: number): void {
    this.discount.set(clamp(Math.round(value), 0, this.quantity() * SAMPLE.unitPrice));
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value || 0, min), max);
}

import { Component, computed, input } from '@angular/core';
import { TuiBadge, TuiStatus } from '@taiga-ui/kit';

const APPEARANCE: Record<string, string> = {
  Active: 'positive',
  Completed: 'positive',
  Delivered: 'positive',
  Paid: 'positive',
  Received: 'positive',
  Done: 'positive',
  Succeeded: 'positive',
  Enabled: 'positive',
  Available: 'positive',
  Processed: 'positive',
  Resolved: 'positive',
  Voided: 'positive',
  Refunded: 'positive',
  'Refunded manually': 'positive',
  Confirmed: 'info',
  Preparing: 'info',
  Shipped: 'info',
  Booked: 'info',
  Issued: 'info',
  Sent: 'info',
  InProgress: 'info',
  Running: 'info',
  Pending: 'warning',
  Due: 'warning',
  'Partially paid': 'warning',
  PendingApproval: 'warning',
  'Pending approval': 'warning',
  AwaitingPayment: 'warning',
  'Awaiting payment': 'warning',
  OnHold: 'warning',
  'Needs refund': 'warning',
  'Needs review': 'warning',
  High: 'warning',
  Medium: 'warning',
  Cancelled: 'negative',
  Overdue: 'negative',
  Blocked: 'negative',
  Failed: 'negative',
  Rejected: 'negative',
  'Refund failed': 'negative',
  Unavailable: 'negative',
  Urgent: 'negative',
  Draft: 'neutral',
  Expired: 'neutral',
  Planned: 'neutral',
  ToDo: 'neutral',
  Low: 'neutral',
  Disabled: 'neutral',
};

@Component({
  selector: 'app-status-badge',
  imports: [TuiBadge, TuiStatus],
  template: `<span tuiBadge tuiStatus [appearance]="appearance()" [size]="size()">{{
    status()
  }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<string>();
  readonly size = input<'s' | 'm' | 'l' | 'xl'>('l');
  protected readonly appearance = computed(() => APPEARANCE[this.status()] ?? 'neutral');
}

import { Component, computed, inject, input, signal } from '@angular/core';
import { TuiDialogService } from '@taiga-ui/core';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import { finalize } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import { WEBHOOK_EVENT_STATUS_LABELS } from '@shared/data/labels';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { UI } from '@shared/ui';
import { ReasonDialog, ReasonDialogData } from '../../orders/reason-dialog/reason-dialog';
import { WebhookEvent, WebhookEventDetails } from '../data/models';
import { PaymentsService } from '../data/payments.service';

@Component({
  selector: 'app-webhook-event-detail',
  imports: [...UI, PageHeader, PageLoader, ErrorState, StatusBadge, HasPermissionDirective],
  templateUrl: './webhook-event-detail.html',
  styles: `
    .payload {
      overflow-wrap: anywhere;
    }
  `,
})
export class WebhookEventDetail {
  private readonly service = inject(PaymentsService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);

  readonly id = input.required<string>();

  protected readonly details = signal<WebhookEventDetails | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly statusLabels = WEBHOOK_EVENT_STATUS_LABELS;

  protected readonly canResolve = computed(() => {
    const status = this.details()?.event.status;
    return (
      (status === 'NeedsReview' || status === 'Failed') && this.permissions.has('payments.resolve')
    );
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service
      .webhookEvent(this.id())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (details) => this.details.set(details),
        error: (e) => this.error.set(toApiErrorResponse(e).message),
      });
  }

  protected resolve(event: WebhookEvent): void {
    this.dialogs
      .open<string>(new PolymorpheusComponent(ReasonDialog), {
        label: 'Resolve event',
        size: 's',
        data: {
          message:
            'This closes the event. It does not record a payment or change an invoice, so do that first if it is needed.',
          fieldLabel: 'What was done?',
          confirmLabel: 'Resolve',
        } satisfies ReasonDialogData,
      })
      .subscribe((note) => this.sendResolve(event.id, note));
  }

  private sendResolve(id: string, note: string): void {
    this.busy.set(true);
    this.service
      .resolveWebhookEvent(id, note)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => {
          this.alert.success('Event resolved.');
          this.refresh();
        },
        error: (e) => {
          const error = toApiErrorResponse(e);
          this.alert.error(error.message);
          // Someone else handled it first.
          if (error.code === 'invalid_transition') this.refresh();
        },
      });
  }

  private refresh(): void {
    this.load();
    this.service.refreshAttention();
  }
}

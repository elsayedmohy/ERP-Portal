import { Component } from '@angular/core';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { UI } from '@shared/ui';

@Component({
  selector: 'app-forbidden',
  imports: [...UI, PageHeader, EmptyState],
  template: `
    <div class="page">
      <app-page-header
        heading="Access denied"
        subtitle="You do not have permission to open this page"
        [breadcrumbs]="[{ label: 'Home', link: '/dashboard' }, { label: 'Access denied' }]"
      />

      <app-empty-state
        icon="@tui.lock"
        heading="403 — Forbidden"
        message="Your account does not include the permission required for this screen. Ask an administrator to update your role."
      >
        <a tuiButton size="s" routerLink="/dashboard">Back to dashboard</a>
      </app-empty-state>
    </div>
  `,
})
export class Forbidden {}

import { Component } from '@angular/core';
import { PageHeader } from '@shared/components/page-header/page-header';
import { UI } from '@shared/ui';

@Component({
  selector: 'app-stock-adjustment',
  imports: [...UI, PageHeader],
  template: `
    <div class="page">
      <app-page-header
        heading="Adjust stock"
        subtitle="Stock changes are managed by inventory movements"
        [breadcrumbs]="[
          { label: 'Inventory' },
          { label: 'Products', link: '/products' },
          { label: 'Adjust stock' },
        ]"
      />
      <section tuiCardLarge appearance="outline-grayscale">
        <div tuiNotification appearance="warning" size="m">
          Stock quantity is no longer edited directly. This screen will be replaced by
          warehouse stock movements in Sprint 3.
        </div>
        <footer>
          <a tuiButton appearance="secondary" size="m" routerLink="/products">Back to products</a>
        </footer>
      </section>
    </div>
  `,
})
export class StockAdjustment {}

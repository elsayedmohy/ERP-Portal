import { Component, ElementRef, computed, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationSkipped, Router, RouterOutlet } from '@angular/router';
import { TUI_BREAKPOINT, TUI_DARK_MODE } from '@taiga-ui/core';
import { TuiNavigation } from '@taiga-ui/layout';
import { EMPTY, filter, startWith, switchMap } from 'rxjs';
import { UI } from '@shared/ui';
import { TokenService } from '@core/auth/token.service';
import { PermissionService } from '@core/auth/permission.service';
import { PermissionCode, PERMISSION as P } from '@core/auth/permissions';
import { PaymentAttention } from '../../modules/payments/data/models';
import { PaymentsService } from '../../modules/payments/data/payments.service';
import { ProfileService } from '../../modules/profile/data/profile.service';
import { APP_CONFIG } from '@core/config/app-config';
import { AuthService } from '@core/auth/auth.service';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  permission?: PermissionCode;
  /** Which count of waiting payments to show next to the label. */
  badge?: keyof PaymentAttention;
}

interface NavGroup {
  label: string;
  icon: string;
  items: NavItem[];
}

export const NAV: readonly NavGroup[] = [
  {
    label: 'Sales',
    icon: '@tui.shopping-cart',
    items: [
      { label: 'Showrooms', icon: '@tui.building-2', link: '/showrooms', permission: P.showroomsRead },
      { label: 'Orders', icon: '@tui.receipt', link: '/orders', permission: P.ordersRead },
    ],
  },
  {
    label: 'Inventory',
    icon: '@tui.package',
    items: [
      { label: 'Products', icon: '@tui.box', link: '/products', permission: P.productsRead },
      { label: 'Categories', icon: '@tui.tags', link: '/categories', permission: P.categoriesRead },
      { label: 'Materials', icon: '@tui.layers', link: '/materials', permission: P.productsRead },
    ],
  },
  {
    label: 'Stock',
    icon: '@tui.warehouse',
    items: [
      { label: 'Warehouses', icon: '@tui.warehouse', link: '/warehouses', permission: P.warehousesRead },
      {
        label: 'Stock by warehouse',
        icon: '@tui.package',
        link: '/stock/warehouses',
        permission: P.warehousesRead,
      },
      {
        label: 'Transfers',
        icon: '@tui.arrow-right-left',
        link: '/stock/transfers',
        permission: P.warehousesRead,
      },
      { label: 'Low stock', icon: '@tui.trending-down', link: '/stock/low', permission: P.productsRead },
      {
        label: 'Reconciliation',
        icon: '@tui.scale',
        link: '/stock/reconciliation',
        permission: P.stockReconcile,
      },
    ],
  },
  {
    label: 'Purchasing',
    icon: '@tui.truck',
    items: [
      { label: 'Suppliers', icon: '@tui.factory', link: '/suppliers', permission: P.suppliersRead },
      {
        label: 'Purchase orders',
        icon: '@tui.clipboard-list',
        link: '/purchasing',
        permission: P.purchaseOrdersRead,
      },
    ],
  },
  {
    label: 'Shipping',
    icon: '@tui.truck',
    items: [
      { label: 'Carriers', icon: '@tui.truck', link: '/carriers', permission: P.carriersRead },
      {
        label: 'Shipping quote',
        icon: '@tui.receipt',
        link: '/shipping/quotes',
        permission: P.shippingQuotesRead,
      },
      {
        label: 'Awaiting shipments',
        icon: '@tui.package-check',
        link: '/shipping/awaiting',
        permission: P.shipmentsBook,
      },
    ],
  },
  {
    label: 'Finance',
    icon: '@tui.landmark',
    items: [
      { label: 'Invoices', icon: '@tui.file-text', link: '/invoices', permission: P.invoicesRead },
      {
        label: 'Refunds',
        icon: '@tui.undo-2',
        link: '/payments/refunds',
        permission: P.paymentsResolve,
        badge: 'refundsFailed',
      },
      {
        label: 'Webhook events',
        icon: '@tui.webhook',
        link: '/payments/webhook-events',
        permission: P.paymentsWebhooksRead,
        badge: 'webhookEventsToReview',
      },
      {
        label: 'Invoice export',
        icon: '@tui.file-spreadsheet',
        link: '/exports/invoices',
        permission: P.invoicesExport,
      },
    ],
  },
  {
    label: 'HR',
    icon: '@tui.users',
    items: [
      { label: 'Employees', icon: '@tui.id-card', link: '/employees', permission: P.employeesRead },
      { label: 'Departments', icon: '@tui.building', link: '/departments', permission: P.departmentsRead },
    ],
  },
  {
    label: 'Administration',
    icon: '@tui.settings',
    items: [
      { label: 'Users', icon: '@tui.user-cog', link: '/users', permission: P.usersRead },
      { label: 'Roles', icon: '@tui.shield', link: '/roles', permission: P.rolesRead },
    ],
  },
];

@Component({
  selector: 'app-shell',
  imports: [...UI, RouterOutlet, TuiNavigation],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly main = viewChild.required<unknown, ElementRef<HTMLElement>>('content', {
    read: ElementRef,
  });
  private readonly breakpoint = inject(TUI_BREAKPOINT);
  protected readonly darkMode = inject(TUI_DARK_MODE);
  protected readonly auth = inject(AuthService);
  protected readonly demo = inject(APP_CONFIG).demo;
  protected readonly theme = computed(() => (this.darkMode() ? 'dark' : 'light'));
  private readonly mobile = computed(() => this.breakpoint() === 'mobile');
  /** The open menu covers most of a phone, so there it opens only on request. */
  protected readonly expanded = linkedSignal(() => !this.mobile());
  protected userMenuOpen = signal(false);

  private readonly tokenService = inject(TokenService);
  private readonly profileService = inject(ProfileService);
  private readonly permissions = inject(PermissionService);
  private readonly router = inject(Router);
  private readonly payments = inject(PaymentsService);

  protected readonly attention = this.payments.attention;
  protected readonly canResolvePayments = computed(() => this.permissions.has(P.paymentsResolve));

  protected readonly profile = this.profileService.profile;
  protected readonly user = computed(() => this.profile() ?? this.tokenService.userSignal());
  protected readonly displayName = computed(() => {
    const user = this.user();
    return user ? `${user.firstName} ${user.lastName}`.trim() : '';
  });
  protected readonly initials = computed(() => {
    const user = this.user();
    if (!user) {
      return '?';
    }

    const initials = `${user.firstName?.trim().charAt(0) ?? ''}${
      user.lastName?.trim().charAt(0) ?? ''
    }`.toUpperCase();

    return initials || user.email.charAt(0).toUpperCase();
  });

  protected readonly canViewDashboard = computed(() => this.permissions.has(P.dashboardRead));

  protected readonly nav = computed(() =>
    NAV.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.permission || this.permissions.has(item.permission),
      ),
    })).filter((group) => group.items.length > 0),
  );

  protected skipToContent(): void {
    this.main().nativeElement.focus();
  }

  constructor() {
    if (this.tokenService.isAuthenticated() && !this.profileService.profile()) {
      this.profileService.load();
    }

    // Picking a page closes the menu on a phone; picking the page already open is a skipped navigation.
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd || e instanceof NavigationSkipped),
        filter(() => this.mobile()),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.expanded.set(false));

    // Counts follow the user's own navigation: a timer would keep an idle session alive.
    toObservable(this.canResolvePayments)
      .pipe(
        switchMap((can) =>
          can
            ? this.router.events.pipe(
                filter((event) => event instanceof NavigationEnd),
                startWith(null),
              )
            : EMPTY,
        ),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.payments.refreshAttention());
  }
}

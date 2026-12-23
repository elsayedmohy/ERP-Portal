import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  PermissionCode,
  permissionsForRole,
  PERMISSION as P,
  ROLE_PERMISSIONS,
} from '@core/auth/permissions';
import { APP_CONFIG } from '@core/config/app-config';
import { MoneyPipe } from '@shared/pipes/format.pipes';
import { OrderSet } from './order-set/order-set';

/** Each sheet of the set, and what a permission lets a role do with it. The first match is shown. */
const SHEETS: readonly { name: string; colour: string; verbs: [PermissionCode, string][] }[] = [
  {
    name: 'Orders',
    colour: 'white',
    verbs: [
      [P.ordersCreate, 'Creates'],
      [P.ordersRead, 'Reads'],
    ],
  },
  {
    name: 'Stock',
    colour: 'canary',
    verbs: [
      [P.productsAdjustStock, 'Adjusts'],
      [P.warehousesRead, 'Reads'],
    ],
  },
  { name: 'Discounts', colour: 'green', verbs: [[P.ordersApproveDiscount, 'Approves']] },
  {
    name: 'Trucks',
    colour: 'pink',
    verbs: [
      [P.shipmentsBook, 'Books'],
      [P.shipmentsRead, 'Reads'],
    ],
  },
  {
    name: 'Invoices',
    colour: 'blue',
    verbs: [
      [P.invoicesWrite, 'Issues'],
      [P.invoicesPayOnline, 'Pays'],
      [P.invoicesRead, 'Reads'],
    ],
  },
];

const ROLE_LABELS: Record<string, string> = {
  InventoryManager: 'Inventory manager',
  ShowroomUser: 'Showroom user',
};

/** The public front page, for companies looking for an ERP. */
@Component({
  selector: 'app-landing',
  imports: [RouterLink, MoneyPipe, OrderSet],
  templateUrl: './landing.html',
  styleUrl: './landing.scss',
})
export class Landing {
  private readonly config = inject(APP_CONFIG);

  /** On the demo site itself, its own sign-in page. Empty while there is no demo site. */
  protected readonly demoLink = this.config.demo ? '/auth/login' : this.config.demoUrl;

  protected readonly sheets = SHEETS;

  protected readonly roles = Object.keys(ROLE_PERMISSIONS).map((role) => ({
    name: ROLE_LABELS[role] ?? role,
    cells: SHEETS.map(({ colour, verbs }) => ({
      colour,
      verb: verbs.find(([permission]) => permissionsForRole(role).includes(permission))?.[1],
    })),
  }));

  protected readonly ledger = [
    { reason: 'Opening balance', change: '+10', balance: 10 },
    { reason: 'Purchase order received', change: '+42', balance: 52 },
    { reason: 'Order shipped', change: '−8', balance: 44 },
    { reason: 'Transfer to another warehouse', change: '−4', balance: 40 },
  ];

  protected readonly quote = [
    { carrier: 'Company trucks', price: 3200 },
    { carrier: 'Outside carrier A', price: 3600 },
    { carrier: 'Outside carrier B', price: null },
  ];
}

import { Component } from '@angular/core';
import { UI } from '@shared/ui';

/**
 * Where the payment provider sends the customer back. It opens without a session, and anyone can open
 * the address, so it never says that a payment succeeded.
 */
@Component({
  selector: 'app-payment-result',
  imports: [...UI],
  template: `
    <section tuiCardLarge appearance="outline-grayscale">
      <header tuiHeader>
        <h1 tuiTitle>
          Thank you
          <span tuiSubtitle>We are waiting for the bank to confirm your payment.</span>
        </h1>
      </header>
      <p>
        You can close this tab. Your order or invoice, in the tab you came from, updates by itself
        once the payment is confirmed.
      </p>
      <a tuiButton appearance="secondary" size="m" routerLink="/auth/login">Go to the portal</a>
    </section>
  `,
  styles: `
    :host {
      max-inline-size: 30rem;
    }
  `,
})
export class PaymentResult {}

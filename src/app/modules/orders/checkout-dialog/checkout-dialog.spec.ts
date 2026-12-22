import { TestBed } from '@angular/core/testing';
import { POLYMORPHEUS_CONTEXT } from '@taiga-ui/polymorpheus';
import { Observable, of, throwError } from 'rxjs';
import { ShippingService } from '../../shipping/data/shipping.service';
import { StartCheckoutResponse } from '../data/models';
import { OrdersService } from '../data/orders.service';
import { CheckoutDialog } from './checkout-dialog';

describe('CheckoutDialog', () => {
  const setup = (answer: Observable<StartCheckoutResponse>) => {
    const context = {
      data: { orderId: 'o1', orderVersion: 3, showroomName: 'Nile', governorate: 'Cairo' },
      completeWith: vi.fn(),
      $implicit: { complete: vi.fn() },
    };
    const startCheckout = vi.fn(() => answer);
    TestBed.configureTestingModule({
      providers: [
        { provide: POLYMORPHEUS_CONTEXT, useValue: context },
        { provide: OrdersService, useValue: { startCheckout } },
        {
          provide: ShippingService,
          useValue: {
            quote: () =>
              of({
                options: [
                  { carrierId: 'off', carrierName: 'Off', available: false, vehiclePrice: null },
                  { carrierId: 'a', carrierName: 'A', available: true, vehiclePrice: 500 },
                  { carrierId: 'b', carrierName: 'B', available: true, vehiclePrice: 800 },
                ],
              }),
          },
        },
      ],
    }).overrideComponent(CheckoutDialog, { set: { template: '', imports: [] } });
    const dialog = TestBed.createComponent(CheckoutDialog).componentInstance;
    return { dialog, context, startCheckout };
  };

  it('adds up the vehicles and starts with the order version it was opened on', () => {
    const response = {
      outcome: 'AwaitingPayment',
      orderVersion: 4,
      checkout: { id: 'c1' },
    } as StartCheckoutResponse;
    const { dialog, context, startCheckout } = setup(of(response));
    dialog['addVehicle']();
    dialog['vehicles'].at(1).controls.carrierId.setValue('b');
    expect(dialog['shippingTotal']()).toBe(1300);

    dialog['submit']();

    expect(startCheckout).toHaveBeenCalledExactlyOnceWith('o1', 3, {
      vehicles: [{ carrierId: 'a' }, { carrierId: 'b' }],
    });
    expect(context.completeWith).toHaveBeenCalledExactlyOnceWith(response);
  });

  it('stays open and explains when the discount needs approval first', () => {
    const { dialog, context, startCheckout } = setup(
      of({ outcome: 'AwaitingApproval', orderVersion: 4, checkout: null }),
    );
    dialog['submit']();
    expect(dialog['awaitingApproval']()).toBe(true);
    expect(context.completeWith).not.toHaveBeenCalled();

    dialog['submit']();
    expect(startCheckout).toHaveBeenCalledOnce();
  });

  it('shows why a payment could not start and can be tried again', () => {
    const { dialog } = setup(throwError(() => ({ message: 'Only 1 of Oak table is left.' })));
    dialog['submit']();
    expect(dialog['error']()).toBe('Only 1 of Oak table is left.');
    expect(dialog['saving']()).toBe(false);
  });
});

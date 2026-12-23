import { orderCopies } from './order-copies';

describe('orderCopies', () => {
  const order = { quantity: 12, discount: 1200, governorate: 'Giza' };

  it('taxes the goods after discount, and not the truck', () => {
    expect(orderCopies(order)).toMatchObject({
      goods: 28800,
      tax: 3864,
      truckPrice: 3200,
      total: 34664,
    });
  });

  it('needs approval only above 10%, not at 10%', () => {
    expect(orderCopies({ ...order, discount: 2880 }).needsApproval).toBe(false);
    expect(orderCopies({ ...order, discount: 2881 }).needsApproval).toBe(true);
  });

  it('refuses more than the stock on hand', () => {
    expect(orderCopies({ ...order, quantity: 40 }).refused).toBe(false);
    expect(orderCopies({ ...order, quantity: 41 }).refused).toBe(true);
  });

  it('takes the cheaper truck, and skips a carrier with no price', () => {
    expect(orderCopies({ ...order, governorate: 'Alexandria' })).toMatchObject({
      companyTruck: false,
      truckPrice: 3500,
    });
    expect(orderCopies({ ...order, governorate: 'Aswan' })).toMatchObject({
      companyTruck: false,
      truckPrice: 9800,
    });
  });
});

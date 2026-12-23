/** The sample order on the landing page, worked out with the backend's own rules. */
export const SAMPLE = {
  product: 'Oak dining chair',
  unitPrice: 2400,
  onHand: 40,
  // One price per truck and governorate; null means the carrier does not go there.
  trucks: [
    { governorate: 'Giza', company: 3200, outside: 3600 },
    { governorate: 'Alexandria', company: 3900, outside: 3500 },
    { governorate: 'Dakahlia', company: 1400, outside: 1700 },
    { governorate: 'Aswan', company: null, outside: 9800 },
  ],
} as const;

const APPROVAL_LIMIT_PERCENT = 10;
const TAX_PERCENT = 14;

export interface SampleOrder {
  quantity: number;
  /** An amount in EGP for the whole line, as in the portal. */
  discount: number;
  governorate: string;
}

export function orderCopies({ quantity, discount, governorate }: SampleOrder) {
  const goods = quantity * SAMPLE.unitPrice;
  const net = goods - discount;
  const tax = Math.round(net * TAX_PERCENT) / 100;
  const { company, outside } =
    SAMPLE.trucks.find((rate) => rate.governorate === governorate) ?? SAMPLE.trucks[0];
  const companyTruck = company !== null && company <= outside;
  const truckPrice = companyTruck ? company : outside;

  return {
    goods,
    refused: quantity > SAMPLE.onHand,
    left: SAMPLE.onHand - quantity,
    discountPercent: (discount * 100) / goods,
    needsApproval: discount * 100 > goods * APPROVAL_LIMIT_PERCENT,
    companyTruck,
    truckPrice,
    tax,
    total: net + tax + truckPrice,
  };
}

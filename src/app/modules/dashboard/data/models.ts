import { LowStockItem } from '../../stock/data/models';

export interface MonthlySales {
  year: number;
  /** 1 to 12. */
  month: number;
  /** Below zero when more was credited than sold. */
  netSales: number;
}

export interface TopProduct {
  productId: string;
  name: string;
  sku: string;
  netSales: number;
}

export interface TopShowroom {
  showroomId: string;
  name: string;
  netSales: number;
}

export interface DashboardData {
  generatedAt: string;
  from: string;
  to: string;
  monthlySales: MonthlySales[];
  topProducts: TopProduct[];
  topShowrooms: TopShowroom[];
  overdue: { count: number; amount: number };
  /** `count` covers everything; `items` holds only the 20 furthest below. */
  belowReorderLevel: { count: number; items: LowStockItem[] };
}

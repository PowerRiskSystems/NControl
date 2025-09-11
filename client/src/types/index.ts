export interface TradeFilters {
  startDate?: string;
  endDate?: string;
  isActual?: boolean;
  strategyTags?: string[];
  symbol?: string;
  side?: string;
  limit?: number;
  offset?: number;
}

export interface DashboardStats {
  totalPnl: number;
  winRate: number;
  totalTrades: number;
  actualTrades: number;
  documentedTrades: number;
  bestStrategy: string | null;
}

export interface ChartDataPoint {
  date: string;
  pnl: number;
  trades: number;
}

export interface CalendarDay {
  date: string;
  pnl: number;
  trades: number;
  isToday?: boolean;
  isEmpty?: boolean;
}

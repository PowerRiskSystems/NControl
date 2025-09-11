import { apiRequest } from "@/lib/queryClient";
import type { Trade, InsertTrade, StrategyTag, StrategyCombination, DailySummary } from "@shared/schema";
import type { TradeFilters, DashboardStats, ChartDataPoint } from "@/types";

export const api = {
  // Authentication
  register: async (email: string, name: string) => {
    return apiRequest("POST", "/api/auth/register", { email, name });
  },

  login: async (email: string) => {
    return apiRequest("POST", "/api/auth/login", { email });
  },

  logout: async () => {
    return apiRequest("POST", "/api/auth/logout", {});
  },

  getCurrentUser: async () => {
    const response = await fetch("/api/auth/user");
    return response.json();
  },

  // Trades
  getTrades: async (filters?: TradeFilters) => {
    const params = new URLSearchParams();
    if (filters?.startDate) params.append('start_date', filters.startDate);
    if (filters?.endDate) params.append('end_date', filters.endDate);
    if (filters?.isActual !== undefined) params.append('is_actual', filters.isActual.toString());
    if (filters?.symbol) params.append('symbol', filters.symbol);
    if (filters?.side) params.append('side', filters.side);
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());
    if (filters?.strategyTags?.length) params.append('strategy_tags', filters.strategyTags.join(','));

    const response = await fetch(`/api/trades?${params}`);
    return response.json();
  },

  getTrade: async (id: string) => {
    const response = await fetch(`/api/trades/${id}`);
    return response.json();
  },

  createTrade: async (trade: InsertTrade) => {
    return apiRequest("POST", "/api/trades", trade);
  },

  updateTrade: async (id: string, trade: Partial<InsertTrade>) => {
    return apiRequest("PUT", `/api/trades/${id}`, trade);
  },

  deleteTrade: async (id: string) => {
    return apiRequest("DELETE", `/api/trades/${id}`);
  },

  // Strategy Analytics
  getStrategyTags: async () => {
    const response = await fetch("/api/strategies/tags");
    return response.json();
  },

  getStrategyCombinations: async (limit = 10) => {
    const response = await fetch(`/api/strategies/combinations?limit=${limit}`);
    return response.json();
  },

  // Dashboard
  getDashboardStats: async (startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);

    const response = await fetch(`/api/dashboard/stats?${params}`);
    return response.json();
  },

  getCalendarData: async (year: number, month: number) => {
    const response = await fetch(`/api/dashboard/calendar/${year}/${month}`);
    return response.json();
  },

  getChartData: async (startDate: string, endDate: string, mode = "combined") => {
    const params = new URLSearchParams();
    params.append('start_date', startDate);
    params.append('end_date', endDate);
    params.append('mode', mode);

    const response = await fetch(`/api/dashboard/chart-data?${params}`);
    return response.json();
  },

  // Import
  getImportLogs: async () => {
    const response = await fetch("/api/import/logs");
    return response.json();
  },
};

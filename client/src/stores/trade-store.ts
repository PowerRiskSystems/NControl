import { create } from 'zustand';
import type { Trade } from '@shared/schema';

interface TradeStore {
  trades: Trade[];
  selectedTrade: Trade | null;
  isNewTradeModalOpen: boolean;
  tradeMode: 'all' | 'actual';
  
  setTrades: (trades: Trade[]) => void;
  setSelectedTrade: (trade: Trade | null) => void;
  setNewTradeModalOpen: (open: boolean) => void;
  setTradeMode: (mode: 'all' | 'actual') => void;
}

export const useTradeStore = create<TradeStore>((set) => ({
  trades: [],
  selectedTrade: null,
  isNewTradeModalOpen: false,
  tradeMode: 'all',
  
  setTrades: (trades) => set({ trades }),
  setSelectedTrade: (trade) => set({ selectedTrade: trade }),
  setNewTradeModalOpen: (open) => set({ isNewTradeModalOpen: open }),
  setTradeMode: (mode) => set({ tradeMode: mode }),
}));

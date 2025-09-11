import { Button } from "@/components/ui/button";
import { useTradeStore } from "@/stores/trade-store";
import { Plus } from "lucide-react";

interface HeaderProps {
  title: string;
  subtitle?: string;
}

export function Header({ title, subtitle }: HeaderProps) {
  const { tradeMode, setTradeMode, setNewTradeModalOpen } = useTradeStore();

  return (
    <header className="bg-card border-b border-border px-8 py-4" data-testid="page-header">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground" data-testid="page-title">{title}</h1>
          {subtitle && (
            <p className="text-muted-foreground" data-testid="page-subtitle">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center space-x-4">
          {/* Trade Mode Toggle */}
          <div className="flex items-center bg-secondary rounded-lg p-1" data-testid="trade-mode-toggle">
            <button
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                tradeMode === 'all'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              onClick={() => setTradeMode('all')}
              data-testid="button-all-trades"
            >
              All Trades
            </button>
            <button
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                tradeMode === 'actual'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              onClick={() => setTradeMode('actual')}
              data-testid="button-actual-only"
            >
              Actual Only
            </button>
          </div>
          
          {/* New Trade Button */}
          <Button
            onClick={() => setNewTradeModalOpen(true)}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
            data-testid="button-new-trade"
          >
            <Plus className="mr-2 h-4 w-4" />
            New Trade
          </Button>
        </div>
      </div>
    </header>
  );
}

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { formatCurrency, formatDateTime } from "@/utils/calculations";
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useTradeStore } from "@/stores/trade-store";

export function RecentTradesTable() {
  const { tradeMode } = useTradeStore();
  
  const { data: tradesData, isLoading } = useQuery({
    queryKey: ["/api/trades", { limit: 5, isActual: tradeMode === 'actual' ? true : undefined }],
    queryFn: () => api.getTrades({ 
      limit: 5, 
      isActual: tradeMode === 'actual' ? true : undefined 
    }),
  });

  const trades = tradesData?.trades || [];

  if (isLoading) {
    return (
      <Card className="card-shadow">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-foreground">
            Recent Trades
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="h-12 bg-muted rounded"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="card-shadow" data-testid="recent-trades-table">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-foreground">
            Recent Trades
          </CardTitle>
          <Link href="/trades">
            <div className="text-primary text-sm font-medium hover:text-primary/80 cursor-pointer flex items-center" data-testid="link-view-all-trades">
              View All Trades
              <ArrowRight className="ml-1 h-4 w-4" />
            </div>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {trades.length === 0 ? (
          <div className="text-center py-8" data-testid="trades-empty-state">
            <p className="text-muted-foreground">
              No recent trades found. Start by adding your first trade.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-border">
                <tr>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Symbol</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Side</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Strategy</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Entry</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Exit</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">P&L</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Type</th>
                  <th className="text-left p-4 text-sm font-medium text-muted-foreground">Date</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((trade: any, index: number) => {
                  const pnl = Number(trade.pnl || 0);
                  
                  return (
                    <tr 
                      key={trade.id} 
                      className="border-b border-border hover:bg-accent/50 transition-colors"
                      data-testid={`trade-row-${index}`}
                    >
                      <td className="p-4 text-sm font-medium text-foreground" data-testid={`trade-symbol-${index}`}>
                        {trade.symbol}
                      </td>
                      <td className="p-4 text-sm">
                        <Badge 
                          variant={trade.side === 'long' ? 'default' : 'destructive'} 
                          className={
                            trade.side === 'long' 
                              ? 'bg-success/10 text-success hover:bg-success/20' 
                              : 'bg-destructive/10 text-destructive hover:bg-destructive/20'
                          }
                          data-testid={`trade-side-${index}`}
                        >
                          {trade.side === 'long' ? 'Long' : 'Short'}
                        </Badge>
                      </td>
                      <td className="p-4" data-testid={`trade-strategy-${index}`}>
                        <div className="flex flex-wrap gap-1">
                          {trade.strategyTags?.slice(0, 2).map((tag: string, tagIndex: number) => (
                            <Badge 
                              key={tagIndex} 
                              variant="secondary" 
                              className="bg-primary/10 text-primary text-xs"
                            >
                              {tag}
                            </Badge>
                          ))}
                          {trade.strategyTags?.length > 2 && (
                            <Badge variant="outline" className="text-xs">
                              +{trade.strategyTags.length - 2}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-sm text-foreground" data-testid={`trade-entry-${index}`}>
                        {Number(trade.entryPrice).toFixed(2)}
                      </td>
                      <td className="p-4 text-sm text-foreground" data-testid={`trade-exit-${index}`}>
                        {trade.exitPrice ? Number(trade.exitPrice).toFixed(2) : '-'}
                      </td>
                      <td className="p-4 text-sm font-medium" data-testid={`trade-pnl-${index}`}>
                        <span className={pnl >= 0 ? 'text-success' : 'text-destructive'}>
                          {pnl >= 0 ? '+' : ''}{formatCurrency(pnl)}
                        </span>
                      </td>
                      <td className="p-4" data-testid={`trade-type-${index}`}>
                        <Badge 
                          variant={trade.isActual ? 'default' : 'secondary'}
                          className={
                            trade.isActual 
                              ? 'bg-accent text-accent-foreground' 
                              : 'bg-secondary text-secondary-foreground'
                          }
                        >
                          {trade.isActual ? 'Actual' : 'Documented'}
                        </Badge>
                      </td>
                      <td className="p-4 text-sm text-muted-foreground" data-testid={`trade-date-${index}`}>
                        {formatDateTime(trade.entryTime)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

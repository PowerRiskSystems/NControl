import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NewTradeModal } from "@/components/trades/new-trade-modal";
import { EditTradeModal } from "@/components/trades/edit-trade-modal";
import { TradeDetailsModal } from "@/components/trades/trade-details-modal";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { formatCurrency, formatDateTime } from "@/utils/calculations";
import { useTradeStore } from "@/stores/trade-store";
import { useState } from "react";
import { Search, Filter, Edit } from "lucide-react";

export default function Trades() {
  const { tradeMode } = useTradeStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [symbolFilter, setSymbolFilter] = useState("all");
  const [sideFilter, setSideFilter] = useState("all");
  const [editingTrade, setEditingTrade] = useState<any | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedTrade, setSelectedTrade] = useState<any | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  const { data: tradesData, isLoading } = useQuery({
    queryKey: ["/api/trades", { 
      isActual: tradeMode === 'actual' ? true : undefined,
      symbol: symbolFilter || undefined,
      side: sideFilter || undefined,
    }],
    queryFn: () => api.getTrades({ 
      isActual: tradeMode === 'actual' ? true : undefined,
      symbol: symbolFilter !== "all" ? symbolFilter : undefined,
      side: sideFilter !== "all" ? sideFilter : undefined,
    }),
  });

  const trades = tradesData?.trades || [];

  // Filter trades by search term
  const filteredTrades = trades.filter((trade: any) => 
    trade.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
    trade.strategyTags?.some((tag: string) => 
      tag.toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

  const handleEditTrade = (trade: any) => {
    setEditingTrade(trade);
    setIsEditModalOpen(true);
    setIsDetailsModalOpen(false);
  };

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false);
    setEditingTrade(null);
  };

  const handleViewTradeDetails = (trade: any) => {
    setSelectedTrade(trade);
    setIsDetailsModalOpen(true);
  };

  const handleCloseDetailsModal = () => {
    setIsDetailsModalOpen(false);
    setSelectedTrade(null);
  };

  return (
    <div className="min-h-screen bg-background" data-testid="trades-page">
      <Header 
        title="Trades" 
        subtitle="Manage and analyze your trading history"
      />
      
      <div className="p-8">
        <Card className="card-shadow">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-semibold text-foreground">
                Trade History
              </CardTitle>
              <div className="flex items-center space-x-4">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                  <Input
                    placeholder="Search trades..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 w-64"
                    data-testid="input-search"
                  />
                </div>
                
                {/* Filters */}
                <Select value={symbolFilter} onValueChange={setSymbolFilter}>
                  <SelectTrigger className="w-32" data-testid="select-symbol-filter">
                    <SelectValue placeholder="Symbol" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Symbols</SelectItem>
                    <SelectItem value="ES">ES</SelectItem>
                    <SelectItem value="NQ">NQ</SelectItem>
                    <SelectItem value="YM">YM</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={sideFilter} onValueChange={setSideFilter}>
                  <SelectTrigger className="w-32" data-testid="select-side-filter">
                    <SelectValue placeholder="Side" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sides</SelectItem>
                    <SelectItem value="long">Long</SelectItem>
                    <SelectItem value="short">Short</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="animate-pulse h-16 bg-muted rounded"></div>
                ))}
              </div>
            ) : filteredTrades.length === 0 ? (
              <div className="text-center py-8" data-testid="trades-empty-state">
                <p className="text-muted-foreground">
                  {trades.length === 0 ? "No trades found. Start by adding your first trade." : "No trades match your search criteria."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto" data-testid="trades-table">
                <table className="w-full">
                  <thead className="border-b border-border">
                    <tr>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">Symbol</th>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">Side</th>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">Quantity</th>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">Strategy</th>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">Entry</th>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">Exit</th>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">P&L</th>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">Type</th>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">Date</th>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTrades.map((trade: any, index: number) => {
                      const pnl = Number(trade.pnl || 0);
                      
                      return (
                        <tr 
                          key={trade.id} 
                          className="border-b border-border hover:bg-accent/50 transition-colors cursor-pointer"
                          onClick={() => handleViewTradeDetails(trade)}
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
                          <td className="p-4 text-sm text-foreground" data-testid={`trade-quantity-${index}`}>
                            {trade.quantity}
                          </td>
                          <td className="p-4" data-testid={`trade-strategy-${index}`}>
                            <div className="flex flex-wrap gap-1">
                              {trade.strategyTags?.map((tag: string, tagIndex: number) => (
                                <Badge 
                                  key={tagIndex} 
                                  variant="secondary" 
                                  className="bg-primary/10 text-primary text-xs"
                                >
                                  {tag}
                                </Badge>
                              ))}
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
                          <td className="p-4" data-testid={`trade-actions-${index}`}>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditTrade(trade);
                              }}
                              className="h-8 w-8 p-0"
                              data-testid={`edit-trade-${index}`}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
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
      </div>

      <NewTradeModal />
      <EditTradeModal 
        isOpen={isEditModalOpen}
        onClose={handleCloseEditModal}
        trade={editingTrade}
      />
      <TradeDetailsModal 
        isOpen={isDetailsModalOpen}
        onClose={handleCloseDetailsModal}
        trade={selectedTrade}
        onEdit={handleEditTrade}
      />
    </div>
  );
}

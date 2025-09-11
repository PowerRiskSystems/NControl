import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { NewTradeModal } from "@/components/trades/new-trade-modal";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { formatCurrency, formatPercentage } from "@/utils/calculations";
import { useTradeStore } from "@/stores/trade-store";
import { useState } from "react";
import { Search, TrendingUp, TrendingDown, BarChart3, Target } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Strategies() {
  const { tradeMode } = useTradeStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("totalPnl");

  const { data: combinationsData, isLoading: isCombinationsLoading } = useQuery({
    queryKey: ["/api/strategies/combinations", { limit: 50 }],
    queryFn: () => api.getStrategyCombinations(50),
  });

  const { data: tagsData, isLoading: isTagsLoading } = useQuery({
    queryKey: ["/api/strategies/tags"],
    queryFn: () => api.getStrategyTags(),
  });

  const combinations = combinationsData?.combinations || [];
  const tags = tagsData?.tags || [];
  
  // Debug logging
  console.log('Strategies page - tagsData:', tagsData);
  console.log('Strategies page - tags:', tags);
  console.log('Strategies page - tags.length:', tags.length);

  // Filter and sort combinations
  const filteredCombinations = combinations
    .filter((combo: any) => 
      combo.tagCombination.some((tag: string) => 
        tag.toLowerCase().includes(searchTerm.toLowerCase())
      )
    )
    .sort((a: any, b: any) => {
      const aValue = Number(a[sortBy] || 0);
      const bValue = Number(b[sortBy] || 0);
      return bValue - aValue;
    });

  const getPerformanceColor = (pnl: number) => {
    if (pnl > 0) return "text-success";
    if (pnl < 0) return "text-destructive";
    return "text-muted-foreground";
  };

  const getPerformanceIcon = (pnl: number) => {
    if (pnl > 0) return TrendingUp;
    if (pnl < 0) return TrendingDown;
    return BarChart3;
  };

  return (
    <div className="min-h-screen bg-background" data-testid="strategies-page">
      <Header 
        title="Strategies" 
        subtitle="Analyze strategy combinations and their performance"
      />
      
      <div className="p-8 space-y-8">
        {/* Strategy Tags Overview */}
        <Card className="card-shadow">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-foreground">
              Strategy Tags Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isTagsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="h-20 bg-muted rounded-lg"></div>
                  </div>
                ))}
              </div>
            ) : tags.length === 0 ? (
              <div className="text-center py-8" data-testid="tags-empty-state">
                <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  No strategy tags found. Start by adding trades with strategy tags.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {tags.slice(0, 8).map((tag: any, index: number) => {
                  const pnl = Number(tag.totalPnl || 0);
                  const winRate = tag.totalTrades > 0 ? (tag.winCount / tag.totalTrades) * 100 : 0;
                  
                  return (
                    <Card key={tag.id} className="hover:shadow-md transition-shadow" data-testid={`tag-card-${index}`}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <Badge variant="secondary" className="bg-primary/10 text-primary">
                            {tag.tagName}
                          </Badge>
                          <span className={cn("text-sm font-medium", getPerformanceColor(pnl))}>
                            {pnl >= 0 ? '+' : ''}{formatCurrency(pnl)}
                          </span>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Win Rate</span>
                            <span className="font-medium">{formatPercentage(winRate)}</span>
                          </div>
                          <Progress value={winRate} className="h-2" />
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>{tag.totalTrades} trades</span>
                            <span>{tag.usageCount} uses</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Strategy Combinations */}
        <Card className="card-shadow">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-semibold text-foreground">
                Strategy Combinations Performance
              </CardTitle>
              <div className="flex items-center space-x-4">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                  <Input
                    placeholder="Search strategies..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 w-64"
                    data-testid="input-search-strategies"
                  />
                </div>
                
                {/* Sort */}
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-40" data-testid="select-sort-strategies">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="totalPnl">Total P&L</SelectItem>
                    <SelectItem value="winRate">Win Rate</SelectItem>
                    <SelectItem value="totalTrades">Total Trades</SelectItem>
                    <SelectItem value="actualTrades">Actual Trades</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isCombinationsLoading ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="h-24 bg-muted rounded-lg"></div>
                  </div>
                ))}
              </div>
            ) : filteredCombinations.length === 0 ? (
              <div className="text-center py-8" data-testid="combinations-empty-state">
                <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  {combinations.length === 0 
                    ? "No strategy combinations found. Start by adding trades with multiple strategy tags." 
                    : "No strategies match your search criteria."
                  }
                </p>
              </div>
            ) : (
              <div className="space-y-4" data-testid="strategies-list">
                {filteredCombinations.map((combination: any, index: number) => {
                  const totalPnl = Number(combination.totalPnl || 0);
                  const actualPnl = Number(combination.actualPnl || 0);
                  const documentedPnl = Number(combination.documentedPnl || 0);
                  const winRate = Number(combination.winRate || 0);
                  const actualTrades = combination.actualTrades || 0;
                  const documentedTrades = combination.documentedTrades || 0;
                  const totalTrades = combination.totalTrades || 0;
                  
                  const PerformanceIcon = getPerformanceIcon(totalPnl);
                  
                  return (
                    <Card 
                      key={combination.id} 
                      className="hover:shadow-md transition-shadow cursor-pointer"
                      data-testid={`strategy-combination-${index}`}
                    >
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center space-x-4">
                            <div className={cn(
                              "w-12 h-12 rounded-xl flex items-center justify-center",
                              totalPnl > 0 ? "bg-success/10" : totalPnl < 0 ? "bg-destructive/10" : "bg-muted"
                            )}>
                              <PerformanceIcon className={cn("h-6 w-6", getPerformanceColor(totalPnl))} />
                            </div>
                            <div>
                              <div className="flex flex-wrap gap-2 mb-2">
                                {combination.tagCombination.map((tag: string, tagIndex: number) => (
                                  <Badge 
                                    key={tagIndex} 
                                    variant="secondary" 
                                    className="bg-primary/10 text-primary"
                                    data-testid={`combination-tag-${index}-${tagIndex}`}
                                  >
                                    {tag}
                                  </Badge>
                                ))}
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {totalTrades} total trades • {formatPercentage(winRate)} win rate
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className={cn("text-2xl font-bold", getPerformanceColor(totalPnl))} data-testid={`combination-total-pnl-${index}`}>
                              {totalPnl >= 0 ? '+' : ''}{formatCurrency(totalPnl)}
                            </p>
                            <p className="text-sm text-muted-foreground">Total P&L</p>
                          </div>
                        </div>

                        {/* Performance Breakdown */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          {/* Actual vs Documented */}
                          <div className="space-y-3">
                            <h4 className="text-sm font-medium text-foreground">Trade Breakdown</h4>
                            <div className="space-y-2">
                              <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">Actual Trades</span>
                                <div className="text-right">
                                  <span className="text-sm font-medium">{actualTrades}</span>
                                  <span className={cn("text-xs ml-2", getPerformanceColor(actualPnl))}>
                                    {actualPnl >= 0 ? '+' : ''}{formatCurrency(actualPnl)}
                                  </span>
                                </div>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">Documented Trades</span>
                                <div className="text-right">
                                  <span className="text-sm font-medium">{documentedTrades}</span>
                                  <span className={cn("text-xs ml-2", getPerformanceColor(documentedPnl))}>
                                    {documentedPnl >= 0 ? '+' : ''}{formatCurrency(documentedPnl)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Win Rate Progress */}
                          <div className="space-y-3">
                            <h4 className="text-sm font-medium text-foreground">Win Rate</h4>
                            <div className="space-y-2">
                              <div className="flex justify-between">
                                <span className="text-2xl font-bold">{formatPercentage(winRate)}</span>
                                <span className="text-sm text-muted-foreground">
                                  {combination.winCount || 0} of {totalTrades}
                                </span>
                              </div>
                              <Progress value={winRate} className="h-2" />
                            </div>
                          </div>

                          {/* Performance Metrics */}
                          <div className="space-y-3">
                            <h4 className="text-sm font-medium text-foreground">Metrics</h4>
                            <div className="space-y-2">
                              <div className="flex justify-between">
                                <span className="text-sm text-muted-foreground">Avg P&L</span>
                                <span className={cn("text-sm font-medium", getPerformanceColor(Number(combination.avgPnl || 0)))}>
                                  {formatCurrency(Number(combination.avgPnl || 0))}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-sm text-muted-foreground">Profit Factor</span>
                                <span className="text-sm font-medium">
                                  {Number(combination.profitFactor || 0).toFixed(2)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <NewTradeModal />
    </div>
  );
}

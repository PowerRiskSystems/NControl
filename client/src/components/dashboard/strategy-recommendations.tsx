import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { formatCurrency, formatPercentage } from "@/utils/calculations";
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";

export function StrategyRecommendations() {
  const { data: combinationsData, isLoading } = useQuery({
    queryKey: ["/api/strategies/combinations"],
    queryFn: () => api.getStrategyCombinations(3),
  });

  const combinations = combinationsData?.combinations || [];

  if (isLoading) {
    return (
      <Card className="card-shadow">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-foreground">
            Top Strategy Combinations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="border border-border rounded-lg p-4 animate-pulse">
                <div className="h-6 bg-muted rounded mb-3"></div>
                <div className="space-y-2">
                  <div className="h-4 bg-muted rounded"></div>
                  <div className="h-4 bg-muted rounded"></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="card-shadow" data-testid="strategy-recommendations">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-foreground">
            Top Strategy Combinations
          </CardTitle>
          <Link href="/strategies">
            <div className="text-primary text-sm font-medium hover:text-primary/80 cursor-pointer flex items-center" data-testid="link-view-all-strategies">
              View All Strategies
              <ArrowRight className="ml-1 h-4 w-4" />
            </div>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {combinations.length === 0 ? (
          <div className="text-center py-8" data-testid="strategies-empty-state">
            <p className="text-muted-foreground">
              No strategy combinations found. Start adding trades with strategy tags to see recommendations.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {combinations.map((combination: any, index: number) => {
              const totalPnl = Number(combination.totalPnl || 0);
              const winRate = Number(combination.winRate || 0);
              const actualTrades = combination.actualTrades || 0;
              const documentedTrades = combination.documentedTrades || 0;
              
              return (
                <div
                  key={combination.id}
                  className="border border-border rounded-lg p-4 hover:border-primary/50 transition-colors cursor-pointer"
                  data-testid={`strategy-card-${index}`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex flex-wrap gap-1">
                      {combination.tagCombination.map((tag: string, tagIndex: number) => (
                        <Badge 
                          key={tagIndex} 
                          variant="secondary" 
                          className="bg-primary/10 text-primary"
                          data-testid={`strategy-tag-${index}-${tagIndex}`}
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                    <span 
                      className={`text-xs font-medium ${totalPnl >= 0 ? 'text-success' : 'text-destructive'}`}
                      data-testid={`strategy-pnl-${index}`}
                    >
                      {totalPnl >= 0 ? '+' : ''}{formatCurrency(totalPnl)}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Win Rate:</span>
                      <span className="font-medium text-foreground" data-testid={`strategy-winrate-${index}`}>
                        {formatPercentage(winRate)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Trades:</span>
                      <span className="font-medium text-foreground" data-testid={`strategy-trades-${index}`}>
                        {actualTrades} actual, {documentedTrades} documented
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

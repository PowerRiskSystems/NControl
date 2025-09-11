import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, Percent, BarChart3, Star } from "lucide-react";
import { formatCurrency, formatPercentage } from "@/utils/calculations";
import type { DashboardStats } from "@/types";

interface StatsGridProps {
  stats: DashboardStats;
  isLoading?: boolean;
}

export function StatsGrid({ stats, isLoading }: StatsGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="card-shadow">
            <CardContent className="p-6">
              <div className="animate-pulse">
                <div className="h-4 bg-muted rounded w-20 mb-2"></div>
                <div className="h-6 bg-muted rounded w-24 mb-1"></div>
                <div className="h-3 bg-muted rounded w-16"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const statCards = [
    {
      title: "Total P&L",
      value: formatCurrency(stats.totalPnl),
      subtitle: "+8.2% this month",
      icon: TrendingUp,
      valueColor: stats.totalPnl >= 0 ? "text-success" : "text-destructive",
      bgColor: stats.totalPnl >= 0 ? "bg-success/10" : "bg-destructive/10",
      iconColor: stats.totalPnl >= 0 ? "text-success" : "text-destructive",
    },
    {
      title: "Win Rate",
      value: formatPercentage(stats.winRate),
      subtitle: `${stats.totalTrades} total trades`,
      icon: Percent,
      valueColor: "text-foreground",
      bgColor: "bg-primary/10",
      iconColor: "text-primary",
    },
    {
      title: "Total Trades",
      value: stats.totalTrades.toString(),
      subtitle: `${stats.actualTrades} actual, ${stats.documentedTrades} documented`,
      icon: BarChart3,
      valueColor: "text-foreground",
      bgColor: "bg-accent",
      iconColor: "text-muted-foreground",
    },
    {
      title: "Best Strategy",
      value: stats.bestStrategy || "No data",
      subtitle: "Top performing combination",
      icon: Star,
      valueColor: "text-foreground",
      bgColor: "bg-secondary",
      iconColor: "text-primary",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8" data-testid="stats-grid">
      {statCards.map((stat, index) => (
        <Card key={stat.title} className="card-shadow" data-testid={`stat-card-${index}`}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-sm font-medium" data-testid={`stat-title-${index}`}>
                  {stat.title}
                </p>
                <p className={`text-2xl font-bold ${stat.valueColor}`} data-testid={`stat-value-${index}`}>
                  {stat.value}
                </p>
                <p className="text-xs text-muted-foreground" data-testid={`stat-subtitle-${index}`}>
                  {stat.subtitle}
                </p>
              </div>
              <div className={`w-12 h-12 ${stat.bgColor} rounded-xl flex items-center justify-center`}>
                <stat.icon className={`${stat.iconColor} text-lg`} />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

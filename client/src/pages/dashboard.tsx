import { Header } from "@/components/layout/header";
import { StatsGrid } from "@/components/dashboard/stats-grid";
import { PerformanceChart } from "@/components/dashboard/performance-chart";
import { TradingCalendar } from "@/components/dashboard/trading-calendar";
import { StrategyRecommendations } from "@/components/dashboard/strategy-recommendations";
import { RecentTradesTable } from "@/components/dashboard/recent-trades-table";
import { AISynopsisCard } from "@/components/dashboard/ai-synopsis/AISynopsisCard";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";

export default function Dashboard() {
  const { data: statsData, isLoading: isStatsLoading } = useQuery({
    queryKey: ["/api/dashboard/stats"],
    queryFn: () => api.getDashboardStats(),
  });

  const stats = statsData?.stats || {
    totalPnl: 0,
    winRate: 0,
    totalTrades: 0,
    actualTrades: 0,
    documentedTrades: 0,
    bestStrategy: null,
  };

  return (
    <div className="min-h-screen bg-background" data-testid="dashboard-page">
      <Header 
        title="Dashboard" 
        subtitle="Track and analyze your trading strategies"
      />
      
      <div className="p-8">
        <StatsGrid stats={stats} isLoading={isStatsLoading} />
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          <PerformanceChart />
          <TradingCalendar />
        </div>
        
        {/* AI Synopsis Section */}
        <AISynopsisCard />
        
        <div className="space-y-8">
          <StrategyRecommendations />
          <RecentTradesTable />
        </div>
      </div>
    </div>
  );
}

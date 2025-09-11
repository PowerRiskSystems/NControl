import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { formatCurrency, formatDate } from "@/utils/calculations";
import { useState } from "react";
import { TrendingUp } from "lucide-react";

export function PerformanceChart() {
  const [dateRange, setDateRange] = useState("30");

  const getDateRange = (days: string) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - parseInt(days));
    
    return {
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0],
    };
  };

  const { startDate, endDate } = getDateRange(dateRange);

  const { data: chartData, isLoading } = useQuery({
    queryKey: ["/api/dashboard/chart-data", startDate, endDate],
    queryFn: () => api.getChartData(startDate, endDate),
  });

  const data = chartData?.chartData || [];

  // Calculate cumulative P&L
  let cumulativePnl = 0;
  const chartDataWithCumulative = data.map((point: any) => {
    cumulativePnl += point.pnl;
    return {
      ...point,
      cumulativePnl,
      formattedDate: formatDate(point.date),
    };
  });

  return (
    <div className="lg:col-span-2" data-testid="performance-chart">
      <Card className="card-shadow">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold text-foreground">
              Daily P&L Performance
            </CardTitle>
            <Select value={dateRange} onValueChange={setDateRange} data-testid="select-date-range">
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
                <SelectItem value="365">Year to date</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="h-72 flex items-center justify-center">
              <div className="animate-pulse text-muted-foreground">Loading chart data...</div>
            </div>
          ) : data.length === 0 ? (
            <div className="h-72 chart-placeholder rounded-lg flex items-center justify-center">
              <div className="text-center" data-testid="chart-empty-state">
                <TrendingUp className="text-4xl text-muted-foreground mb-4 mx-auto" size={48} />
                <p className="text-muted-foreground">
                  No trading data available for the selected period
                </p>
              </div>
            </div>
          ) : (
            <div className="h-72" data-testid="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartDataWithCumulative}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis 
                    dataKey="formattedDate" 
                    tick={{ fontSize: 12 }}
                    stroke="#64748b"
                  />
                  <YAxis 
                    tick={{ fontSize: 12 }}
                    stroke="#64748b"
                    tickFormatter={(value) => formatCurrency(value)}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatCurrency(value), "Cumulative P&L"]}
                    labelFormatter={(label) => `Date: ${label}`}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativePnl"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--primary))", strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6, stroke: "hsl(var(--primary))", strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

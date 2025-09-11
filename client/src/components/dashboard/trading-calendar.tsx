import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import { useState } from "react";
import { formatCurrency } from "@/utils/calculations";
import { cn } from "@/lib/utils";

export function TradingCalendar() {
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;

  const { data: calendarData, isLoading } = useQuery({
    queryKey: ["/api/dashboard/calendar", year, month],
    queryFn: () => api.getCalendarData(year, month),
  });

  const summaries = calendarData?.summaries || [];

  const goToPreviousMonth = () => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() - 1);
    setCurrentDate(newDate);
  };

  const goToNextMonth = () => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + 1);
    setCurrentDate(newDate);
  };

  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const getCalendarDays = () => {
    const daysInMonth = getDaysInMonth(currentDate);
    const firstDay = getFirstDayOfMonth(currentDate);
    const today = new Date();
    
    const days = [];
    
    // Add empty cells for days before the first day of the month
    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }
    
    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      const summary = summaries.find((s: any) => s.tradeDate === dateStr);
      const isToday = today.getDate() === day && 
                      today.getMonth() === currentDate.getMonth() && 
                      today.getFullYear() === currentDate.getFullYear();
      
      days.push({
        day,
        dateStr,
        summary,
        isToday,
      });
    }
    
    return days;
  };

  const weekDays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const calendarDays = getCalendarDays();

  const handleDayClick = (dayData: any) => {
    if (dayData?.summary) {
      console.log('Load trades for day:', dayData.dateStr);
      // TODO: Navigate to trades page with date filter
    }
  };

  return (
    <Card className="card-shadow" data-testid="trading-calendar">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-foreground">
            Trading Calendar
          </CardTitle>
          <div className="flex items-center space-x-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={goToPreviousMonth}
              data-testid="button-previous-month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium text-foreground min-w-[100px] text-center" data-testid="calendar-month">
              {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </span>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={goToNextMonth}
              data-testid="button-next-month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="animate-pulse">
            <div className="grid grid-cols-7 gap-1 mb-4">
              {weekDays.map((day, i) => (
                <div key={i} className="h-8 bg-muted rounded"></div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {[...Array(35)].map((_, i) => (
                <div key={i} className="aspect-square bg-muted rounded"></div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-1">
              {weekDays.map((day, i) => (
                <div 
                  key={i} 
                  className="text-center text-xs font-medium text-muted-foreground py-2"
                  data-testid={`weekday-${i}`}
                >
                  {day}
                </div>
              ))}
            </div>
            
            {/* Calendar Days */}
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((dayData, i) => {
                if (!dayData) {
                  return <div key={i} className="aspect-square"></div>;
                }
                
                const { day, summary, isToday } = dayData;
                const pnl = summary ? Number(summary.totalPnl) : 0;
                const hasTrades = summary && summary.totalTradesCount > 0;
                
                return (
                  <div
                    key={i}
                    className={cn(
                      "aspect-square flex flex-col items-center justify-center p-1 rounded cursor-pointer transition-colors",
                      isToday 
                        ? "bg-primary text-primary-foreground" 
                        : hasTrades 
                        ? "hover:bg-accent" 
                        : "hover:bg-accent/50"
                    )}
                    onClick={() => handleDayClick(dayData)}
                    data-testid={`calendar-day-${day}`}
                  >
                    <span className={cn(
                      "text-sm font-medium",
                      isToday ? "text-primary-foreground" : "text-foreground"
                    )}>
                      {day}
                    </span>
                    {hasTrades && (
                      <div className={cn(
                        "w-1 h-1 rounded-full mt-1",
                        isToday 
                          ? "bg-primary-foreground" 
                          : pnl > 0 
                          ? "bg-success" 
                          : pnl < 0 
                          ? "bg-destructive" 
                          : "bg-muted-foreground"
                      )}></div>
                    )}
                  </div>
                );
              })}
            </div>
            
            {/* Legend */}
            <div className="flex items-center justify-between text-xs text-muted-foreground pt-4 border-t border-border">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-success rounded-full"></div>
                <span>Profitable</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-destructive rounded-full"></div>
                <span>Loss</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-muted-foreground rounded-full"></div>
                <span>No trades</span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

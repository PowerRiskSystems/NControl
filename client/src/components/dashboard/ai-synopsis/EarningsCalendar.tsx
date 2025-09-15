import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

interface EarningsEvent {
  symbol: string;
  company: string;
  date: string;
  time: string;
  epsEstimate: string;
  revenueEstimate: string;
  keyFocus: string;
}

interface EarningsCalendarProps {
  earnings: EarningsEvent[];
}

export const EarningsCalendar = ({ earnings }: EarningsCalendarProps) => {
  const getTimeColor = (time: string) => {
    switch(time.toLowerCase()) {
      case 'before open': return 'text-blue-700 bg-blue-100';
      case 'after close': return 'text-purple-700 bg-purple-100';
      case 'during market': return 'text-orange-700 bg-orange-100';
      default: return 'text-gray-700 bg-gray-100';
    }
  };

  return (
    <div>
      <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
        🏢 This Week's Earnings
        <Badge variant="outline" className="text-xs">
          {earnings.length} companies
        </Badge>
      </h4>
      
      {earnings?.length > 0 ? (
        <div className="space-y-3">
          {earnings.map((earning, index) => (
            <Card key={index} className="border border-gray-200">
              <CardContent className="p-3">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg text-gray-900">{earning.symbol}</span>
                    <Badge className={`text-xs font-medium ${getTimeColor(earning.time)}`}>
                      {earning.time}
                    </Badge>
                  </div>
                  <span className="text-sm text-gray-600">{earning.date}</span>
                </div>
                
                <h5 className="font-medium text-gray-800 mb-2">{earning.company}</h5>
                
                <div className="grid grid-cols-2 gap-4 text-sm mb-2">
                  <div>
                    <span className="font-medium text-gray-600">EPS Estimate:</span>
                    <div className="text-gray-900">{earning.epsEstimate}</div>
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Revenue Est:</span>
                    <div className="text-gray-900">{earning.revenueEstimate}</div>
                  </div>
                </div>
                
                <div className="text-xs text-gray-600 bg-gray-50 p-2 rounded">
                  <span className="font-medium">Key Focus:</span> {earning.keyFocus}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-6 text-gray-500 bg-gray-50 rounded-lg">
          <p className="text-sm">No major earnings scheduled for this week.</p>
        </div>
      )}
    </div>
  );
};
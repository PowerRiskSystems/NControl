import { Badge } from '@/components/ui/badge';

interface MarketEnvironmentProps {
  data: {
    summary: string;
    sentiment: "Bullish" | "Bearish" | "Neutral" | "Mixed";
    vixLevel?: string;
    keyThemes: string[];
  };
}

export const MarketEnvironment = ({ data }: MarketEnvironmentProps) => {
  const getSentimentColor = (sentiment: string) => {
    switch(sentiment?.toLowerCase()) {
      case 'bullish': return 'text-green-600 bg-green-50';
      case 'bearish': return 'text-red-600 bg-red-50';
      case 'mixed': return 'text-yellow-600 bg-yellow-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  return (
    <div className="bg-gray-50 rounded-lg p-4">
      <div className="flex justify-between items-start mb-3">
        <h4 className="font-semibold text-gray-900">Market Environment</h4>
        <Badge className={`text-xs font-medium ${getSentimentColor(data.sentiment)}`}>
          {data.sentiment}
        </Badge>
      </div>
      
      <p className="text-gray-700 mb-3">{data.summary}</p>
      
      <div className="flex flex-wrap gap-2">
        {data.keyThemes?.map((theme, index) => (
          <Badge key={index} variant="secondary" className="text-xs">
            {theme}
          </Badge>
        ))}
        {data.vixLevel && (
          <Badge variant="outline" className="text-xs">
            VIX: {data.vixLevel}
          </Badge>
        )}
      </div>
    </div>
  );
};
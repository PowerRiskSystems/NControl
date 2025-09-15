import { Badge } from '@/components/ui/badge';

interface TradingBiasProps {
  bias: {
    recommendation: string;
    favoredSetups: string[];
    sectorsToWatch: string[];
    levelsToWatch: string[];
  };
}

export const TradingBias = ({ bias }: TradingBiasProps) => (
  <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
      🎯 Trading Bias
    </h4>
    
    <p className="text-gray-700 mb-4 font-medium bg-white p-3 rounded border">
      {bias.recommendation}
    </p>
    
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
      {bias.favoredSetups?.length > 0 && (
        <div>
          <span className="font-medium text-gray-900 mb-2 block">Favored Setups:</span>
          <div className="space-y-1">
            {bias.favoredSetups.map((setup, index) => (
              <Badge key={index} variant="outline" className="mr-1 mb-1 text-xs">
                {setup}
              </Badge>
            ))}
          </div>
        </div>
      )}
      
      {bias.sectorsToWatch?.length > 0 && (
        <div>
          <span className="font-medium text-gray-900 mb-2 block">Sectors to Watch:</span>
          <div className="space-y-1">
            {bias.sectorsToWatch.map((sector, index) => (
              <Badge key={index} variant="secondary" className="mr-1 mb-1 text-xs">
                {sector}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {bias.levelsToWatch?.length > 0 && (
        <div>
          <span className="font-medium text-gray-900 mb-2 block">Key Levels:</span>
          <div className="space-y-1">
            {bias.levelsToWatch.map((level, index) => (
              <div key={index} className="text-xs bg-white p-2 rounded border">
                {level}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  </div>
);
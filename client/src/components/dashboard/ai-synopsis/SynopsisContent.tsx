import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  TrendingUp, 
  TrendingDown, 
  Minus,
  Calendar,
  Building2,
  Target,
  AlertTriangle,
  Lightbulb,
  User,
  ArrowRight
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SynopsisContentProps {
  synopsis: {
    marketEnvironment: {
      sentiment: 'bullish' | 'bearish' | 'neutral';
      description: string;
      keyFactors: string[];
    };
    economicEvents: {
      impact: 'high' | 'medium' | 'low';
      description: string;
      upcomingEvents: string[];
    };
    earnings: {
      impact: 'high' | 'medium' | 'low';
      description: string;
      keyCompanies: string[];
    };
    tradingRecommendations: {
      shortTerm: string[];
      riskFactors: string[];
      opportunities: string[];
    };
    personalizedInsights?: {
      strategyAlignment: string;
      riskAssessment: string;
      actionItems: string[];
    };
  };
}

export function SynopsisContent({ synopsis }: SynopsisContentProps) {
  const getSentimentIcon = (sentiment: string) => {
    switch (sentiment) {
      case 'bullish':
        return <TrendingUp className="h-4 w-4 text-green-600" />;
      case 'bearish':
        return <TrendingDown className="h-4 w-4 text-red-600" />;
      default:
        return <Minus className="h-4 w-4 text-gray-600" />;
    }
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'bullish':
        return 'border-green-200 bg-green-50';
      case 'bearish':
        return 'border-red-200 bg-red-50';
      default:
        return 'border-gray-200 bg-gray-50';
    }
  };

  const getImpactBadgeColor = (impact: string) => {
    switch (impact) {
      case 'high':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Market Environment */}
      <Card className={cn("border-2", getSentimentColor(synopsis.marketEnvironment.sentiment))}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            {getSentimentIcon(synopsis.marketEnvironment.sentiment)}
            Market Environment
            <Badge className={cn("text-xs ml-auto", getSentimentColor(synopsis.marketEnvironment.sentiment))}>
              {synopsis.marketEnvironment.sentiment.toUpperCase()}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-gray-700 leading-relaxed">
            {synopsis.marketEnvironment.description}
          </p>
          {synopsis.marketEnvironment.keyFactors.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2">
                Key Factors
              </h4>
              <ul className="space-y-1">
                {synopsis.marketEnvironment.keyFactors.map((factor, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <ArrowRight className="h-3 w-3 text-gray-400 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{factor}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Economic Events & Earnings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Economic Events */}
        <Card className="border-blue-200 bg-blue-50/50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4 text-blue-600" />
              Economic Events
              <Badge className={cn("text-xs ml-auto", getImpactBadgeColor(synopsis.economicEvents.impact))}>
                {synopsis.economicEvents.impact.toUpperCase()} IMPACT
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-gray-700">
              {synopsis.economicEvents.description}
            </p>
            {synopsis.economicEvents.upcomingEvents.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2">
                  Upcoming Events
                </h4>
                <ul className="space-y-1">
                  {synopsis.economicEvents.upcomingEvents.map((event, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <ArrowRight className="h-3 w-3 text-blue-400 mt-0.5 flex-shrink-0" />
                      <span className="text-gray-700">{event}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Earnings */}
        <Card className="border-purple-200 bg-purple-50/50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-purple-600" />
              Earnings
              <Badge className={cn("text-xs ml-auto", getImpactBadgeColor(synopsis.earnings.impact))}>
                {synopsis.earnings.impact.toUpperCase()} IMPACT
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-gray-700">
              {synopsis.earnings.description}
            </p>
            {synopsis.earnings.keyCompanies.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2">
                  Key Companies
                </h4>
                <div className="flex flex-wrap gap-1">
                  {synopsis.earnings.keyCompanies.map((company, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      {company}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Trading Recommendations */}
      <Card className="border-orange-200 bg-orange-50/50">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="h-4 w-4 text-orange-600" />
            Trading Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Short-term Opportunities */}
            <div>
              <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                <Lightbulb className="h-3 w-3" />
                Short-term
              </h4>
              <ul className="space-y-1">
                {synopsis.tradingRecommendations.shortTerm.map((rec, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <ArrowRight className="h-3 w-3 text-green-400 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{rec}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Risk Factors */}
            <div>
              <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                Risk Factors
              </h4>
              <ul className="space-y-1">
                {synopsis.tradingRecommendations.riskFactors.map((risk, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <ArrowRight className="h-3 w-3 text-red-400 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{risk}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Opportunities */}
            <div>
              <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                <Target className="h-3 w-3" />
                Opportunities
              </h4>
              <ul className="space-y-1">
                {synopsis.tradingRecommendations.opportunities.map((opp, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <ArrowRight className="h-3 w-3 text-blue-400 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{opp}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Personalized Insights */}
      {synopsis.personalizedInsights && (
        <Alert className="border-indigo-200 bg-indigo-50">
          <User className="h-4 w-4 text-indigo-600" />
          <AlertDescription className="space-y-3">
            <div>
              <h4 className="font-medium text-indigo-900 mb-1">Personalized Insights</h4>
              <div className="space-y-2 text-sm text-indigo-800">
                <div>
                  <span className="font-medium">Strategy Alignment: </span>
                  {synopsis.personalizedInsights.strategyAlignment}
                </div>
                <div>
                  <span className="font-medium">Risk Assessment: </span>
                  {synopsis.personalizedInsights.riskAssessment}
                </div>
                {synopsis.personalizedInsights.actionItems.length > 0 && (
                  <div>
                    <span className="font-medium">Action Items:</span>
                    <ul className="mt-1 space-y-1">
                      {synopsis.personalizedInsights.actionItems.map((item, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <ArrowRight className="h-3 w-3 text-indigo-500 mt-0.5 flex-shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
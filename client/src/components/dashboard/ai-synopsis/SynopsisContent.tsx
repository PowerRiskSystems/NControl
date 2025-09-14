import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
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
  ArrowRight,
  BarChart3,
  Shield,
  TrendingUpDown
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Weekly data interfaces
interface EventScenario {
  threshold: string;
  probability: string;
  marketImpact: string;
  tradingActions: string[];
}

interface EventScenarios {
  beat: EventScenario;
  miss: EventScenario;
  inline: EventScenario;
}

interface WeeklyEconomicEvent {
  event: string;
  releaseDate: string;
  importance: 'high' | 'medium' | 'low';
  forecast: string;
  previous?: string;
  scenarios: EventScenarios;
  marketSensitivity: string;
}

interface WeeklyEconomicEvents {
  weekSummary: string;
  keyEvents: WeeklyEconomicEvent[];
  overallImpact: 'high' | 'medium' | 'low';
}

interface WeeklyTradingRecommendations {
  weeklyFocus: string[];
  keyLevels: {
    asset: string;
    supportLevel: string;
    resistanceLevel: string;
    significance: string;
  }[];
  hedgingStrategies: string[];
  riskFactors: string[];
  opportunities: string[];
}

interface SynopsisContentProps {
  synopsis: {
    marketEnvironment: {
      sentiment: 'bullish' | 'bearish' | 'neutral';
      description: string;
      keyFactors: string[];
      // Weekly fields
      marketRegime?: 'good_news_is_bad_news' | 'bad_news_is_good_news' | 'growth_supportive' | 'risk_off';
      regimeDescription?: string;
      currentDrivers?: string[];
    };
    economicEvents: {
      impact: 'high' | 'medium' | 'low';
      description: string;
      upcomingEvents: string[];
      detailedEvents?: Array<{
        event: string;
        date: string;
        time?: string;
        impact: 'high' | 'medium' | 'low';
        country: string;
        forecast?: string;
        previous?: string;
        scenarios?: {
          beat: {
            threshold: string;
            marketImpact: string;
            tradingActions: string[];
          };
          miss: {
            threshold: string;
            marketImpact: string;
            tradingActions: string[];
          };
        };
      }>;
    } | WeeklyEconomicEvents;
    earnings: {
      impact: 'high' | 'medium' | 'low';
      description: string;
      keyCompanies: string[];
    };
    tradingRecommendations: {
      shortTerm: string[];
      riskFactors: string[];
      opportunities: string[];
    } | WeeklyTradingRecommendations;
    personalizedInsights?: {
      strategyAlignment: string;
      riskAssessment: string;
      actionItems: string[];
    };
    viewMode?: 'daily' | 'weekly';
  };
  viewMode?: 'daily' | 'weekly';
}

export function SynopsisContent({ synopsis, viewMode }: SynopsisContentProps) {
  const isWeeklyMode = viewMode === 'weekly' || synopsis.viewMode === 'weekly' || 'weekSummary' in synopsis.economicEvents;
  const weeklyEconomicEvents = isWeeklyMode ? synopsis.economicEvents as WeeklyEconomicEvents : null;
  const weeklyTradingRecs = isWeeklyMode ? synopsis.tradingRecommendations as WeeklyTradingRecommendations : null;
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

  const getRegimeIcon = (regime?: string) => {
    switch (regime) {
      case 'good_news_is_bad_news':
        return <TrendingDown className="h-4 w-4 text-red-600" />;
      case 'bad_news_is_good_news':
        return <TrendingUp className="h-4 w-4 text-green-600" />;
      case 'growth_supportive':
        return <TrendingUp className="h-4 w-4 text-blue-600" />;
      case 'risk_off':
        return <AlertTriangle className="h-4 w-4 text-orange-600" />;
      default:
        return <BarChart3 className="h-4 w-4 text-gray-600" />;
    }
  };

  const getScenarioBadgeColor = (type: 'beat' | 'miss' | 'inline') => {
    switch (type) {
      case 'beat':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'miss':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'inline':
        return 'bg-blue-100 text-blue-800 border-blue-200';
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
              {(synopsis.marketEnvironment?.sentiment || 'neutral').toUpperCase()}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-gray-700 leading-relaxed">
            {synopsis.marketEnvironment.description}
          </p>
          {(synopsis.marketEnvironment?.keyFactors || []).length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2">
                Key Factors
              </h4>
              <ul className="space-y-1">
                {(synopsis.marketEnvironment?.keyFactors || []).map((factor, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <ArrowRight className="h-3 w-3 text-gray-400 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{factor}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          
          {/* Market Regime Analysis (Weekly) */}
          {isWeeklyMode && synopsis.marketEnvironment.marketRegime && (
            <Alert className="border-indigo-200 bg-indigo-50/50">
              <div className="flex items-center gap-2 mb-2">
                {getRegimeIcon(synopsis.marketEnvironment.marketRegime)}
                <span className="font-medium text-indigo-900 text-sm">Market Regime Analysis</span>
              </div>
              <AlertDescription className="text-sm text-indigo-800">
                <div className="space-y-2">
                  <div>
                    <span className="font-medium">Current Regime: </span>
                    <Badge className="text-xs">
                      {(synopsis.marketEnvironment?.marketRegime || 'growth_supportive').replace(/_/g, ' ').toUpperCase()}
                    </Badge>
                  </div>
                  {synopsis.marketEnvironment.regimeDescription && (
                    <p>{synopsis.marketEnvironment.regimeDescription}</p>
                  )}
                  {synopsis.marketEnvironment.currentDrivers && synopsis.marketEnvironment.currentDrivers.length > 0 && (
                    <div>
                      <span className="font-medium">Key Drivers:</span>
                      <ul className="mt-1 space-y-1">
                        {synopsis.marketEnvironment.currentDrivers.map((driver, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <ArrowRight className="h-3 w-3 text-indigo-500 mt-0.5 flex-shrink-0" />
                            <span>{driver}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Economic Events Section */}
      {isWeeklyMode && weeklyEconomicEvents ? (
        /* Weekly Economic Events with Beat/Miss Scenarios */
        <Card className="border-blue-200 bg-blue-50/50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4 text-blue-600" />
              Weekly Economic Events
              <Badge className={cn("text-xs ml-auto", getImpactBadgeColor(weeklyEconomicEvents?.overallImpact || 'medium'))}>
                {(weeklyEconomicEvents?.overallImpact || 'medium').toUpperCase()} IMPACT
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4" data-testid="weekly-economic-events">
            <p className="text-sm text-gray-700">
              {weeklyEconomicEvents.weekSummary}
            </p>
            
            {/* Beat/Miss Scenarios Table */}
            {(weeklyEconomicEvents?.keyEvents || []).map((event, eventIndex) => (
              <div key={eventIndex} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-sm text-gray-900">{event.event}</h4>
                  <Badge className={cn("text-xs", getImpactBadgeColor(event.importance))}>
                    {(event?.importance || 'medium').toUpperCase()}
                  </Badge>
                </div>
                
                <div className="text-xs text-gray-600 space-x-4">
                  <span><strong>Date:</strong> {event.releaseDate}</span>
                  <span><strong>Forecast:</strong> {event.forecast}</span>
                  {event.previous && <span><strong>Previous:</strong> {event.previous}</span>}
                </div>
                
                <p className="text-xs text-gray-600 italic">{event.marketSensitivity}</p>
                
                {/* Scenarios Table */}
                <div className="overflow-x-auto">
                  <Table className="text-xs" data-testid={`event-scenarios-${eventIndex}`}>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs font-medium">Scenario</TableHead>
                        <TableHead className="text-xs font-medium">Threshold</TableHead>
                        <TableHead className="text-xs font-medium">Probability</TableHead>
                        <TableHead className="text-xs font-medium">Market Impact</TableHead>
                        <TableHead className="text-xs font-medium">Trading Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.entries(event?.scenarios || {}).map(([scenarioType, scenario]) => (
                        <TableRow key={scenarioType}>
                          <TableCell>
                            <Badge className={cn("text-xs", getScenarioBadgeColor(scenarioType as 'beat' | 'miss' | 'inline'))}>
                              {scenarioType.toUpperCase()}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs">{scenario.threshold}</TableCell>
                          <TableCell className="text-xs font-medium">{scenario.probability}</TableCell>
                          <TableCell className="text-xs">{scenario.marketImpact}</TableCell>
                          <TableCell className="text-xs">
                            <ul className="space-y-1">
                              {(scenario?.tradingActions || []).slice(0, 2).map((action: string, actionIndex: number) => (
                                <li key={actionIndex} className="flex items-start gap-1">
                                  <ArrowRight className="h-2 w-2 text-gray-400 mt-1 flex-shrink-0" />
                                  <span>{action}</span>
                                </li>
                              ))}
                            </ul>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : (
        /* Daily Economic Events & Earnings Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Economic Events */}
          <Card className="border-blue-200 bg-blue-50/50 md:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-blue-600" />
                Economic Events
                <Badge className={cn("text-xs ml-auto", getImpactBadgeColor((synopsis.economicEvents as any).impact))}>
                  {((synopsis.economicEvents as any)?.impact || 'medium').toUpperCase()} IMPACT
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-700">
                {(synopsis.economicEvents as any).description}
              </p>
              
              {/* Detailed Economic Events with Hit/Miss Scenarios */}
              {(synopsis.economicEvents as any).detailedEvents && (synopsis.economicEvents as any).detailedEvents.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2">
                    Today's Economic Calendar
                  </h4>
                  <div className="space-y-4">
                    {((synopsis.economicEvents as any).detailedEvents || []).map((event: any, eventIndex: number) => (
                      <div key={eventIndex} className="bg-white/60 p-3 rounded-md border border-blue-200">
                        <div className="flex items-center justify-between mb-2">
                          <h5 className="font-medium text-sm text-gray-900">{event.event}</h5>
                          <Badge className={cn("text-xs", getImpactBadgeColor(event.impact))}>
                            {event.impact.toUpperCase()}
                          </Badge>
                        </div>
                        
                        <div className="text-xs text-gray-600 space-x-4 mb-2">
                          <span><strong>Country:</strong> {event.country}</span>
                          {event.time && <span><strong>Time:</strong> {event.time}</span>}
                          {event.forecast && <span><strong>Forecast:</strong> {event.forecast}</span>}
                          {event.previous && <span><strong>Previous:</strong> {event.previous}</span>}
                        </div>

                        {/* Hit/Miss Scenarios for High Impact Events */}
                        {event.scenarios && event.impact === 'high' && (
                          <div className="mt-3 space-y-2" data-testid={`event-scenarios-${eventIndex}`}>
                            <h6 className="text-xs font-medium text-gray-700 uppercase tracking-wide">Market Scenarios</h6>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {/* Beat Scenario */}
                              <div className="bg-green-50 p-2 rounded border border-green-200">
                                <div className="flex items-center gap-1 mb-1">
                                  <TrendingUp className="h-3 w-3 text-green-600" />
                                  <span className="text-xs font-medium text-green-800">Beat ({event.scenarios.beat.threshold})</span>
                                </div>
                                <p className="text-xs text-gray-700 mb-1">{event.scenarios.beat.marketImpact}</p>
                                <ul className="space-y-1">
                                  {event.scenarios.beat.tradingActions.slice(0, 2).map((action: string, actionIndex: number) => (
                                    <li key={actionIndex} className="flex items-start gap-1 text-xs">
                                      <ArrowRight className="h-2 w-2 text-green-500 mt-1 flex-shrink-0" />
                                      <span className="text-gray-600">{action}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>

                              {/* Miss Scenario */}
                              <div className="bg-red-50 p-2 rounded border border-red-200">
                                <div className="flex items-center gap-1 mb-1">
                                  <TrendingDown className="h-3 w-3 text-red-600" />
                                  <span className="text-xs font-medium text-red-800">Miss ({event.scenarios.miss.threshold})</span>
                                </div>
                                <p className="text-xs text-gray-700 mb-1">{event.scenarios.miss.marketImpact}</p>
                                <ul className="space-y-1">
                                  {event.scenarios.miss.tradingActions.slice(0, 2).map((action: string, actionIndex: number) => (
                                    <li key={actionIndex} className="flex items-start gap-1 text-xs">
                                      <ArrowRight className="h-2 w-2 text-red-500 mt-1 flex-shrink-0" />
                                      <span className="text-gray-600">{action}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Fallback to simple list if no detailed events */}
              {(!(synopsis.economicEvents as any).detailedEvents || (synopsis.economicEvents as any).detailedEvents.length === 0) && (synopsis.economicEvents as any).upcomingEvents?.length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2">
                    Upcoming Events
                  </h4>
                  <ul className="space-y-1">
                    {((synopsis.economicEvents as any)?.upcomingEvents || []).map((event: string, index: number) => (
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

          {/* Earnings - now takes remaining space */}
          <div className="md:col-span-1 md:col-start-1 md:row-start-2">
            <Card className="border-purple-200 bg-purple-50/50 h-full">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Building2 className="h-4 w-4 text-purple-600" />
                  Earnings
                  <Badge className={cn("text-xs ml-auto", getImpactBadgeColor(synopsis.earnings.impact))}>
                    {(synopsis.earnings?.impact || 'medium').toUpperCase()} IMPACT
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-gray-700">
                  {synopsis.earnings.description}
                </p>
                {(synopsis.earnings?.keyCompanies || []).length > 0 && (
                  <div>
                    <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2">
                      Key Companies
                    </h4>
                    <div className="flex flex-wrap gap-1">
                      {(synopsis.earnings?.keyCompanies || []).map((company, index) => (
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

        </div>
      )}

      {/* Trading Recommendations */}
      <Card className="border-orange-200 bg-orange-50/50">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="h-4 w-4 text-orange-600" />
            {isWeeklyMode ? 'Weekly Trading Strategy' : 'Trading Recommendations'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4" data-testid="trading-recommendations">
          {isWeeklyMode && weeklyTradingRecs ? (
            /* Weekly Trading Recommendations */
            <div className="space-y-6">
              {/* Weekly Focus */}
              {(weeklyTradingRecs?.weeklyFocus || []).length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                    <TrendingUpDown className="h-3 w-3" />
                    Weekly Focus
                  </h4>
                  <ul className="space-y-1">
                    {(weeklyTradingRecs?.weeklyFocus || []).map((focus, index) => (
                      <li key={index} className="flex items-start gap-2 text-sm">
                        <ArrowRight className="h-3 w-3 text-blue-400 mt-0.5 flex-shrink-0" />
                        <span className="text-gray-700">{focus}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {/* Key Levels */}
              {(weeklyTradingRecs?.keyLevels || []).length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                    <BarChart3 className="h-3 w-3" />
                    Key Technical Levels
                  </h4>
                  <div className="space-y-2">
                    {(weeklyTradingRecs?.keyLevels || []).map((level, index) => (
                      <div key={index} className="bg-white/60 p-3 rounded-md border border-orange-200">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-sm">{level.asset}</span>
                          <Badge variant="outline" className="text-xs">{level.significance}</Badge>
                        </div>
                        <div className="text-xs text-gray-600 space-x-4">
                          <span><strong>Support:</strong> {level.supportLevel}</span>
                          <span><strong>Resistance:</strong> {level.resistanceLevel}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Hedging Strategies */}
              {(weeklyTradingRecs?.hedgingStrategies || []).length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                    <Shield className="h-3 w-3" />
                    Hedging Strategies
                  </h4>
                  <ul className="space-y-1">
                    {(weeklyTradingRecs?.hedgingStrategies || []).map((strategy, index) => (
                      <li key={index} className="flex items-start gap-2 text-sm">
                        <ArrowRight className="h-3 w-3 text-purple-400 mt-0.5 flex-shrink-0" />
                        <span className="text-gray-700">{strategy}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Risk Factors */}
                <div>
                  <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Risk Factors
                  </h4>
                  <ul className="space-y-1">
                    {(weeklyTradingRecs?.riskFactors || []).map((risk, index) => (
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
                    {(weeklyTradingRecs?.opportunities || []).map((opp, index) => (
                      <li key={index} className="flex items-start gap-2 text-sm">
                        <ArrowRight className="h-3 w-3 text-green-400 mt-0.5 flex-shrink-0" />
                        <span className="text-gray-700">{opp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            /* Daily Trading Recommendations */
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Short-term Opportunities */}
              <div>
                <h4 className="text-xs font-medium text-gray-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                  <Lightbulb className="h-3 w-3" />
                  Short-term
                </h4>
                <ul className="space-y-1">
                  {(synopsis.tradingRecommendations as any).shortTerm?.map((rec: string, index: number) => (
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
                  {(synopsis.tradingRecommendations as any).riskFactors?.map((risk: string, index: number) => (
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
                  {(synopsis.tradingRecommendations as any).opportunities?.map((opp: string, index: number) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <ArrowRight className="h-3 w-3 text-blue-400 mt-0.5 flex-shrink-0" />
                      <span className="text-gray-700">{opp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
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
                {(synopsis.personalizedInsights?.actionItems || []).length > 0 && (
                  <div>
                    <span className="font-medium">Action Items:</span>
                    <ul className="mt-1 space-y-1">
                      {(synopsis.personalizedInsights?.actionItems || []).map((item, index) => (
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
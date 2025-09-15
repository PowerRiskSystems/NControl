import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

interface EconomicEvent {
  time: string;
  event: string;
  impact: "High" | "Medium" | "Low";
  consensus: string;
  previous: string;
  scenarios: {
    beat: string;
    miss: string;
  };
}

interface EconomicEventsProps {
  events: EconomicEvent[];
}

export const EconomicEvents = ({ events }: EconomicEventsProps) => {
  const [openEvents, setOpenEvents] = useState<Set<number>>(new Set());

  const getImpactColor = (impact: string) => {
    switch(impact?.toLowerCase()) {
      case 'high': return 'text-red-700 bg-red-100 border-red-200';
      case 'medium': return 'text-yellow-700 bg-yellow-100 border-yellow-200';
      case 'low': return 'text-green-700 bg-green-100 border-green-200';
      default: return 'text-gray-700 bg-gray-100 border-gray-200';
    }
  };

  const toggleEvent = (index: number) => {
    const newOpenEvents = new Set(openEvents);
    if (newOpenEvents.has(index)) {
      newOpenEvents.delete(index);
    } else {
      newOpenEvents.add(index);
    }
    setOpenEvents(newOpenEvents);
  };

  return (
    <div>
      <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
        📅 Today's Economic Events
        <Badge variant="outline" className="text-xs">
          {events.length} events
        </Badge>
      </h4>
      
      {events?.length > 0 ? (
        <div className="space-y-3">
          {events.map((event, index) => (
            <Card key={index} className="border border-gray-200">
              <Collapsible
                open={openEvents.has(index)}
                onOpenChange={() => toggleEvent(index)}
              >
                <CollapsibleTrigger className="w-full">
                  <CardContent className="p-3">
                    <div className="flex justify-between items-start">
                      <div className="flex-1 text-left">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-gray-900">{event.event}</span>
                          <Badge className={`text-xs font-medium ${getImpactColor(event.impact)}`}>
                            {event.impact}
                          </Badge>
                        </div>
                        <div className="text-sm text-gray-600">
                          {event.time} • Consensus: {event.consensus} • Previous: {event.previous}
                        </div>
                      </div>
                      <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${
                        openEvents.has(index) ? 'rotate-180' : ''
                      }`} />
                    </div>
                  </CardContent>
                </CollapsibleTrigger>
                
                <CollapsibleContent>
                  <CardContent className="pt-0 px-3 pb-3">
                    <div className="border-t pt-3">
                      <div className="grid grid-cols-1 gap-2 text-xs">
                        <div className="text-green-700 bg-green-50 p-2 rounded">
                          <span className="font-medium">Beat scenario:</span> {event.scenarios.beat}
                        </div>
                        <div className="text-red-700 bg-red-50 p-2 rounded">
                          <span className="font-medium">Miss scenario:</span> {event.scenarios.miss}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-6 text-gray-500 bg-gray-50 rounded-lg">
          <p className="text-sm">No major economic events scheduled for today.</p>
        </div>
      )}
    </div>
  );
};
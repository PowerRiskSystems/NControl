import { aiResearchService } from './aiResearchService';

interface EconomicEvent {
  id: string;
  name: string;
  date: string;
  time: string; // EST format like "08:30"
  impact: 'high' | 'medium' | 'low';
  consensus?: string;
  previous?: string;
  actual?: string;
  currency: string;
  country: string;
}

interface MarketEvent {
  type: 'economic' | 'earnings' | 'fed_speaker' | 'market_hours';
  priority: 'high' | 'medium' | 'low';
  triggerTime: Date;
  followUpTime?: Date; // For post-event analysis
  eventData: any;
}

export class SmartUpdateService {
  private scheduledUpdates = new Map<string, NodeJS.Timeout>();
  private lastUpdateReasons = new Set<string>();

  constructor() {
    this.initializeDailySchedule();
  }

  /**
   * Determine if synopsis should update based on market conditions
   */
  shouldUpdate(forceRefresh = false): { shouldUpdate: boolean; reason: string; ttl: number } {
    if (forceRefresh) {
      return { shouldUpdate: true, reason: 'manual_refresh', ttl: this.getSmartTTL() };
    }

    const now = new Date();
    const reasons = [];

    // Market hours check
    if (this.isMarketHours(now)) {
      reasons.push('market_active');
    }

    // Upcoming events (next 30 minutes)
    const upcomingEvents = this.getUpcomingEvents(30);
    if (upcomingEvents.length > 0) {
      reasons.push(`upcoming_events_${upcomingEvents.length}`);
    }

    // Recent events needing post-analysis (last 15 minutes)
    const recentEvents = this.getRecentEventsNeedingAnalysis(15);
    if (recentEvents.length > 0) {
      reasons.push(`post_event_analysis_${recentEvents.length}`);
    }

    // Time-based updates (much less frequent)
    const lastUpdate = this.getLastUpdateTime();
    const timeSinceUpdate = now.getTime() - lastUpdate.getTime();
    const maxInterval = this.getMaxUpdateInterval();
    
    if (timeSinceUpdate > maxInterval) {
      reasons.push('time_interval_exceeded');
    }

    const shouldUpdate = reasons.length > 0;
    const reason = reasons.join(', ') || 'no_update_needed';
    
    return { 
      shouldUpdate, 
      reason, 
      ttl: this.getSmartTTL()
    };
  }

  /**
   * Smart cache TTL based on market conditions
   */
  private getSmartTTL(): number {
    const now = new Date();
    
    // Weekend/Holiday: 24 hours
    if (this.isWeekend(now) || this.isMarketHoliday(now)) {
      return 24 * 60 * 60 * 1000;
    }
    
    // Market closed: 8 hours
    if (!this.isMarketHours(now)) {
      return 8 * 60 * 60 * 1000;
    }
    
    // High impact events today: 30 minutes
    const todayEvents = this.getTodayEvents();
    const highImpactEvents = todayEvents.filter(e => e.impact === 'high');
    if (highImpactEvents.length > 0) {
      return 30 * 60 * 1000;
    }
    
    // Earnings season: 2 hours
    if (this.isEarningsSeason()) {
      return 2 * 60 * 60 * 1000;
    }
    
    // Normal market hours: 4 hours
    return 4 * 60 * 60 * 1000;
  }

  /**
   * Schedule pre-event updates (15 min before major events)
   */
  schedulePreEventUpdates(events: EconomicEvent[]) {
    events.forEach(event => {
      const eventTime = this.parseEventTime(event.date, event.time);
      const preEventTime = new Date(eventTime.getTime() - 15 * 60 * 1000); // 15 min before
      
      if (preEventTime > new Date() && event.impact === 'high') {
        const timeoutId = setTimeout(() => {
          this.triggerPreEventUpdate(event);
        }, preEventTime.getTime() - Date.now());
        
        this.scheduledUpdates.set(`pre_${event.id}`, timeoutId);
        console.log(`📅 Scheduled pre-event update for ${event.name} at ${preEventTime.toLocaleTimeString()}`);
      }
    });
  }

  /**
   * Schedule post-event analysis (5 min after events)
   */
  schedulePostEventAnalysis(events: EconomicEvent[]) {
    events.forEach(event => {
      const eventTime = this.parseEventTime(event.date, event.time);
      const postEventTime = new Date(eventTime.getTime() + 5 * 60 * 1000); // 5 min after
      
      if (event.impact === 'high') {
        const timeoutId = setTimeout(() => {
          this.triggerPostEventAnalysis(event);
        }, postEventTime.getTime() - Date.now());
        
        this.scheduledUpdates.set(`post_${event.id}`, timeoutId);
        console.log(`📊 Scheduled post-event analysis for ${event.name} at ${postEventTime.toLocaleTimeString()}`);
      }
    });
  }

  /**
   * Trigger pre-event update with scenarios
   */
  private async triggerPreEventUpdate(event: EconomicEvent) {
    console.log(`🚨 Pre-event update triggered for ${event.name}`);
    
    // Update all active users
    await this.updateAllActiveUsers('pre_event', {
      eventName: event.name,
      eventTime: event.time,
      consensus: event.consensus,
      previous: event.previous
    });
  }

  /**
   * Trigger post-event analysis with actual results
   */
  private async triggerPostEventAnalysis(event: EconomicEvent) {
    console.log(`📈 Post-event analysis triggered for ${event.name}`);
    
    // Fetch actual results (would integrate with data provider)
    const actualResult = await this.fetchActualResult(event);
    
    if (actualResult) {
      event.actual = actualResult.value;
      
      // Determine beat/miss
      const beatMiss = this.analyzeBeatMiss(event.consensus, event.actual);
      
      console.log(`📊 ${event.name}: ${beatMiss.status} (Actual: ${event.actual}, Consensus: ${event.consensus})`);
      
      // Update all active users with post-event analysis
      await this.updateAllActiveUsers('post_event', {
        eventName: event.name,
        actual: event.actual,
        consensus: event.consensus,
        previous: event.previous,
        beatMiss: beatMiss.status,
        impact: beatMiss.impact,
        marketReaction: beatMiss.marketReaction
      });
    }
  }

  /**
   * Daily schedule setup (market open, key times)
   */
  private initializeDailySchedule() {
    // Market open synopsis (9:30 AM EST)
    this.scheduleDaily('09:30', () => {
      console.log('🔔 Market open - generating daily synopsis');
      this.updateAllActiveUsers('market_open');
    });

    // Mid-day check (12:30 PM EST)
    this.scheduleDaily('12:30', () => {
      if (this.hasSignificantMarketMoves()) {
        console.log('📊 Mid-day significant moves detected');
        this.updateAllActiveUsers('midday_moves');
      }
    });

    // Market close summary (4:00 PM EST)
    this.scheduleDaily('16:00', () => {
      console.log('🏁 Market close - generating end-of-day summary');
      this.updateAllActiveUsers('market_close');
    });
  }

  /**
   * Update all active users (placeholder - would integrate with user management)
   */
  private async updateAllActiveUsers(trigger: string, eventData?: any) {
    try {
      // In a real implementation, this would:
      // 1. Get all users with active sessions
      // 2. Check their preferences 
      // 3. Generate personalized synopsis for each
      // 4. Optionally send push notifications
      
      console.log(`🔄 Triggering synopsis updates for all active users (trigger: ${trigger})`);
      
      // For now, just log that updates would occur
      this.lastUpdateReasons.add(trigger);
      
      // Clear old reasons (keep last 10)
      if (this.lastUpdateReasons.size > 10) {
        const reasonsArray = Array.from(this.lastUpdateReasons);
        this.lastUpdateReasons.clear();
        reasonsArray.slice(-10).forEach(reason => this.lastUpdateReasons.add(reason));
      }
      
    } catch (error) {
      console.error('Failed to update active users:', error);
    }
  }

  // Utility methods
  private isMarketHours(date: Date): boolean {
    const day = date.getDay(); // 0 = Sunday, 6 = Saturday
    if (day === 0 || day === 6) return false; // Weekend
    
    const hour = date.getHours();
    const minute = date.getMinutes();
    const timeInMinutes = hour * 60 + minute;
    
    // Market hours: 9:30 AM - 4:00 PM EST (convert to minutes)
    const marketOpen = 9 * 60 + 30; // 9:30 AM
    const marketClose = 16 * 60; // 4:00 PM
    
    return timeInMinutes >= marketOpen && timeInMinutes <= marketClose;
  }

  private isWeekend(date: Date): boolean {
    const day = date.getDay();
    return day === 0 || day === 6;
  }

  private isMarketHoliday(date: Date): boolean {
    // Simplified - would integrate with holiday calendar
    const holidays = [
      '2025-01-01', '2025-01-20', '2025-02-17', '2025-05-26',
      '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25'
    ];
    const dateStr = date.toISOString().split('T')[0];
    return holidays.includes(dateStr);
  }

  private parseEventTime(date: string, time: string): Date {
    const eventDate = new Date(date);
    const [hours, minutes] = time.split(':').map(Number);
    eventDate.setHours(hours, minutes, 0, 0);
    return eventDate;
  }

  private scheduleDaily(time: string, callback: () => void) {
    const [hours, minutes] = time.split(':').map(Number);
    const now = new Date();
    const scheduledTime = new Date();
    scheduledTime.setHours(hours, minutes, 0, 0);
    
    if (scheduledTime <= now) {
      scheduledTime.setDate(scheduledTime.getDate() + 1);
    }
    
    const delay = scheduledTime.getTime() - now.getTime();
    setTimeout(() => {
      callback();
      // Schedule for next day
      setInterval(callback, 24 * 60 * 60 * 1000);
    }, delay);
  }

  // Placeholder methods (would integrate with real data)
  private getUpcomingEvents(minutes: number): EconomicEvent[] { return []; }
  private getRecentEventsNeedingAnalysis(minutes: number): EconomicEvent[] { return []; }
  private getTodayEvents(): EconomicEvent[] { return []; }
  private isEarningsSeason(): boolean { return false; }
  private hasSignificantMarketMoves(): boolean { return false; }
  private getLastUpdateTime(): Date { return new Date(Date.now() - 2 * 60 * 60 * 1000); }
  private getMaxUpdateInterval(): number { return 4 * 60 * 60 * 1000; } // 4 hours
  
  private async fetchActualResult(event: EconomicEvent) {
    // Would integrate with economic data provider
    return { value: '2.1%' }; // Mock
  }

  private analyzeBeatMiss(consensus?: string, actual?: string) {
    // Would parse and compare numeric values
    return {
      status: 'beat' as 'beat' | 'miss' | 'inline',
      impact: 'positive' as 'positive' | 'negative' | 'neutral',
      marketReaction: 'Dollar strength expected, bond yields up'
    };
  }

  // Public interface
  getLastUpdateReasons(): string[] {
    return Array.from(this.lastUpdateReasons);
  }

  clearScheduledUpdates() {
    this.scheduledUpdates.forEach(timeout => clearTimeout(timeout));
    this.scheduledUpdates.clear();
  }
}

export const smartUpdateService = new SmartUpdateService();
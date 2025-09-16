# TradeFlow Charting Module - Product Requirements Document (UPDATED)

## 🎯 Executive Summary

**Module Name**: Real-Time Trading Charts  
**Priority**: High  
**Timeline**: 2-3 weeks development  
**Integration Point**: New dedicated charts page accessible via left navigation panel  

**Purpose**: Add professional-grade real-time charting capabilities as a standalone page in TradeFlow, providing clean and simple chart analysis with persistent user preferences.

---

## 🗂️ Navigation & Page Structure

### **Left Panel Navigation**
- Add new **"Charts"** menu item in existing left navigation
- Icon: 📈 (or similar chart icon)
- Position: Below "Analytics" in navigation hierarchy
- Access: Available to all authenticated users

### **Standalone Charts Page**
- **Full-screen layout** - Charts page takes full viewport
- **Independent from dashboard** - Separate page with own state management
- **Clean interface** - Focus entirely on chart analysis
- **Responsive design** - Works on desktop and tablet

---

## 📊 Core Chart Functionality

### **Chart Library & Display**
- **TradingView Lightweight Charts v4.0.x** - Professional candlestick charts (stable version)
- **Real-time updates** - Live price data via WebSocket
- **Smooth performance** - 60fps rendering with canvas optimization
- **Theme integration** - Match existing TradeFlow color scheme

### **Timeframe Controls**
```
Available Timeframes:
├─ 1m (1 minute)
├─ 5m (5 minutes)  
├─ 15m (15 minutes)
├─ 1h (1 hour)
└─ 1d (1 day)
```

### **Basic Technical Indicators**
- **Volume** - Always displayed below price chart
- **Simple Moving Averages** - 20, 50, 200 period options
- **RSI** - Relative Strength Index in separate panel
- **Toggle controls** - Easy on/off for each indicator

---

## 🎯 Symbol Management & Contract Handling

### **Contract Type Tabs**
**Tab 1: Mini Contracts**
```
ES - E-mini S&P 500 (ESZ24, ESH25, ESM25...)
NQ - E-mini Nasdaq-100 (NQZ24, NQH25, NQM25...)
YM - E-mini Dow Jones (YMZ24, YMH25, YMM25...)
RTY - E-mini Russell 2000 (RTYZ24, RTYH25, RTYM25...)
```

**Tab 2: Micro Contracts**  
```
MES - Micro E-mini S&P 500 (MESZ24, MESH25, MESM25...)
MNQ - Micro E-mini Nasdaq-100 (MNQZ24, MNQH25, MNQM25...)
MYM - Micro E-mini Dow Jones (MYMZ24, MYMH25, MYMM25...)
M2K - Micro E-mini Russell 2000 (M2KZ24, M2KH25, M2KM25...)
```

### **Contract Expiration Management**
- **Front Month Default** - Always show the most liquid (front month) contract
- **Auto-Rollover** - Automatically switch to next contract 7 days before expiration
- **Expiration Warning** - Show notification when current contract expires soon
- **Manual Override** - Allow user to select specific contract months
- **Symbol Display** - Show both generic (ES) and specific (ESZ24) symbols

### **Symbol Dropdown Interface**
- **Tabbed layout** - Easy switching between Mini/Micro contracts
- **Search functionality** - Type to filter symbols
- **Real-time prices** - Show current price in dropdown
- **Contract info** - Display expiration dates and roll dates
- **Quick selection** - One-click symbol switching

---

## 💾 State Persistence & User Preferences (UPDATED - Live-First Approach)

### **Session Memory (Critical Requirement)**
**Save on user logout/session end:**
- **Last viewed symbol** - Resume with same contract
- **Active timeframe** - Remember user's preferred timeframe
- **Technical indicators** - Which indicators were enabled
- **Chart display settings** - Zoom level and preferred time range

**Restore on user login:**
- **Automatic restoration** - Charts page loads with previous settings
- **Always live mode** - Start showing current market data (never historical position)
- **Seamless experience** - No need to reconfigure each session

### **Database Schema (Replit DB) - UPDATED**
```javascript
user_chart_preferences: {
  [userId]: {
    lastSymbol: "ES",             // Last viewed symbol (generic)
    contractType: "mini",         // "mini" or "micro"
    timeframe: "5m",             // Last selected timeframe
    indicators: {                // Enabled indicators
      volume: true,
      sma20: false,
      sma50: true,
      sma200: false,
      rsi: true
    },
    chartView: {                 // Chart display settings
      zoom: 1.5,                 // Zoom level to restore
      viewMode: "live",          // Always start in "live" mode
      preferredTimeRange: "4h"   // How much history to show (1h, 4h, 8h, 1d)
    },
    contractSettings: {          // Futures contract handling
      autoRollover: true,        // Auto-switch to front month
      showExpirationWarning: true, // Warn 7 days before expiry
      preferredMonth: "front",   // "front" | "back" | "specific"
      manualContract: null       // User-selected specific contract (ESZ24)
    },
    lastUpdated: "2025-09-15T10:30:00Z"
  }
}
```

### **Chart State Behavior Clarification**

**When user opens Charts page:**
1. Load saved symbol + timeframe + indicators
2. **Always start in "live" mode** showing current market
3. Apply saved zoom level and time range (e.g., show last 4 hours)
4. Chart auto-scrolls with new real-time candles
5. Handle contract rollover automatically if needed

**When user scrolls back in historical data:**
1. Chart switches to "historical" mode temporarily
2. Pause real-time updates
3. Show "Return to Live" button in UI
4. **Do not save** historical scroll position (temporary exploration only)

**When user clicks "Return to Live":**
1. Resume real-time updates
2. Auto-scroll to show latest candles
3. Continue live mode behavior

---

## 🛠️ Technical Implementation

### **Core Technologies**
- **Frontend**: React with existing TradeFlow components
- **Chart Library**: TradingView Lightweight Charts v4.0.x (stable)
- **Real-Time Data**: Alpaca Market Data API (WebSocket) - best free futures data
- **State Management**: React useState + useEffect for persistence
- **Database**: Replit Database for user preferences
- **Styling**: Existing TradeFlow theme/CSS framework

### **Data Pipeline**
```
Alpaca WebSocket → Chart Data Processor → TradingView Chart → UI Display
                                      ↓
                   Contract Rollover Logic → User Preferences → Replit Database
```

### **Alpaca Futures Symbol Mapping**
```javascript
// Generic to Alpaca symbol mapping
const symbolMapping = {
  'ES': 'ES.FUT',    // E-mini S&P 500
  'NQ': 'NQ.FUT',    // E-mini Nasdaq-100
  'YM': 'YM.FUT',    // E-mini Dow Jones
  'RTY': 'RTY.FUT',  // E-mini Russell 2000
  'MES': 'MES.FUT',  // Micro E-mini S&P 500
  'MNQ': 'MNQ.FUT',  // Micro E-mini Nasdaq-100
  'MYM': 'MYM.FUT',  // Micro E-mini Dow Jones
  'M2K': 'M2K.FUT'   // Micro E-mini Russell 2000
}
```

### **Performance Requirements**
- **Page load time**: <2 seconds on first visit
- **Symbol switching**: <500ms transition time  
- **Real-time updates**: <100ms latency from market data
- **Memory usage**: <400MB for chart history and real-time data (realistic estimate)

---

## 🎨 Design & User Experience

### **Layout Structure**
```
┌─────────────────────────────────────────────────────────┐
│ TradeFlow Header (existing)                             │
├───────────┬─────────────────────────────────────────────┤
│           │ Symbol Dropdown [Mini] [Micro]   [Live🔴]  │
│ Left      │ ES (ESZ24) - $4,567.25          Exp: Dec 20 │
│ Nav       │ ┌─ Chart Area ────────────┐  Timeframes:    │
│ Panel     │ │ (Live Mode)             │  [1m][5m*][15m] │
│ (existing)│ │ Real-time candles       │                 │
│           │ │ Auto-scrolling          │  Indicators:    │
│           │ └─────────────────────────┘  [Vol*][SMA][RSI*]│
│           │                            [Return to Live] │
└───────────┴─────────────────────────────────────────────┘
```

### **Live vs Historical Mode Indicators**
- **Live Mode**: Red dot indicator, auto-scrolling enabled
- **Historical Mode**: Paused indicator, "Return to Live" button visible
- **Contract Info**: Show expiration date and days until rollover

### **Color Scheme Integration**
- **Match existing TradeFlow theme** - Use current CSS variables
- **Chart colors**:
  - Bullish candles: Green (#10b981 or existing success color)
  - Bearish candles: Red (#ef4444 or existing error color)  
  - Background: Match current page background
  - Grid lines: Subtle gray matching current borders
- **Contract expiration warnings**: Yellow/amber color for upcoming expiries

### **Interactive Elements**
- **Hover effects** - Consistent with existing TradeFlow buttons
- **Loading states** - Show skeleton/spinner while data loads
- **Error handling** - Display user-friendly messages for connection issues
- **Responsive behavior** - Graceful degradation on smaller screens
- **Contract rollover notifications** - Non-intrusive alerts for contract changes

---

## 🚀 Development Phases

### **Phase 1: Basic Chart Display (Week 1)**
- Set up new Charts page route and navigation
- Integrate TradingView Lightweight Charts v4.0.x
- Connect Alpaca WebSocket for real-time data
- Basic symbol dropdown with ES/NQ symbols
- Implement live-first chart state behavior

### **Phase 2: Contract Management (Week 2)**  
- Implement tabbed Mini/Micro contract interface
- Add contract expiration handling and rollover logic
- Create symbol switching functionality
- Add timeframe controls (1m, 5m, 15m, 1h, 1d)
- Build contract information display

### **Phase 3: Persistence & Polish (Week 3)**
- Implement user preference saving/loading with live-first approach
- Add basic technical indicators (Volume, SMA, RSI)
- Theme integration and visual polish
- Contract rollover notifications
- Testing and bug fixes

---

## ✅ Success Criteria

### **Functional Requirements Met**
- ✅ Charts accessible via left navigation panel
- ✅ Real-time price data for all 8 futures contracts with proper expiration handling
- ✅ User preferences persist between sessions (live-first approach)
- ✅ Professional chart interface matching TradeFlow design
- ✅ Responsive performance with smooth real-time updates
- ✅ Automatic contract rollover with user notifications

### **User Experience Goals**
- ✅ **Intuitive navigation** - Easy to find and use charts
- ✅ **Fast symbol switching** - Quick analysis of different contracts  
- ✅ **Consistent live data** - Always opens to current market conditions
- ✅ **Contract awareness** - Clear indication of which contract is displayed
- ✅ **Clean interface** - Focus on chart analysis without distractions
- ✅ **Reliable data** - Consistent real-time market updates with fallback handling

---

## 📋 Technical Notes

### **API Integration**
- **Alpaca Market Data API** - Free tier provides real-time futures data
- **WebSocket connection** - Maintains persistent connection for live updates
- **Contract rollover handling** - Monitor expiration dates and auto-switch
- **Error handling** - Graceful fallback if real-time connection fails
- **Rate limiting** - Respect API limits and implement appropriate throttling

### **Database Considerations**
- **Lightweight storage** - User preferences are small data objects
- **Fast retrieval** - Preferences loaded on Charts page mount
- **Contract tracking** - Store both generic and specific contract preferences
- **Automatic cleanup** - Remove old preferences after 90 days of inactivity

This updated PRD addresses the critical issues identified in the original version and provides clear guidance for implementing a professional charting module with proper futures contract handling and live-first user experience.
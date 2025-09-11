# TradeFlow Strategy Tracker - Claude Code CLI Reference

## Project Overview

TradeFlow is a single-user trading strategy tracker application built to analyze the performance of trading strategies using tags. The app helps traders identify which strategy tag combinations perform best by tracking actual trades versus documented trades, providing comprehensive analytics and performance insights.

**Key Features:**
- Trade creation and management with strategy tag classification
- Strategy performance analytics with P&L tracking
- Dashboard with daily summaries and calendar views
- Strategy combinations analysis
- CSV import functionality for trade data
- Real-time charts and data visualization

## Technical Stack

### Frontend (Client)
- **Framework**: React 18.3.1 with TypeScript
- **Build Tool**: Vite 5.4.19 with HMR and development server
- **Routing**: Wouter 3.3.5 for client-side routing
- **State Management**: Zustand 5.0.8 for global state, TanStack Query for server state
- **UI Components**: Radix UI primitives with shadcn/ui design system
- **Styling**: Tailwind CSS 3.4.17 with CSS custom properties
- **Forms**: React Hook Form 7.55.0 with Zod validation
- **Charts**: Recharts 2.15.2 for data visualization
- **Icons**: Lucide React 0.453.0

### Backend (Server)
- **Framework**: Express.js 4.21.2 with TypeScript
- **Database**: PostgreSQL with Neon serverless (via Drizzle ORM 0.39.1)
- **Authentication**: Simplified email-based auth with Express sessions
- **Validation**: Zod 3.24.2 for runtime type validation
- **API**: RESTful endpoints organized by resource

### Development Environment
- **Runtime**: Node.js 20.12.2
- **Package Manager**: NPM
- **Development Server**: `npm run dev` (starts both frontend and backend)
- **Database Migrations**: Drizzle Kit with `npm run db:push`

## Project Structure

```
/
├── client/                     # React frontend application
│   ├── src/
│   │   ├── components/         # React components organized by feature
│   │   │   ├── dashboard/      # Dashboard-specific components
│   │   │   ├── trades/         # Trade management components
│   │   │   ├── strategies/     # Strategy analytics components
│   │   │   ├── import/         # CSV import components
│   │   │   └── ui/             # Reusable UI components (shadcn/ui)
│   │   ├── pages/              # Main page components
│   │   ├── lib/                # Utility functions and configurations
│   │   ├── hooks/              # Custom React hooks
│   │   └── services/           # API service layer
│   └── index.html              # Vite entry point
├── server/                     # Express.js backend
│   ├── index.ts                # Server entry point
│   ├── routes.ts               # API route definitions
│   ├── storage.ts              # Data storage abstraction layer
│   ├── middleware.ts           # Express middleware
│   └── vite.ts                 # Vite integration for development
├── shared/                     # Shared types and schemas
│   └── schema.ts               # Database schema and TypeScript types
├── package.json                # Dependencies and scripts
├── vite.config.ts              # Vite configuration
├── tailwind.config.ts          # Tailwind CSS configuration
├── drizzle.config.ts           # Drizzle ORM configuration
└── tsconfig.json               # TypeScript configuration
```

## Database Schema

### Core Tables

**users**
- Primary table for user management (currently single-user MVP)
- Fields: id (UUID), email, name, timestamps

**trades**
- Core entity storing all trade information
- Fields: id, userId, symbol, side, quantity, entryPrice, exitPrice, entryTime, exitTime, tradeDate, pnl, commission, strategyTags (array), isActual, notes, screenshots, timestamps
- **Critical**: strategyTags is a text array field for tag classification

**strategyTags**
- Individual strategy tag performance metrics
- Fields: id, userId, tagName, usageCount, totalTrades, totalPnl (decimal as string), winCount, timestamps
- **Key**: Aggregates performance data for each unique strategy tag

**strategyCombinations**
- Pre-computed performance metrics for tag combinations
- Fields: id, userId, tagCombination (array), combinationHash, totalTrades, winCount, totalPnl, avgPnl, winRate, profitFactor, actual/documented splits, updatedAt
- **Key**: Tracks performance of strategy tag combinations

**dailySummaries**
- Aggregated daily trading statistics
- Fields: id, userId, tradeDate, actual/documented trade counts and P&L, topStrategies, timestamps

**importLogs**
- Audit trail for CSV imports
- Fields: id, userId, filename, rowsProcessed, rowsImported, rowsFailed, errorDetails, importType, createdAt

### Important Schema Notes
- All IDs are UUIDs with `gen_random_uuid()` defaults
- Decimal fields (P&L, prices) stored as strings for precision
- Strategy tags stored as text arrays in PostgreSQL
- Foreign key relationships with cascade deletes

## API Endpoints

### Core Routes

**Trades** (`/api/trades`)
- GET `/` - List all trades with filtering
- POST `/` - Create new trade (triggers strategy analytics updates)
- GET `/:id` - Get specific trade
- PUT `/:id` - Update trade
- DELETE `/:id` - Delete trade (triggers strategy analytics decrements)

**Strategies** (`/api/strategies`)
- GET `/tags` - Get strategy tag performance metrics
- GET `/combinations` - Get strategy combination performance metrics

**Dashboard** (`/api/dashboard`)
- GET `/stats` - Get overall statistics (total P&L, win rate, trade counts)
- GET `/chart-data` - Get daily P&L data for charts
- GET `/calendar/:year/:month` - Get calendar data for specific month

**Import** (`/api/import`)
- POST `/csv` - Import trades from CSV file

### Response Formats
All API responses follow the pattern:
```json
{
  "trades": [...],          // For data responses
  "stats": {...},           // For dashboard stats
  "message": "Success",     // For operation confirmations
  "error": "Error message"  // For error responses
}
```

## Storage Architecture

The application uses a dual storage system for reliability:

### DatabaseStorage (Primary)
- Uses Drizzle ORM with PostgreSQL via Neon
- Handles all CRUD operations with proper transactions
- Automatic strategy analytics updates via `updateStrategyAnalytics()`
- Graceful fallback to MemStorage on connection failures

### MemStorage (Fallback)
- In-memory storage implementation
- Maintains same interface as DatabaseStorage
- Used when database connection fails
- Ensures application remains functional

### Key Storage Methods
- `createTrade()` - Creates trade and updates strategy analytics
- `deleteTrade()` - Deletes trade and decrements strategy analytics
- `updateStrategyAnalytics()` - Updates both individual tags and combinations
- `decrementStrategyAnalytics()` - Decrements analytics when trades are deleted

## Recent Critical Fixes

### Strategy Analytics System (Recently Fixed)
**Problem**: Strategy analytics weren't updating when trades were created/deleted
**Root Cause**: Multiple schema mismatches and logic errors
**Solutions Applied**:
1. Fixed field name mismatches (`winningTrades` → `winCount`)
2. Corrected type mismatches (numeric values stored as strings for decimal fields)
3. Fixed `isWin` calculation (was hardcoded `true`, now calculated from P&L)
4. Added proper decrement functions for trade deletion
5. Enhanced TagInput component to handle comma-separated tags

### Cache Invalidation (Fixed)
**Problem**: Dashboard stats didn't update immediately after trade operations
**Solution**: Aligned query keys between API calls and React Query cache

### Tag Input Enhancement (Fixed)
**Problem**: Users couldn't enter multiple tags with comma separation
**Solution**: Enhanced TagInput component to split comma-separated input and create multiple tags

## Common Issues and Debugging

### Strategy Analytics Not Updating
**Symptoms**: Dashboard shows updated P&L but strategy pages remain empty
**Check**:
1. Verify `strategyTags` field in trades table contains array data
2. Check that `updateStrategyAnalytics()` is called after trade creation
3. Ensure `isWin` is calculated correctly from P&L value
4. Verify field names match schema (`winCount` not `winningTrades`)

### Database Connection Issues
**Symptoms**: "Database connection failed, falling back to MemStorage" in logs
**Behavior**: Application continues working with in-memory storage
**Resolution**: Check DATABASE_URL environment variable and Neon connection

### Type Errors in Storage Operations
**Common Issue**: Mixing string/number types for decimal fields
**Solution**: Always convert decimal values to strings before database operations
```typescript
// Correct
totalPnl: (Number(existing.totalPnl || 0) + pnl).toString()

// Incorrect
totalPnl: Number(existing.totalPnl || 0) + pnl
```

### React Query Cache Issues
**Symptoms**: UI doesn't update after mutations
**Check**: Ensure proper cache invalidation in mutations
```typescript
await queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
```

## Development Workflow

### Starting Development
```bash
npm run dev  # Starts both frontend (Vite) and backend (Express)
```

### Database Operations
```bash
npm run db:push        # Sync schema changes
npm run db:push --force  # Force sync if conflicts
```

### Key Development Commands
```bash
npm run build     # Production build
npm run start     # Production server
npm run check     # TypeScript checking
```

### Testing Strategy Analytics
1. Create a trade with strategy tags via the UI
2. Check dashboard for updated P&L
3. Navigate to strategies page to verify individual tag and combination metrics
4. Delete the trade and verify metrics decrement correctly

## Environment Variables

**Required**:
- `DATABASE_URL` - PostgreSQL connection string (Neon)
- `ANTHROPIC_API_KEY` - For Claude Code CLI integration

**Development**:
- `NODE_ENV=development` - Enables development features

## UI Component Architecture

### Key Components
- `NewTradeModal` - Trade creation form with TagInput
- `TagInput` - Enhanced input for comma-separated strategy tags
- `StrategyTagsView` - Displays individual tag performance
- `StrategyCombinationsView` - Shows combination performance
- `DashboardStats` - Overview metrics and charts

### Data Flow
1. User creates trade → TagInput processes tags → API call with strategyTags array
2. Backend stores trade → Updates strategy analytics → Triggers cache invalidation
3. Frontend refetches data → UI updates with new metrics

## Performance Considerations

- Strategy combinations are pre-computed to avoid expensive joins
- React Query provides intelligent caching with background updates
- Database uses proper indexes on frequently queried columns
- Bundle splitting via Vite for optimal loading

## Error Handling

The application implements graceful error handling:
- Database failures fall back to in-memory storage
- API errors are caught and displayed to users
- Form validation prevents invalid data submission
- Strategy analytics failures don't break core trade functionality

This reference should help Claude Code CLI understand the project structure, identify common issues, and provide targeted assistance for debugging and feature development.
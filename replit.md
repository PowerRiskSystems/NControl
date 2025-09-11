# TradeFlow Strategy Tracker

## Overview

TradeFlow is a single-user trading strategy tracker built to analyze the performance of user-defined trading strategies using tags. The application helps traders identify which combination of strategy tags perform best by tracking actual trades versus documented (but not taken) trades. The system provides comprehensive analytics, performance charts, and strategy recommendations to optimize trading decisions.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built using React with Vite as the build tool. The architecture follows a component-based approach with clear separation of concerns:

- **State Management**: Zustand for global state management, providing a simple and lightweight alternative to Redux
- **Routing**: Wouter for client-side routing, offering a minimal footprint
- **UI Components**: Radix UI primitives with shadcn/ui design system for consistent, accessible components
- **Styling**: Tailwind CSS with CSS custom properties for theming
- **Forms**: React Hook Form with Zod validation for type-safe form handling
- **Data Fetching**: TanStack Query (React Query) for server state management and caching

The component structure is organized by feature areas (dashboard, trades, strategies, import) with shared UI components and layouts. The application uses TypeScript throughout for type safety.

### Backend Architecture
The backend follows a REST API design using Express.js with TypeScript:

- **API Layer**: RESTful endpoints organized by resource (trades, strategies, auth, dashboard)
- **Data Storage**: Storage abstraction layer providing clean interfaces for database operations
- **Middleware**: Request logging, error handling, and basic authentication middleware
- **Development Setup**: Vite integration for development with hot reloading and error overlays

The backend serves both API endpoints and static files in production, with development mode providing enhanced debugging capabilities.

### Database Design
The application uses PostgreSQL with Drizzle ORM for type-safe database operations:

- **Users Table**: Simple user management for single-user MVP
- **Trades Table**: Core entity storing all trade information including entry/exit prices, timestamps, P&L, and strategy tags
- **Strategy Tags Table**: Metadata about individual strategy tags with usage statistics
- **Strategy Combinations Table**: Pre-computed performance metrics for tag combinations
- **Daily Summaries Table**: Aggregated daily trading statistics for performance tracking
- **Import Logs Table**: Audit trail for CSV imports and data processing

The schema uses UUID primary keys and includes proper foreign key relationships with cascade deletes.

### Data Flow Architecture
The application follows a unidirectional data flow:

1. **Client Actions**: User interactions trigger API calls through the service layer
2. **API Processing**: Express routes handle requests, validate data, and interact with storage
3. **Database Operations**: Storage layer abstracts database operations using Drizzle ORM
4. **Response Caching**: React Query caches responses and manages background updates
5. **UI Updates**: Components reactively update based on cached data changes

### Authentication & Authorization
The current implementation uses a simplified authentication system suitable for single-user MVP:

- Basic email-based authentication without password hashing (development only)
- Default demo user creation for immediate access
- Session management handled through HTTP cookies
- All API endpoints assume authenticated user context

### Performance & Optimization
The architecture includes several performance optimizations:

- **Bundle Splitting**: Vite handles code splitting and lazy loading
- **Database Indexing**: Strategic indexes on frequently queried columns (user_id, trade_date, strategy tags)
- **Query Optimization**: Pre-computed strategy combinations to avoid expensive joins
- **Caching**: React Query provides intelligent caching with background updates
- **Asset Optimization**: Image optimization and font loading strategies

## External Dependencies

### Database & Storage
- **Neon Database**: Serverless PostgreSQL database with automatic scaling
- **Drizzle ORM**: Type-safe database toolkit with migrations support
- **Connect-pg-simple**: PostgreSQL session store for Express sessions

### Frontend Libraries
- **React**: Core UI library with hooks and functional components
- **Vite**: Build tool and development server with fast HMR
- **Radix UI**: Headless UI primitives for accessible components
- **shadcn/ui**: Pre-built component library based on Radix UI
- **TanStack Query**: Server state management and caching
- **Recharts**: Data visualization library for charts and graphs
- **React Hook Form**: Form state management with validation
- **Zustand**: Lightweight state management
- **Tailwind CSS**: Utility-first CSS framework
- **date-fns**: Date manipulation and formatting utilities

### Backend Dependencies
- **Express.js**: Web application framework
- **TypeScript**: Static type checking throughout the stack
- **Zod**: Runtime type validation and schema definition
- **ESBuild**: Fast JavaScript bundler for production builds

### Development & Build Tools
- **Replit**: Cloud development environment and hosting platform
- **Replit Cartographer**: Development mode enhancements
- **Runtime Error Modal**: Enhanced error reporting in development
- **PostCSS**: CSS processing with Tailwind and Autoprefixer

### Chart & Visualization
- **Recharts**: React charting library for performance visualization
- **Lucide React**: Icon library with consistent design
- **Embla Carousel**: Touch-friendly carousel component
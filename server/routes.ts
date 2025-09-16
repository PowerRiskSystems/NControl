import type { Express } from "express";
import { createServer, type Server } from "http";
import { getStorage } from "./storage";
import { insertTradeSchema, insertUserSchema } from "@shared/schema";
import { aiResearchService } from "./services/aiResearchService";
import AlpacaMarketDataService from "./services/alpacaMarketDataService";
import { z } from "zod";

// Custom error types for authentication
class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  const storage = await getStorage();
  const marketDataService = new AlpacaMarketDataService();
  
  // Helper function to get current user from session
  async function getCurrentUser(req: any) {
    if (!req?.session?.userId) {
      throw new AuthError("User not authenticated");
    }
    
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      throw new AuthError("User not found");
    }
    
    return { user };
  }
  
  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, name } = req.body;
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ message: "User already exists" });
      }
      
      // Create new user (password-less for simplicity)
      const user = await storage.createUser({ email, name });
      
      // Set session
      (req as any).session.userId = user.id;
      
      res.json({ user: { id: user.id, email: user.email, name: user.name } });
    } catch (error) {
      res.status(500).json({ message: "Registration failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email } = req.body;
      const user = await storage.getUserByEmail(email);
      
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      
      // Set session
      (req as any).session.userId = user.id;
      
      res.json({ user: { id: user.id, email: user.email, name: user.name } });
    } catch (error) {
      res.status(500).json({ message: "Authentication failed" });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    try {
      (req as any).session.destroy((err: any) => {
        if (err) {
          return res.status(500).json({ message: "Logout failed" });
        }
        res.json({ message: "Logged out successfully" });
      });
    } catch (error) {
      res.status(500).json({ message: "Logout failed" });
    }
  });

  app.get("/api/auth/user", async (req, res) => {
    try {
      const userId = (req as any).session?.userId;
      if (!userId) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      
      res.json({ user: { id: user.id, email: user.email, name: user.name } });
    } catch (error) {
      res.status(500).json({ message: "Failed to get user" });
    }
  });

  // Trades routes
  app.get("/api/trades", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const {
        start_date,
        end_date,
        is_actual,
        strategy_tags,
        symbol,
        side,
        limit = "50",
        offset = "0"
      } = req.query;

      const filters: any = {
        limit: parseInt(limit as string),
        offset: parseInt(offset as string),
      };

      if (start_date) filters.startDate = start_date as string;
      if (end_date) filters.endDate = end_date as string;
      if (is_actual !== undefined) filters.isActual = is_actual === "true";
      if (symbol) filters.symbol = symbol as string;
      if (side) filters.side = side as string;
      if (strategy_tags) {
        filters.strategyTags = (strategy_tags as string).split(',');
      }

      const trades = await storage.getTrades(user.id, filters);
      res.json({ trades });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to get trades" });
    }
  });

  app.get("/api/trades/:id", async (req, res) => {
    try {
      const trade = await storage.getTrade(req.params.id);
      if (!trade) {
        return res.status(404).json({ message: "Trade not found" });
      }
      res.json({ trade });
    } catch (error) {
      res.status(500).json({ message: "Failed to get trade" });
    }
  });

  app.post("/api/trades", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      
      // Convert string dates to Date objects before validation
      const tradeData = {
        ...req.body,
        entryTime: req.body.entryTime ? new Date(req.body.entryTime) : undefined,
        exitTime: req.body.exitTime ? new Date(req.body.exitTime) : undefined,
      };
      
      const validatedTrade = insertTradeSchema.parse(tradeData);
      
      const trade = await storage.createTrade({
        ...validatedTrade,
        userId: user.id,
      });
      
      res.status(201).json({ trade });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid trade data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create trade" });
    }
  });

  app.put("/api/trades/:id", async (req, res) => {
    try {
      // Convert string dates to Date objects before validation
      const tradeData = {
        ...req.body,
        entryTime: req.body.entryTime ? new Date(req.body.entryTime) : undefined,
        exitTime: req.body.exitTime ? new Date(req.body.exitTime) : undefined,
      };
      
      const validatedTrade = insertTradeSchema.partial().parse(tradeData);
      const trade = await storage.updateTrade(req.params.id, validatedTrade);
      
      if (!trade) {
        return res.status(404).json({ message: "Trade not found" });
      }
      
      res.json({ trade });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid trade data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update trade" });
    }
  });

  app.delete("/api/trades/:id", async (req, res) => {
    try {
      const success = await storage.deleteTrade(req.params.id);
      if (!success) {
        return res.status(404).json({ message: "Trade not found" });
      }
      res.json({ message: "Trade deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete trade" });
    }
  });

  // Strategy routes
  app.get("/api/strategies/tags", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const tags = await storage.getStrategyTags(user.id);
      res.json({ tags });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to get strategy tags" });
    }
  });

  app.get("/api/strategies/combinations", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const { limit = "10" } = req.query;
      const combinations = await storage.getStrategyCombinations(user.id, parseInt(limit as string));
      res.json({ combinations });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to get strategy combinations" });
    }
  });

  // Dashboard routes
  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const { start_date, end_date } = req.query;
      
      const stats = await storage.getDashboardStats(
        user.id,
        start_date as string,
        end_date as string
      );
      
      res.json({ stats });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to get dashboard stats" });
    }
  });

  app.get("/api/dashboard/calendar/:year/:month", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const { year, month } = req.params;
      
      // Calculate the correct last day of the month
      const yearNum = parseInt(year);
      const monthNum = parseInt(month);
      const lastDay = new Date(yearNum, monthNum, 0).getDate();
      
      const startDate = `${year}-${month.padStart(2, '0')}-01`;
      const endDate = `${year}-${month.padStart(2, '0')}-${lastDay.toString().padStart(2, '0')}`;
      
      const summaries = await storage.getDailySummaries(user.id, startDate, endDate);
      res.json({ summaries });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to get calendar data" });
    }
  });

  app.get("/api/dashboard/chart-data", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const { start_date, end_date, mode = "combined" } = req.query;
      
      const summaries = await storage.getDailySummaries(
        user.id,
        start_date as string || "2025-01-01",
        end_date as string || "2025-12-31"
      );
      
      const chartData = summaries.map(summary => ({
        date: summary.tradeDate,
        pnl: mode === "actual" ? Number(summary.actualPnl) :
             mode === "documented" ? Number(summary.documentedPnl) :
             Number(summary.totalPnl),
        trades: mode === "actual" ? summary.actualTradesCount :
                mode === "documented" ? summary.documentedTradesCount :
                summary.totalTradesCount,
      }));
      
      res.json({ chartData });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to get chart data" });
    }
  });

  // AI Synopsis routes
  app.get("/api/ai-synopsis/daily", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const { force_refresh = "false" } = req.query;
      
      const synopsis = await aiResearchService.generateDailySynopsis(
        user.id,
        force_refresh === "true"
      );
      
      res.json({
        synopsis,
        metadata: {
          cached: false,
          qualityScore: synopsis.qualityScore,
          sources: ['AI Research Agent'],
          generatedAt: synopsis.timestamp,
          dataFreshness: 'current'
        }
      });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      console.error("AI synopsis generation failed:", error);
      res.status(500).json({ 
        message: "Failed to generate AI synopsis",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.get("/api/ai-synopsis/weekly", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const { 
        from, 
        to, 
        force_refresh = "false", 
        personalized = "true" 
      } = req.query;
      
      // Weekly synopsis not implemented in simplified version
      res.status(501).json({ message: "Weekly synopsis not available in this version" });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      console.error("Weekly AI synopsis generation failed:", error);
      res.status(500).json({ 
        message: "Failed to generate weekly AI synopsis",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.get("/api/ai-synopsis/preferences", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const preferences = await aiResearchService.getUserPreferences(user.id);
      res.json({ preferences });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to get AI synopsis preferences" });
    }
  });

  app.put("/api/ai-synopsis/preferences", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const preferences = await aiResearchService.updateUserPreferences(user.id, req.body);
      res.json({ preferences });
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      res.status(500).json({ message: "Failed to update AI synopsis preferences" });
    }
  });

  // Charts routes
  app.get("/api/charts/symbols", (req, res) => {
    try {
      const miniContracts = [
        { symbol: 'ES', name: 'E-mini S&P 500', contract: 'ESZ24' },
        { symbol: 'NQ', name: 'E-mini Nasdaq-100', contract: 'NQZ24' },
        { symbol: 'YM', name: 'E-mini Dow Jones', contract: 'YMZ24' },
        { symbol: 'RTY', name: 'E-mini Russell 2000', contract: 'RTYZ24' }
      ];
      
      const microContracts = [
        { symbol: 'MES', name: 'Micro E-mini S&P 500', contract: 'MESZ24' },
        { symbol: 'MNQ', name: 'Micro E-mini Nasdaq-100', contract: 'MNQZ24' },
        { symbol: 'MYM', name: 'Micro E-mini Dow Jones', contract: 'MYMZ24' },
        { symbol: 'M2K', name: 'Micro E-mini Russell 2000', contract: 'M2KZ24' }
      ];

      res.json({
        mini: miniContracts,
        micro: microContracts
      });
    } catch (error) {
      console.error('Error fetching symbols:', error);
      res.status(500).json({ error: 'Failed to fetch symbols' });
    }
  });

  app.get("/api/charts/historical/:symbol", async (req, res) => {
    try {
      const { symbol } = req.params;
      const { timeframe = '5m', limit = 100 } = req.query;

      if (!marketDataService.isSymbolSupported(symbol)) {
        return res.status(400).json({ error: 'Symbol not supported' });
      }

      const data = await marketDataService.getHistoricalData(
        symbol, 
        timeframe as string, 
        parseInt(limit as string)
      );

      res.json(data);
    } catch (error) {
      console.error('Error fetching historical data:', error);
      res.status(500).json({ error: 'Failed to fetch historical data' });
    }
  });

  // Chart preferences routes
  app.get("/api/charts/preferences", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const preferences = await storage.getChartPreferences(user.id);
      
      if (!preferences) {
        // Return default preferences
        return res.json({
          lastSymbol: 'ES',
          contractType: 'mini',
          timeframe: '5m',
          indicators: { volume: true, sma20: false, sma50: true, rsi: true },
          chartZoom: 1.0,
          scrollPosition: 0.0
        });
      }
      
      res.json(preferences);
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      console.error('Error fetching chart preferences:', error);
      res.status(500).json({ error: 'Failed to fetch chart preferences' });
    }
  });

  app.put("/api/charts/preferences", async (req, res) => {
    try {
      const { user } = await getCurrentUser(req);
      const preferences = await storage.createOrUpdateChartPreferences(user.id, req.body);
      res.json(preferences);
    } catch (error) {
      if (error instanceof AuthError) {
        return res.status(401).json({ message: error.message });
      }
      console.error('Error updating chart preferences:', error);
      res.status(500).json({ error: 'Failed to update chart preferences' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

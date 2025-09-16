import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Sidebar } from "@/components/layout/sidebar";
import { NewTradeModal } from "@/components/trades/new-trade-modal";
import { UserProvider, useUser } from "@/contexts/user-context";
import { AuthModal } from "@/components/auth/auth-modal";
import Dashboard from "@/pages/dashboard";
import Charts from "@/pages/charts";
import Trades from "@/pages/trades";
import Strategies from "@/pages/strategies";
import Import from "@/pages/import";
import Settings from "@/pages/settings";
import NotFound from "@/pages/not-found";
import { useState } from "react";

function Router() {
  const { isAuthenticated, isLoading } = useUser();
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Show auth modal if not authenticated and not loading
  if (!isAuthenticated && !isLoading) {
    return (
      <>
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background to-muted">
          <div className="text-center space-y-4">
            <h1 className="text-4xl font-bold text-foreground">TradeFlow</h1>
            <p className="text-muted-foreground">Track your trading strategies and performance</p>
            <button 
              onClick={() => setShowAuthModal(true)}
              className="px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              Get Started
            </button>
          </div>
        </div>
        <AuthModal 
          isOpen={showAuthModal} 
          onClose={() => setShowAuthModal(false)} 
        />
      </>
    );
  }

  // Show loading state
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Show main app if authenticated
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-64 flex-1">
        <Switch>
          <Route path="/" component={Dashboard} />
          <Route path="/charts" component={Charts} />
          <Route path="/trades" component={Trades} />
          <Route path="/strategies" component={Strategies} />
          <Route path="/import" component={Import} />
          <Route path="/settings" component={Settings} />
          <Route component={NotFound} />
        </Switch>
      </main>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <UserProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
          <NewTradeModal />
        </TooltipProvider>
      </UserProvider>
    </QueryClientProvider>
  );
}

export default App;

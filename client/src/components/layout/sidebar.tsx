import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useUser } from "@/contexts/user-context";
import { Button } from "@/components/ui/button";
import { 
  ChartArea, 
  ArrowLeftRight, 
  Tags, 
  Upload, 
  Settings, 
  TrendingUp,
  User,
  LogOut,
  BarChart3
} from "lucide-react";

const navigation = [
  { name: "Dashboard", href: "/", icon: ChartArea },
  { name: "Charts", href: "/charts", icon: BarChart3 },
  { name: "Trades", href: "/trades", icon: ArrowLeftRight },
  { name: "Strategies", href: "/strategies", icon: Tags },
  { name: "Import", href: "/import", icon: Upload },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const [location] = useLocation();
  const { user, logout } = useUser();

  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-sidebar border-r border-sidebar-border sidebar-shadow z-50">
      <div className="flex flex-col h-full">
        {/* Logo/Brand */}
        <div className="p-6 border-b border-sidebar-border" data-testid="sidebar-header">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-sidebar-primary rounded-lg flex items-center justify-center">
              <TrendingUp className="text-sidebar-primary-foreground text-sm w-4 h-4" />
            </div>
            <span className="text-xl font-bold text-sidebar-foreground">TradeFlow</span>
          </div>
        </div>
        
        {/* Navigation */}
        <nav className="flex-1 p-4" data-testid="sidebar-navigation">
          <div className="space-y-1">
            {navigation.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.name} href={item.href}>
                  <div
                    className={cn(
                      "flex items-center space-x-3 px-3 py-3 rounded-lg font-medium transition-colors cursor-pointer",
                      isActive
                        ? "bg-sidebar-primary text-sidebar-primary-foreground"
                        : "text-sidebar-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent"
                    )}
                    data-testid={`nav-${item.name.toLowerCase()}`}
                  >
                    <item.icon className="text-sm w-4 h-4" />
                    <span>{item.name}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </nav>
        
        {/* User Profile */}
        <div className="p-4 border-t border-sidebar-border" data-testid="sidebar-user">
          <div className="flex items-center space-x-3 mb-3">
            <div className="w-8 h-8 bg-sidebar-accent rounded-full flex items-center justify-center">
              <User className="text-sidebar-accent-foreground text-sm" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate">{user?.name || "User"}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            </div>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={logout}
            className="w-full flex items-center space-x-2 text-xs"
          >
            <LogOut className="w-3 h-3" />
            <span>Logout</span>
          </Button>
        </div>
      </div>
    </aside>
  );
}

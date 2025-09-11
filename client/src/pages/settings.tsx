import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { NewTradeModal } from "@/components/trades/new-trade-modal";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { useState } from "react";
import { 
  User, 
  Bell, 
  Palette, 
  Download, 
  Trash2, 
  Shield, 
  Database,
  AlertTriangle,
  Save,
  RefreshCw
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface UserProfile {
  name: string;
  email: string;
  timezone: string;
  currency: string;
}

interface NotificationSettings {
  emailAlerts: boolean;
  tradingReminders: boolean;
  performanceReports: boolean;
  systemUpdates: boolean;
}

interface DisplaySettings {
  theme: string;
  compactMode: boolean;
  showTooltips: boolean;
  defaultChartPeriod: string;
}

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Mock user data - in production this would come from the API
  const [userProfile, setUserProfile] = useState<UserProfile>({
    name: "Demo Trader",
    email: "demo@tradeflow.com",
    timezone: "America/New_York",
    currency: "USD",
  });

  const [notifications, setNotifications] = useState<NotificationSettings>({
    emailAlerts: true,
    tradingReminders: false,
    performanceReports: true,
    systemUpdates: true,
  });

  const [display, setDisplay] = useState<DisplaySettings>({
    theme: "light",
    compactMode: false,
    showTooltips: true,
    defaultChartPeriod: "30",
  });

  const [isDataExporting, setIsDataExporting] = useState(false);

  const { data: userData } = useQuery({
    queryKey: ["/api/auth/user"],
    queryFn: () => api.getCurrentUser(),
  });

  const saveProfileMutation = useMutation({
    mutationFn: async (profile: UserProfile) => {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      return profile;
    },
    onSuccess: () => {
      toast({
        title: "Profile updated",
        description: "Your profile settings have been saved successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Update failed",
        description: "Failed to update profile settings.",
        variant: "destructive",
      });
    },
  });

  const exportDataMutation = useMutation({
    mutationFn: async () => {
      setIsDataExporting(true);
      // Simulate data export
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Create and download a mock CSV file
      const csvContent = "Symbol,Side,Quantity,Entry Price,Exit Price,P&L,Strategy Tags,Date\n" +
                        "ES,long,1,4875.50,4890.25,295,breakout;volume,2025-01-08\n" +
                        "NQ,short,1,16450.00,16425.75,485,momentum;930am,2025-01-08";
      
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tradeflow_export_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      
      return true;
    },
    onSuccess: () => {
      toast({
        title: "Export completed",
        description: "Your trading data has been exported successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Export failed",
        description: "Failed to export trading data.",
        variant: "destructive",
      });
    },
    onSettled: () => {
      setIsDataExporting(false);
    },
  });

  const handleProfileSave = () => {
    saveProfileMutation.mutate(userProfile);
  };

  const handleExportData = () => {
    exportDataMutation.mutate();
  };

  const handleDeleteAllData = () => {
    // In production, this would show a confirmation dialog
    toast({
      title: "Data deletion",
      description: "This feature requires additional confirmation in production.",
      variant: "destructive",
    });
  };

  return (
    <div className="min-h-screen bg-background" data-testid="settings-page">
      <Header 
        title="Settings" 
        subtitle="Manage your account and application preferences"
      />
      
      <div className="p-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Profile Settings */}
          <Card className="card-shadow" data-testid="profile-settings">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <User className="h-5 w-5" />
                <span>Profile Settings</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Display Name</Label>
                <Input
                  id="name"
                  value={userProfile.name}
                  onChange={(e) => setUserProfile(prev => ({ ...prev, name: e.target.value }))}
                  data-testid="input-name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={userProfile.email}
                  onChange={(e) => setUserProfile(prev => ({ ...prev, email: e.target.value }))}
                  data-testid="input-email"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">Timezone</Label>
                <Select 
                  value={userProfile.timezone} 
                  onValueChange={(value) => setUserProfile(prev => ({ ...prev, timezone: value }))}
                >
                  <SelectTrigger data-testid="select-timezone">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="America/New_York">Eastern Time</SelectItem>
                    <SelectItem value="America/Chicago">Central Time</SelectItem>
                    <SelectItem value="America/Denver">Mountain Time</SelectItem>
                    <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                    <SelectItem value="UTC">UTC</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="currency">Default Currency</Label>
                <Select 
                  value={userProfile.currency} 
                  onValueChange={(value) => setUserProfile(prev => ({ ...prev, currency: value }))}
                >
                  <SelectTrigger data-testid="select-currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                    <SelectItem value="GBP">GBP (£)</SelectItem>
                    <SelectItem value="JPY">JPY (¥)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button 
                onClick={handleProfileSave}
                disabled={saveProfileMutation.isPending}
                className="w-full"
                data-testid="button-save-profile"
              >
                <Save className="mr-2 h-4 w-4" />
                {saveProfileMutation.isPending ? "Saving..." : "Save Profile"}
              </Button>
            </CardContent>
          </Card>

          {/* Notification Settings */}
          <Card className="card-shadow" data-testid="notification-settings">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Bell className="h-5 w-5" />
                <span>Notifications</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="email-alerts">Email Alerts</Label>
                  <p className="text-xs text-muted-foreground">
                    Receive trade confirmations via email
                  </p>
                </div>
                <Switch
                  id="email-alerts"
                  checked={notifications.emailAlerts}
                  onCheckedChange={(checked) => 
                    setNotifications(prev => ({ ...prev, emailAlerts: checked }))
                  }
                  data-testid="switch-email-alerts"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="trading-reminders">Trading Reminders</Label>
                  <p className="text-xs text-muted-foreground">
                    Daily trading session reminders
                  </p>
                </div>
                <Switch
                  id="trading-reminders"
                  checked={notifications.tradingReminders}
                  onCheckedChange={(checked) => 
                    setNotifications(prev => ({ ...prev, tradingReminders: checked }))
                  }
                  data-testid="switch-trading-reminders"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="performance-reports">Performance Reports</Label>
                  <p className="text-xs text-muted-foreground">
                    Weekly performance summaries
                  </p>
                </div>
                <Switch
                  id="performance-reports"
                  checked={notifications.performanceReports}
                  onCheckedChange={(checked) => 
                    setNotifications(prev => ({ ...prev, performanceReports: checked }))
                  }
                  data-testid="switch-performance-reports"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="system-updates">System Updates</Label>
                  <p className="text-xs text-muted-foreground">
                    New feature announcements
                  </p>
                </div>
                <Switch
                  id="system-updates"
                  checked={notifications.systemUpdates}
                  onCheckedChange={(checked) => 
                    setNotifications(prev => ({ ...prev, systemUpdates: checked }))
                  }
                  data-testid="switch-system-updates"
                />
              </div>
            </CardContent>
          </Card>

          {/* Display Settings */}
          <Card className="card-shadow" data-testid="display-settings">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Palette className="h-5 w-5" />
                <span>Display</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="theme">Theme</Label>
                <Select 
                  value={display.theme} 
                  onValueChange={(value) => setDisplay(prev => ({ ...prev, theme: value }))}
                >
                  <SelectTrigger data-testid="select-theme">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="dark">Dark</SelectItem>
                    <SelectItem value="system">System</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="chart-period">Default Chart Period</Label>
                <Select 
                  value={display.defaultChartPeriod} 
                  onValueChange={(value) => setDisplay(prev => ({ ...prev, defaultChartPeriod: value }))}
                >
                  <SelectTrigger data-testid="select-chart-period">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">Last 7 days</SelectItem>
                    <SelectItem value="30">Last 30 days</SelectItem>
                    <SelectItem value="90">Last 90 days</SelectItem>
                    <SelectItem value="365">Year to date</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="compact-mode">Compact Mode</Label>
                  <p className="text-xs text-muted-foreground">
                    Reduce spacing in tables and lists
                  </p>
                </div>
                <Switch
                  id="compact-mode"
                  checked={display.compactMode}
                  onCheckedChange={(checked) => 
                    setDisplay(prev => ({ ...prev, compactMode: checked }))
                  }
                  data-testid="switch-compact-mode"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="show-tooltips">Show Tooltips</Label>
                  <p className="text-xs text-muted-foreground">
                    Display helpful tooltips on hover
                  </p>
                </div>
                <Switch
                  id="show-tooltips"
                  checked={display.showTooltips}
                  onCheckedChange={(checked) => 
                    setDisplay(prev => ({ ...prev, showTooltips: checked }))
                  }
                  data-testid="switch-show-tooltips"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Data Management */}
        <Card className="card-shadow" data-testid="data-management">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Database className="h-5 w-5" />
              <span>Data Management</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Export Data */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-medium text-foreground">Export Data</h4>
                  <p className="text-xs text-muted-foreground">
                    Download all your trading data as a CSV file
                  </p>
                </div>
                <Button
                  onClick={handleExportData}
                  disabled={isDataExporting}
                  variant="outline"
                  className="w-full"
                  data-testid="button-export-data"
                >
                  {isDataExporting ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Exporting...
                    </>
                  ) : (
                    <>
                      <Download className="mr-2 h-4 w-4" />
                      Export Data
                    </>
                  )}
                </Button>
              </div>

              {/* Data Statistics */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-medium text-foreground">Storage Usage</h4>
                  <p className="text-xs text-muted-foreground">
                    Current data usage and limits
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Trades</span>
                    <span className="font-medium">0 records</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Strategy Tags</span>
                    <span className="font-medium">0 records</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Import Logs</span>
                    <span className="font-medium">0 records</span>
                  </div>
                </div>
              </div>
            </div>

            <Separator />

            {/* Danger Zone */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <AlertTriangle className="h-5 w-5 text-destructive" />
                <h4 className="text-sm font-medium text-destructive">Danger Zone</h4>
              </div>
              
              <Alert variant="destructive" data-testid="danger-zone-warning">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  These actions are permanent and cannot be undone. Please proceed with caution.
                </AlertDescription>
              </Alert>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Button
                  onClick={handleDeleteAllData}
                  variant="destructive"
                  className="w-full"
                  data-testid="button-delete-all-data"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete All Data
                </Button>
                
                <Button
                  variant="outline"
                  className="w-full text-destructive border-destructive hover:bg-destructive hover:text-destructive-foreground"
                  data-testid="button-delete-account"
                >
                  <Shield className="mr-2 h-4 w-4" />
                  Delete Account
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <NewTradeModal />
    </div>
  );
}

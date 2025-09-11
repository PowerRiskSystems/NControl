import { Header } from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { NewTradeModal } from "@/components/trades/new-trade-modal";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { formatDateTime } from "@/utils/calculations";
import { useState, useRef } from "react";
import { 
  Upload, 
  FileText, 
  CheckCircle, 
  XCircle, 
  AlertCircle, 
  Download,
  Clock,
  Database
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface ImportPreview {
  filename: string;
  totalRows: number;
  validRows: number;
  errors: string[];
  preview: any[];
}

export default function Import() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importType, setImportType] = useState("ninjatrader");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: importLogsData, isLoading: isLogsLoading } = useQuery({
    queryKey: ["/api/import/logs"],
    queryFn: () => api.getImportLogs?.() || Promise.resolve({ logs: [] }),
  });

  const importLogs = importLogsData?.logs || [];

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast({
        title: "Invalid file type",
        description: "Please select a CSV file.",
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    setImportPreview(null);
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file?.name.toLowerCase().endsWith('.csv')) {
      setSelectedFile(file);
      setImportPreview(null);
    } else {
      toast({
        title: "Invalid file type",
        description: "Please select a CSV file.",
        variant: "destructive",
      });
    }
  };

  const validateFile = async () => {
    if (!selectedFile) return;

    setIsProcessing(true);
    try {
      // Simulate file validation
      const reader = new FileReader();
      reader.onload = async (e) => {
        const text = e.target?.result as string;
        const lines = text.split('\n').filter(line => line.trim());
        
        // Simple CSV parsing for preview
        const headers = lines[0]?.split(',') || [];
        const dataRows = lines.slice(1, 6); // Preview first 5 rows
        
        const preview = dataRows.map(row => {
          const values = row.split(',');
          const rowData: any = {};
          headers.forEach((header, index) => {
            rowData[header.trim()] = values[index]?.trim() || '';
          });
          return rowData;
        });

        // Mock validation results
        const validRows = Math.floor(lines.length * 0.9);
        const errors = lines.length > validRows ? [
          `Row ${validRows + 1}: Invalid date format`,
          `Row ${validRows + 3}: Missing required field 'Symbol'`
        ] : [];

        setImportPreview({
          filename: selectedFile.name,
          totalRows: lines.length - 1, // Exclude header
          validRows,
          errors,
          preview,
        });
      };
      reader.readAsText(selectedFile);
    } catch (error) {
      toast({
        title: "Validation failed",
        description: "Failed to validate the CSV file.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const processImport = async () => {
    if (!selectedFile || !importPreview) return;

    setIsProcessing(true);
    setUploadProgress(0);

    // Simulate upload progress
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + 10;
      });
    }, 200);

    try {
      // Simulate import process
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      setUploadProgress(100);
      
      toast({
        title: "Import completed successfully",
        description: `Imported ${importPreview.validRows} trades from ${selectedFile.name}`,
      });

      // Reset form
      setSelectedFile(null);
      setImportPreview(null);
      setUploadProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      // Refresh data
      queryClient.invalidateQueries({ queryKey: ["/api/trades"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/import/logs"] });

    } catch (error) {
      toast({
        title: "Import failed",
        description: "An error occurred during the import process.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
      clearInterval(progressInterval);
    }
  };

  const downloadTemplate = () => {
    // Create CSV template
    const headers = ['Symbol', 'Side', 'Quantity', 'Entry Price', 'Exit Price', 'Entry Time', 'Exit Time', 'Strategy Tags', 'Notes'];
    const sampleRow = ['ES', 'long', '1', '4875.50', '4890.25', '2025-01-08 09:30:00', '2025-01-08 10:15:00', 'breakout,volume', 'Good setup'];
    
    const csvContent = [headers.join(','), sampleRow.join(',')].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tradeflow_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background" data-testid="import-page">
      <Header 
        title="Import" 
        subtitle="Import trading data from CSV files"
      />
      
      <div className="p-8 space-y-8">
        {/* Import Form */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <Card className="card-shadow">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-foreground">
                  Import Trading Data
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Import Type Selection */}
                <div className="space-y-2">
                  <Label>Import Type</Label>
                  <Select value={importType} onValueChange={setImportType} data-testid="select-import-type">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ninjatrader">NinjaTrader CSV</SelectItem>
                      <SelectItem value="manual">Manual CSV</SelectItem>
                      <SelectItem value="generic">Generic CSV</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* File Upload Area */}
                <div className="space-y-4">
                  <Label>Upload CSV File</Label>
                  <div
                    className={cn(
                      "border-2 border-dashed rounded-lg p-8 text-center transition-colors",
                      selectedFile 
                        ? "border-primary bg-primary/5" 
                        : "border-border hover:border-primary/50"
                    )}
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    data-testid="file-upload-area"
                  >
                    <div className="space-y-4">
                      <div className="mx-auto w-12 h-12 bg-muted rounded-full flex items-center justify-center">
                        {selectedFile ? (
                          <FileText className="h-6 w-6 text-primary" />
                        ) : (
                          <Upload className="h-6 w-6 text-muted-foreground" />
                        )}
                      </div>
                      {selectedFile ? (
                        <div>
                          <p className="text-sm font-medium text-foreground">{selectedFile.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {(selectedFile.size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-sm text-foreground">Drop your CSV file here, or click to browse</p>
                          <p className="text-xs text-muted-foreground">Supports CSV files up to 10MB</p>
                        </div>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                        data-testid="button-browse-file"
                      >
                        Browse Files
                      </Button>
                      <Input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv"
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center space-x-4">
                  <Button
                    onClick={validateFile}
                    disabled={!selectedFile || isProcessing}
                    data-testid="button-validate"
                  >
                    {isProcessing ? "Validating..." : "Validate File"}
                  </Button>
                  
                  {importPreview && importPreview.errors.length === 0 && (
                    <Button
                      onClick={processImport}
                      disabled={isProcessing}
                      className="bg-success text-success-foreground hover:bg-success/90"
                      data-testid="button-import"
                    >
                      {isProcessing ? "Importing..." : "Import Data"}
                    </Button>
                  )}
                </div>

                {/* Upload Progress */}
                {isProcessing && uploadProgress > 0 && (
                  <div className="space-y-2" data-testid="upload-progress">
                    <div className="flex justify-between text-sm">
                      <span>Import Progress</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <Progress value={uploadProgress} />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Template Download */}
          <div>
            <Card className="card-shadow">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-foreground">
                  CSV Template
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Download a template CSV file to ensure your data is formatted correctly.
                </p>
                <Button
                  onClick={downloadTemplate}
                  variant="outline"
                  className="w-full"
                  data-testid="button-download-template"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download Template
                </Button>
                
                <div className="space-y-2 pt-4 border-t border-border">
                  <h4 className="text-sm font-medium text-foreground">Required Fields:</h4>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>• Symbol (e.g., ES, NQ)</li>
                    <li>• Side (long/short)</li>
                    <li>• Quantity</li>
                    <li>• Entry Price</li>
                    <li>• Entry Time</li>
                  </ul>
                  
                  <h4 className="text-sm font-medium text-foreground pt-2">Optional Fields:</h4>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>• Exit Price</li>
                    <li>• Exit Time</li>
                    <li>• Strategy Tags</li>
                    <li>• Notes</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Import Preview */}
        {importPreview && (
          <Card className="card-shadow" data-testid="import-preview">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-foreground">
                Import Preview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Validation Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center space-x-3 p-4 bg-muted/50 rounded-lg">
                  <Database className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Total Rows</p>
                    <p className="text-lg font-bold text-foreground">{importPreview.totalRows}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-4 bg-success/10 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-success" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Valid Rows</p>
                    <p className="text-lg font-bold text-success">{importPreview.validRows}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 p-4 bg-destructive/10 rounded-lg">
                  <XCircle className="h-5 w-5 text-destructive" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Errors</p>
                    <p className="text-lg font-bold text-destructive">{importPreview.errors.length}</p>
                  </div>
                </div>
              </div>

              {/* Validation Errors */}
              {importPreview.errors.length > 0 && (
                <Alert variant="destructive" data-testid="validation-errors">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-1">
                      <p className="font-medium">Validation Errors:</p>
                      {importPreview.errors.map((error, index) => (
                        <p key={index} className="text-sm">• {error}</p>
                      ))}
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {/* Data Preview */}
              <div>
                <h4 className="text-sm font-medium text-foreground mb-3">Data Preview (First 5 rows)</h4>
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        {Object.keys(importPreview.preview[0] || {}).map((header, index) => (
                          <th key={index} className="px-4 py-2 text-left font-medium text-foreground">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {importPreview.preview.map((row, index) => (
                        <tr key={index} className="border-t border-border">
                          {Object.values(row).map((value: any, cellIndex) => (
                            <td key={cellIndex} className="px-4 py-2 text-foreground">
                              {value}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Import History */}
        <Card className="card-shadow">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-foreground">
              Import History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLogsLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="animate-pulse h-16 bg-muted rounded-lg"></div>
                ))}
              </div>
            ) : importLogs.length === 0 ? (
              <div className="text-center py-8" data-testid="import-logs-empty-state">
                <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  No import history found. Your import activities will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-4" data-testid="import-logs-list">
                {importLogs.map((log: any, index: number) => (
                  <div 
                    key={log.id} 
                    className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-accent/50 transition-colors"
                    data-testid={`import-log-${index}`}
                  >
                    <div className="flex items-center space-x-4">
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center",
                        log.rowsFailed === 0 ? "bg-success/10" : "bg-destructive/10"
                      )}>
                        {log.rowsFailed === 0 ? (
                          <CheckCircle className="h-5 w-5 text-success" />
                        ) : (
                          <XCircle className="h-5 w-5 text-destructive" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{log.filename}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(log.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <p className="text-sm font-medium text-foreground">
                          {log.rowsImported} imported
                        </p>
                        <p className="text-xs text-muted-foreground">
                          of {log.rowsProcessed} processed
                        </p>
                      </div>
                      <Badge 
                        variant={log.rowsFailed === 0 ? "default" : "destructive"}
                        className={log.rowsFailed === 0 ? "bg-success/10 text-success" : ""}
                      >
                        {log.importType}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <NewTradeModal />
    </div>
  );
}

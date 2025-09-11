import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, formatDateTime } from "@/utils/calculations";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import { useState, useRef, useEffect } from "react";
import { Edit, Camera, Upload, X, Save, Cancel, Trash2 } from "lucide-react";

type Trade = any; // We'll use a proper type later

interface TradeDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  trade: Trade | null;
  onEdit: (trade: Trade) => void;
}

export function TradeDetailsModal({ isOpen, onClose, trade, onEdit }: TradeDetailsModalProps) {
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [notes, setNotes] = useState("");
  const [setupScreenshot, setSetupScreenshot] = useState<File | null>(null);
  const [resultScreenshot, setResultScreenshot] = useState<File | null>(null);
  const [currentSetupUrl, setCurrentSetupUrl] = useState<string | null>(null);
  const [currentResultUrl, setCurrentResultUrl] = useState<string | null>(null);
  const [isEditingScreenshots, setIsEditingScreenshots] = useState(false);
  
  const setupFileRef = useRef<HTMLInputElement>(null);
  const resultFileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Initialize state when trade changes
  useEffect(() => {
    if (trade) {
      setNotes(trade.notes || "");
      setCurrentSetupUrl(trade.setupScreenshotUrl || null);
      setCurrentResultUrl(trade.resultScreenshotUrl || null);
      setSetupScreenshot(null);
      setResultScreenshot(null);
      setIsEditingNotes(false);
      setIsEditingScreenshots(false);
    }
  }, [trade]);

  const handleScreenshotSelect = (type: 'setup' | 'result', file: File | null) => {
    if (type === 'setup') {
      setSetupScreenshot(file);
    } else {
      setResultScreenshot(file);
    }
  };

  const handleFileUpload = (type: 'setup' | 'result') => {
    const input = type === 'setup' ? setupFileRef.current : resultFileRef.current;
    if (input) {
      input.click();
    }
  };

  const handleFileChange = (type: 'setup' | 'result') => (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    if (file && file.type.startsWith('image/')) {
      handleScreenshotSelect(type, file);
    } else if (file) {
      toast({
        title: "Invalid file type",
        description: "Please select an image file (PNG, JPG, etc.)",
        variant: "destructive",
      });
    }
  };

  const removeCurrentScreenshot = (type: 'setup' | 'result') => {
    if (type === 'setup') {
      setCurrentSetupUrl(null);
      setSetupScreenshot(null);
    } else {
      setCurrentResultUrl(null);
      setResultScreenshot(null);
    }
  };

  // Helper function to convert file to base64
  const convertFileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const updateNotesMutation = useMutation({
    mutationFn: async (newNotes: string) => {
      if (!trade) return;
      return api.updateTrade(trade.id, { notes: newNotes });
    },
    onSuccess: () => {
      toast({
        title: "Notes updated successfully",
        description: "Your notes have been saved.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/trades"] });
      setIsEditingNotes(false);
    },
    onError: (error: any) => {
      toast({
        title: "Failed to update notes",
        description: error.message || "An error occurred while updating notes.",
        variant: "destructive",
      });
    },
  });

  const updateScreenshotsMutation = useMutation({
    mutationFn: async () => {
      if (!trade) return;

      // Convert screenshots to base64 if they exist
      let setupScreenshotUrl = currentSetupUrl;
      let resultScreenshotUrl = currentResultUrl;

      if (setupScreenshot) {
        setupScreenshotUrl = await convertFileToBase64(setupScreenshot);
      }
      
      if (resultScreenshot) {
        resultScreenshotUrl = await convertFileToBase64(resultScreenshot);
      }

      return api.updateTrade(trade.id, {
        setupScreenshotUrl,
        resultScreenshotUrl,
      });
    },
    onSuccess: () => {
      toast({
        title: "Screenshots updated successfully",
        description: "Your screenshots have been saved.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/trades"] });
      setSetupScreenshot(null);
      setResultScreenshot(null);
      setIsEditingScreenshots(false);
    },
    onError: (error: any) => {
      toast({
        title: "Failed to update screenshots",
        description: error.message || "An error occurred while updating screenshots.",
        variant: "destructive",
      });
    },
  });

  const handleSaveNotes = () => {
    updateNotesMutation.mutate(notes);
  };

  const handleCancelNotesEdit = () => {
    setNotes(trade?.notes || "");
    setIsEditingNotes(false);
  };

  const handleSaveScreenshots = () => {
    updateScreenshotsMutation.mutate();
  };

  const handleCancelScreenshotsEdit = () => {
    setCurrentSetupUrl(trade?.setupScreenshotUrl || null);
    setCurrentResultUrl(trade?.resultScreenshotUrl || null);
    setSetupScreenshot(null);
    setResultScreenshot(null);
    setIsEditingScreenshots(false);
  };

  if (!trade) return null;

  const pnl = Number(trade.pnl || 0);
  const isWinningTrade = pnl > 0;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Trade Details - {trade.symbol}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onEdit(trade)}
            >
              <Edit className="h-4 w-4 mr-2" />
              Edit Trade
            </Button>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Trade Summary Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Trade Summary</span>
                <div className="flex items-center space-x-2">
                  <Badge 
                    variant={trade.side === 'long' ? 'default' : 'destructive'} 
                    className={
                      trade.side === 'long' 
                        ? 'bg-success/10 text-success' 
                        : 'bg-destructive/10 text-destructive'
                    }
                  >
                    {trade.side === 'long' ? 'Long' : 'Short'}
                  </Badge>
                  <Badge 
                    variant={trade.isActual ? 'default' : 'secondary'}
                    className={
                      trade.isActual 
                        ? 'bg-accent text-accent-foreground' 
                        : 'bg-secondary text-secondary-foreground'
                    }
                  >
                    {trade.isActual ? 'Actual' : 'Documented'}
                  </Badge>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Symbol</p>
                  <p className="font-semibold">{trade.symbol}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Quantity</p>
                  <p className="font-semibold">{trade.quantity}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Entry Price</p>
                  <p className="font-semibold">{Number(trade.entryPrice).toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Exit Price</p>
                  <p className="font-semibold">{trade.exitPrice ? Number(trade.exitPrice).toFixed(2) : '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Entry Time</p>
                  <p className="font-semibold text-xs">{formatDateTime(trade.entryTime)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Exit Time</p>
                  <p className="font-semibold text-xs">{trade.exitTime ? formatDateTime(trade.exitTime) : '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Commission</p>
                  <p className="font-semibold">{formatCurrency(Number(trade.commission || 0))}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">P&L</p>
                  <p className={`font-bold text-lg ${isWinningTrade ? 'text-success' : 'text-destructive'}`}>
                    {isWinningTrade ? '+' : ''}{formatCurrency(pnl)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Strategy Tags */}
          <Card>
            <CardHeader>
              <CardTitle>Strategy Tags</CardTitle>
            </CardHeader>
            <CardContent>
              {trade.strategyTags && trade.strategyTags.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {trade.strategyTags.map((tag: string, index: number) => (
                    <Badge 
                      key={index} 
                      variant="secondary" 
                      className="bg-primary/10 text-primary"
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No strategy tags assigned</p>
              )}
            </CardContent>
          </Card>

          {/* Notes Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Notes</span>
                {!isEditingNotes && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditingNotes(true)}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Edit Notes
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isEditingNotes ? (
                <div className="space-y-4">
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={6}
                    placeholder="Add your trade notes, analysis, lessons learned, etc."
                    className="resize-none"
                  />
                  <div className="flex items-center space-x-2">
                    <Button
                      size="sm"
                      onClick={handleSaveNotes}
                      disabled={updateNotesMutation.isPending}
                    >
                      <Save className="h-4 w-4 mr-2" />
                      {updateNotesMutation.isPending ? "Saving..." : "Save"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCancelNotesEdit}
                      disabled={updateNotesMutation.isPending}
                    >
                      <Cancel className="h-4 w-4 mr-2" />
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="min-h-[100px]">
                  {trade.notes ? (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{trade.notes}</p>
                  ) : (
                    <p className="text-muted-foreground italic">No notes added</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Screenshots Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Screenshots</span>
                {!isEditingScreenshots && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditingScreenshots(true)}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Edit Screenshots
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Setup Screenshot */}
                <div>
                  <h4 className="font-medium mb-3">Setup Screenshot</h4>
                  {isEditingScreenshots ? (
                    <div className="border border-border rounded-lg p-4">
                      {setupScreenshot ? (
                        <div className="space-y-2">
                          <img 
                            src={URL.createObjectURL(setupScreenshot)} 
                            alt="Setup screenshot" 
                            className="w-full h-48 object-cover rounded border"
                          />
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground truncate">
                              {setupScreenshot.name}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleScreenshotSelect('setup', null)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ) : currentSetupUrl ? (
                        <div className="space-y-2">
                          <img 
                            src={currentSetupUrl} 
                            alt="Current setup screenshot" 
                            className="w-full h-48 object-cover rounded border cursor-pointer"
                            onClick={() => window.open(currentSetupUrl, '_blank')}
                          />
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Current screenshot</span>
                            <div className="space-x-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleFileUpload('setup')}
                              >
                                Replace
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => removeCurrentScreenshot('setup')}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-8">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleFileUpload('setup')}
                            className="w-full"
                          >
                            <Upload className="h-4 w-4 mr-2" />
                            Upload Setup Screenshot
                          </Button>
                        </div>
                      )}
                      <input
                        ref={setupFileRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange('setup')}
                        className="hidden"
                      />
                    </div>
                  ) : (
                    <div>
                      {currentSetupUrl ? (
                        <img 
                          src={currentSetupUrl} 
                          alt="Setup screenshot" 
                          className="w-full h-48 object-cover rounded border cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={() => window.open(currentSetupUrl, '_blank')}
                        />
                      ) : (
                        <div className="w-full h-48 bg-muted rounded border flex items-center justify-center">
                          <p className="text-muted-foreground">No setup screenshot</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Result Screenshot */}
                <div>
                  <h4 className="font-medium mb-3">Result Screenshot</h4>
                  {isEditingScreenshots ? (
                    <div className="border border-border rounded-lg p-4">
                      {resultScreenshot ? (
                        <div className="space-y-2">
                          <img 
                            src={URL.createObjectURL(resultScreenshot)} 
                            alt="Result screenshot" 
                            className="w-full h-48 object-cover rounded border"
                          />
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground truncate">
                              {resultScreenshot.name}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleScreenshotSelect('result', null)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ) : currentResultUrl ? (
                        <div className="space-y-2">
                          <img 
                            src={currentResultUrl} 
                            alt="Current result screenshot" 
                            className="w-full h-48 object-cover rounded border cursor-pointer"
                            onClick={() => window.open(currentResultUrl, '_blank')}
                          />
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Current screenshot</span>
                            <div className="space-x-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleFileUpload('result')}
                              >
                                Replace
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => removeCurrentScreenshot('result')}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-8">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleFileUpload('result')}
                            className="w-full"
                          >
                            <Camera className="h-4 w-4 mr-2" />
                            Upload Result Screenshot
                          </Button>
                        </div>
                      )}
                      <input
                        ref={resultFileRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange('result')}
                        className="hidden"
                      />
                    </div>
                  ) : (
                    <div>
                      {currentResultUrl ? (
                        <img 
                          src={currentResultUrl} 
                          alt="Result screenshot" 
                          className="w-full h-48 object-cover rounded border cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={() => window.open(currentResultUrl, '_blank')}
                        />
                      ) : (
                        <div className="w-full h-48 bg-muted rounded border flex items-center justify-center">
                          <p className="text-muted-foreground">No result screenshot</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {isEditingScreenshots && (
                <div className="flex items-center space-x-2 mt-4 pt-4 border-t">
                  <Button
                    size="sm"
                    onClick={handleSaveScreenshots}
                    disabled={updateScreenshotsMutation.isPending}
                  >
                    <Save className="h-4 w-4 mr-2" />
                    {updateScreenshotsMutation.isPending ? "Saving..." : "Save Screenshots"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCancelScreenshotsEdit}
                    disabled={updateScreenshotsMutation.isPending}
                  >
                    <Cancel className="h-4 w-4 mr-2" />
                    Cancel
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}
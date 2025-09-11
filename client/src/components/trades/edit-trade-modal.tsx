import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TagInput } from "@/components/ui/tag-input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertTradeSchema } from "@shared/schema";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { useState, useRef, useEffect } from "react";
import { Camera, Upload, X } from "lucide-react";

const tradeFormSchema = insertTradeSchema.extend({
  entryTime: z.string().min(1, "Entry time is required"),
  exitTime: z.string().optional(),
});

type TradeFormData = z.infer<typeof tradeFormSchema>;
type Trade = any; // We'll use a proper type later

interface EditTradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  trade: Trade | null;
}

export function EditTradeModal({ isOpen, onClose, trade }: EditTradeModalProps) {
  const [setupScreenshot, setSetupScreenshot] = useState<File | null>(null);
  const [resultScreenshot, setResultScreenshot] = useState<File | null>(null);
  const [currentSetupUrl, setCurrentSetupUrl] = useState<string | null>(null);
  const [currentResultUrl, setCurrentResultUrl] = useState<string | null>(null);
  const setupFileRef = useRef<HTMLInputElement>(null);
  const resultFileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<TradeFormData>({
    resolver: zodResolver(tradeFormSchema),
    defaultValues: {
      symbol: "",
      side: "long",
      quantity: 1,
      entryPrice: "",
      exitPrice: "",
      entryTime: "",
      exitTime: "",
      strategyTags: [],
      isActual: true,
      notes: "",
      commission: "0",
      tradeDate: "",
    },
  });

  // Load trade data into form when trade changes
  useEffect(() => {
    if (trade) {
      const entryTime = trade.entryTime ? new Date(trade.entryTime).toISOString().slice(0, 16) : "";
      const exitTime = trade.exitTime ? new Date(trade.exitTime).toISOString().slice(0, 16) : "";
      
      form.reset({
        symbol: trade.symbol || "",
        side: trade.side || "long",
        quantity: trade.quantity || 1,
        entryPrice: trade.entryPrice || "",
        exitPrice: trade.exitPrice || "",
        entryTime,
        exitTime,
        strategyTags: trade.strategyTags || [],
        isActual: trade.isActual ?? true,
        notes: trade.notes || "",
        commission: trade.commission || "0",
        tradeDate: trade.tradeDate || new Date().toISOString().split('T')[0],
      });

      setCurrentSetupUrl(trade.setupScreenshotUrl || null);
      setCurrentResultUrl(trade.resultScreenshotUrl || null);
      setSetupScreenshot(null);
      setResultScreenshot(null);
    }
  }, [trade, form]);

  const { data: tagsData } = useQuery({
    queryKey: ["/api/strategies/tags"],
    queryFn: () => api.getStrategyTags(),
  });

  const existingTags = tagsData?.tags?.map((tag: any) => tag.tagName) || [];

  const handleScreenshotSelect = (type: 'setup' | 'result', file: File | null) => {
    if (type === 'setup') {
      setSetupScreenshot(file);
      if (file) setCurrentSetupUrl(null);
    } else {
      setResultScreenshot(file);
      if (file) setCurrentResultUrl(null);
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

  const updateTradeMutation = useMutation({
    mutationFn: async (data: TradeFormData) => {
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

      const tradeData = {
        ...data,
        entryPrice: data.entryPrice.toString(),
        exitPrice: data.exitPrice ? data.exitPrice.toString() : undefined,
        commission: data.commission ? data.commission.toString() : "0",
        entryTime: data.entryTime ? new Date(data.entryTime) : new Date(),
        exitTime: data.exitTime ? new Date(data.exitTime) : undefined,
        setupScreenshotUrl,
        resultScreenshotUrl,
      };
      
      return api.updateTrade(trade.id, tradeData);
    },
    onSuccess: () => {
      toast({
        title: "Trade updated successfully",
        description: "Your changes have been saved.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/trades"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/chart-data"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/calendar"] });
      queryClient.invalidateQueries({ queryKey: ["/api/strategies/tags"] });
      queryClient.invalidateQueries({ queryKey: ["/api/strategies/combinations"] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to update trade",
        description: error.message || "An error occurred while updating the trade.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: TradeFormData) => {
    updateTradeMutation.mutate(data);
  };

  if (!trade) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Trade</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Trade Type Display */}
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium text-foreground">Trade Type:</span>
              <span className={`px-2 py-1 rounded text-xs font-medium ${
                form.watch('isActual') 
                  ? 'bg-primary/10 text-primary' 
                  : 'bg-secondary text-secondary-foreground'
              }`}>
                {form.watch('isActual') ? 'Actual Trade' : 'Documented Only'}
              </span>
            </div>

            {/* Basic Trade Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="symbol"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Symbol</FormLabel>
                    <FormControl>
                      <Input placeholder="ES, NQ, etc." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="side"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Side</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="long">Long</SelectItem>
                        <SelectItem value="short">Short</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        placeholder="1" 
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="entryPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Entry Price</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" placeholder="0.00" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="exitPrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Exit Price</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        step="0.01" 
                        placeholder="0.00" 
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Strategy Tags */}
            <FormField
              control={form.control}
              name="strategyTags"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Strategy Tags</FormLabel>
                  <FormControl>
                    <TagInput
                      value={field.value || []}
                      onChange={field.onChange}
                      suggestions={existingTags}
                      placeholder="Type tags separated by commas"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Dates */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="entryTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Entry Time</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="exitTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Exit Time</FormLabel>
                    <FormControl>
                      <Input type="datetime-local" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Notes */}
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <FormControl>
                    <Textarea 
                      rows={3} 
                      placeholder="Trade notes, setup description, etc." 
                      {...field}
                      value={field.value || ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Screenshots */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Setup Screenshot</label>
                <div className="border border-border rounded-lg p-4">
                  {setupScreenshot ? (
                    <div className="space-y-2">
                      <img 
                        src={URL.createObjectURL(setupScreenshot)} 
                        alt="Setup screenshot" 
                        className="w-full h-32 object-cover rounded border"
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
                        className="w-full h-32 object-cover rounded border"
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
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center">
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
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Result Screenshot</label>
                <div className="border border-border rounded-lg p-4">
                  {resultScreenshot ? (
                    <div className="space-y-2">
                      <img 
                        src={URL.createObjectURL(resultScreenshot)} 
                        alt="Result screenshot" 
                        className="w-full h-32 object-cover rounded border"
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
                        className="w-full h-32 object-cover rounded border"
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
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center">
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
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end space-x-3 pt-4 border-t border-border">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateTradeMutation.isPending}>
                {updateTradeMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
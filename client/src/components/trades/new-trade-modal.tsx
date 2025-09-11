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
import { useTradeStore } from "@/stores/trade-store";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { useState, useRef } from "react";
import { Camera, Upload, X } from "lucide-react";

const tradeFormSchema = insertTradeSchema.extend({
  entryTime: z.string().min(1, "Entry time is required"),
  exitTime: z.string().optional(),
});

type TradeFormData = z.infer<typeof tradeFormSchema>;

export function NewTradeModal() {
  const { isNewTradeModalOpen, setNewTradeModalOpen } = useTradeStore();
  const [isActual, setIsActual] = useState(true);
  const [setupScreenshot, setSetupScreenshot] = useState<File | null>(null);
  const [resultScreenshot, setResultScreenshot] = useState<File | null>(null);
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
      entryTime: new Date().toISOString().slice(0, 16), // YYYY-MM-DDTHH:MM format for datetime-local
      exitTime: "",
      strategyTags: [],
      isActual: true,
      notes: "",
      commission: "0",
      tradeDate: new Date().toISOString().split('T')[0],
    },
  });

  const { data: tagsData } = useQuery({
    queryKey: ["/api/strategies/tags"],
    queryFn: () => api.getStrategyTags(),
  });

  const existingTags = tagsData?.tags?.map((tag: any) => tag.tagName) || [];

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

  // Helper function to convert file to base64
  const convertFileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const createTradeMutation = useMutation({
    mutationFn: async (data: TradeFormData) => {
      // Convert screenshots to base64 if they exist
      const setupScreenshotUrl = setupScreenshot 
        ? await convertFileToBase64(setupScreenshot)
        : undefined;
      
      const resultScreenshotUrl = resultScreenshot 
        ? await convertFileToBase64(resultScreenshot)
        : undefined;

      const tradeData = {
        ...data,
        entryPrice: data.entryPrice.toString(),
        exitPrice: data.exitPrice ? data.exitPrice.toString() : undefined,
        commission: data.commission ? data.commission.toString() : "0",
        entryTime: data.entryTime ? new Date(data.entryTime) : new Date(),
        exitTime: data.exitTime ? new Date(data.exitTime) : undefined,
        isActual,
        setupScreenshotUrl,
        resultScreenshotUrl,
      };
      return api.createTrade(tradeData);
    },
    onSuccess: () => {
      toast({
        title: "Trade created successfully",
        description: "Your trade has been added to the system.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/trades"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/chart-data"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/calendar"] });
      queryClient.invalidateQueries({ queryKey: ["/api/strategies/tags"] });
      queryClient.invalidateQueries({ queryKey: ["/api/strategies/combinations"] });
      form.reset();
      setSetupScreenshot(null);
      setResultScreenshot(null);
      setNewTradeModalOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create trade",
        description: error.message || "An error occurred while creating the trade.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: TradeFormData) => {
    createTradeMutation.mutate(data);
  };

  return (
    <Dialog open={isNewTradeModalOpen} onOpenChange={setNewTradeModalOpen}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="new-trade-modal">
        <DialogHeader>
          <DialogTitle>Add New Trade</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Trade Type Toggle */}
            <div className="flex items-center space-x-4">
              <label className="text-sm font-medium text-foreground">Trade Type:</label>
              <div className="flex items-center bg-secondary rounded-lg p-1" data-testid="trade-type-toggle">
                <button
                  type="button"
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    isActual
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  onClick={() => setIsActual(true)}
                  data-testid="button-actual-trade"
                >
                  Actual Trade
                </button>
                <button
                  type="button"
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    !isActual
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  onClick={() => setIsActual(false)}
                  data-testid="button-documented-trade"
                >
                  Documented Only
                </button>
              </div>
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
                      <Input 
                        placeholder="ES, NQ, etc." 
                        {...field} 
                        data-testid="input-symbol"
                      />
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
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-side">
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
                        data-testid="input-quantity"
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
                      <Input 
                        type="number" 
                        step="0.01" 
                        placeholder="0.00" 
                        {...field}
                        data-testid="input-entry-price"
                      />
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
                        data-testid="input-exit-price"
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
                      placeholder="Type tags separated by commas (e.g., breakout, volume, 9:30am)"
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
                      <Input 
                        type="datetime-local" 
                        {...field}
                        data-testid="input-entry-time"
                      />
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
                      <Input 
                        type="datetime-local" 
                        {...field}
                        data-testid="input-exit-time"
                      />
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
                      data-testid="input-notes"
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
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setNewTradeModalOpen(false)}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createTradeMutation.isPending}
                data-testid="button-submit"
              >
                {createTradeMutation.isPending ? "Adding..." : "Add Trade"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

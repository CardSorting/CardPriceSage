import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, subDays, parseISO, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { 
  DollarSign, 
  TrendingUp, 
  Clock, 
  CreditCard, 
  ArrowUpRight, 
  ArrowDownLeft,
  Calendar,
  Download,
  AlertCircle,
  CheckCircle,
  XCircle,
  Eye,
  Filter,
  Search,
  MoreHorizontal,
  Wallet,
  PiggyBank,
  Target,
  Zap,
  Shield,
  Banknote,
  Building2,
  Mail,
  Copy,
  ExternalLink,
  RefreshCw,
  TrendingDown,
  ArrowRight,
  Settings,
  BarChart3,
  LineChart,
  Activity
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";

interface MerchantBalance {
  id: number;
  userId: string;
  availableBalance: string;
  pendingBalance: string;
  totalEarnings: string;
  totalPayouts: string;
  lastPayoutAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface BalanceTransaction {
  id: number;
  userId: string;
  type: string;
  amount: string;
  status: string;
  description: string;
  referenceId: string | null;
  referenceType: string | null;
  metadata: any;
  createdAt: string;
}

interface PayoutRequest {
  id: number;
  userId: string;
  amount: string;
  status: string;
  payoutMethod: string;
  payoutDetails: any;
  processedAt: string | null;
  failureReason: string | null;
  externalTransactionId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface BalanceData {
  balance: MerchantBalance;
  recentTransactions: BalanceTransaction[];
  summary: {
    availableForPayout: number;
    pendingFromSales: number;
    lifetimeEarnings: number;
    totalWithdrawn: number;
  };
}

const payoutFormSchema = z.object({
  amount: z.number().min(10, "Minimum payout amount is $10").max(10000, "Maximum payout amount is $10,000"),
  method: z.string().min(1, "Please select a payout method"),
  description: z.string().optional(),
});

type PayoutFormData = z.infer<typeof payoutFormSchema>;

export default function MerchantBalance() {
  const [dateRange, setDateRange] = useState("30days");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"overview" | "detailed">("overview");
  const [payoutDialogOpen, setPayoutDialogOpen] = useState(false);

  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [location, setLocation] = useLocation();

  // Stripe Connect status query
  const { data: stripeStatus, isLoading: stripeStatusLoading } = useQuery({
    queryKey: ["/api/stripe/connect-status"],
    enabled: !!user
  });

  // Redirect to onboarding if Stripe Connect is not set up
  useEffect(() => {
    if (!stripeStatusLoading && user && !(stripeStatus as any)?.setupComplete) {
      setLocation('/manage/stripe-onboarding');
    }
  }, [stripeStatus, stripeStatusLoading, user, setLocation]);

  const form = useForm<PayoutFormData>({
    resolver: zodResolver(payoutFormSchema),
    defaultValues: {
      amount: 0,
      method: "",
      description: "",
    },
  });

  // Balance data query
  const { data: balanceData, isLoading: balanceLoading } = useQuery<BalanceData>({
    queryKey: ["/api/merchant/balance"],
    enabled: !!user
  });

  // Transactions query
  const { data: transactions = [] } = useQuery<BalanceTransaction[]>({
    queryKey: ["/api/merchant/transactions"],
    enabled: !!user
  });

  // Payout requests query
  const { data: payoutRequests = [] } = useQuery<PayoutRequest[]>({
    queryKey: ["/api/merchant/payouts"],
    enabled: !!user
  });

  // Payout mutation
  const payoutMutation = useMutation({
    mutationFn: async (data: PayoutFormData) => {
      const response = await apiRequest("POST", "/api/merchant/payout", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Payout Requested",
        description: "Your payout request has been submitted and will be processed shortly.",
      });
      setPayoutDialogOpen(false);
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/merchant/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/merchant/payouts"] });
    },
    onError: (error: any) => {
      toast({
        title: "Payout Failed",
        description: error.message || "Failed to process payout request",
        variant: "destructive",
      });
    },
  });

  const onSubmitPayout = (data: PayoutFormData) => {
    payoutMutation.mutate(data);
  };

  // Calculate analytics
  const analytics = useMemo(() => {
    if (!balanceData || !transactions.length) return null;

    let dateStart: Date;
    switch (dateRange) {
      case "7days":
        dateStart = subDays(new Date(), 7);
        break;
      case "30days":
        dateStart = subDays(new Date(), 30);
        break;
      case "90days":
        dateStart = subDays(new Date(), 90);
        break;
      case "thisMonth":
        dateStart = startOfMonth(new Date());
        break;
      default:
        dateStart = subDays(new Date(), 30);
    }

    const dateEnd = new Date();
    const periodTransactions = transactions.filter(t => 
      isWithinInterval(parseISO(t.createdAt), { start: dateStart, end: dateEnd })
    );

    const salesTransactions = periodTransactions.filter(t => t.type === 'sale');
    const payoutTransactions = periodTransactions.filter(t => t.type === 'payout');

    return {
      salesCount: salesTransactions.length,
      totalSales: salesTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0),
      payoutCount: payoutTransactions.length,
      totalPayouts: payoutTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0),
      avgSaleAmount: salesTransactions.length > 0 
        ? salesTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0) / salesTransactions.length
        : 0,
    };
  }, [balanceData, transactions, dateRange]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Please log in to access your merchant balance.</p>
        </div>
      </div>
    );
  }

  if (balanceLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="grid gap-6 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="pt-6">
                <div className="animate-pulse">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div className="h-8 bg-gray-200 rounded w-1/2"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Controls */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          {!stripeStatusLoading && (
            <div className={`flex items-center space-x-2 px-3 py-2 rounded-lg ${
              (stripeStatus as any)?.setupComplete 
                ? 'bg-green-500/20 border border-green-400/30' 
                : 'bg-blue-500/20 border border-blue-400/30'
            }`}>
              {(stripeStatus as any)?.setupComplete ? (
                <>
                  <Zap className="h-4 w-4 text-green-600" />
                  <span className="text-sm text-green-700">Instant Payouts Ready</span>
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4 text-blue-600" />
                  <span className="text-sm text-blue-700">Setup Required</span>
                </>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center space-x-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setViewMode(viewMode === "overview" ? "detailed" : "overview")}
          >
            <Eye className="h-4 w-4 mr-2" />
            {viewMode === "overview" ? "Detailed View" : "Overview"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/merchant/balance"] })}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Quick Payout Action */}
      <Card className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="bg-green-100 p-3 rounded-full">
                <Zap className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-green-900">Instant Payouts Ready</h3>
                <p className="text-green-700 text-sm">
                  Your funds will be transferred immediately via Stripe Connect
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className="text-right">
                <p className="text-sm font-medium text-green-900">Available for transfer</p>
                <p className="text-2xl font-bold text-green-600">
                  ${balanceData?.summary.availableForPayout.toFixed(2) || "0.00"}
                </p>
              </div>
              <Button
                onClick={() => setPayoutDialogOpen(true)}
                disabled={!balanceData?.summary.availableForPayout || balanceData.summary.availableForPayout < 10}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                <Zap className="h-4 w-4 mr-2" />
                Transfer Instantly
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available Balance</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              ${balanceData?.summary.availableForPayout.toFixed(2) || "0.00"}
            </div>
            <p className="text-xs text-muted-foreground">Ready for payout</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              ${balanceData?.summary.pendingFromSales.toFixed(2) || "0.00"}
            </div>
            <p className="text-xs text-muted-foreground">Processing sales</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Lifetime Earnings</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              ${balanceData?.summary.lifetimeEarnings.toFixed(2) || "0.00"}
            </div>
            <p className="text-xs text-muted-foreground">
              {analytics?.salesCount || 0} sales
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Withdrawn</CardTitle>
            <Banknote className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              ${balanceData?.summary.totalWithdrawn.toFixed(2) || "0.00"}
            </div>
            <p className="text-xs text-muted-foreground">
              {analytics?.payoutCount || 0} payouts
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {transactions.length > 0 ? (
            <div className="space-y-4">
              {transactions.slice(0, 10).map((transaction) => (
                <div key={transaction.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className={`p-2 rounded-full ${
                      transaction.type === 'sale' ? 'bg-green-100' : 'bg-blue-100'
                    }`}>
                      {transaction.type === 'sale' ? (
                        <ArrowUpRight className="h-4 w-4 text-green-600" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4 text-blue-600" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium">{transaction.description}</p>
                      <p className="text-sm text-gray-500">
                        {format(parseISO(transaction.createdAt), 'MMM dd, yyyy')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-semibold ${
                      transaction.type === 'sale' ? 'text-green-600' : 'text-blue-600'
                    }`}>
                      {transaction.type === 'sale' ? '+' : '-'}${parseFloat(transaction.amount).toFixed(2)}
                    </p>
                    <Badge variant={transaction.status === 'completed' ? 'default' : 'secondary'}>
                      {transaction.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500">No transactions yet</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payout Dialog */}
      <Dialog open={payoutDialogOpen} onOpenChange={setPayoutDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Payout</DialogTitle>
            <DialogDescription>
              Transfer your available balance to your connected account
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmitPayout)} className="space-y-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder="0.00"
                        min="10"
                        max={balanceData?.summary.availableForPayout || 0}
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="method"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payout Method</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select payout method" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="instant">Instant Transfer</SelectItem>
                        <SelectItem value="standard">Standard Transfer</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description (Optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Add a note for this payout..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end space-x-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPayoutDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={payoutMutation.isPending}
                >
                  {payoutMutation.isPending ? "Processing..." : "Request Payout"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
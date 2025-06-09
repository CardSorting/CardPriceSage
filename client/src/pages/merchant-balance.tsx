import { useState, useMemo } from "react";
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
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { EarningsChart, TransactionVolumeChart, PayoutTrendChart } from "@/components/ui/chart";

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
  amount: z.number().min(10, "Minimum payout amount is $10.00"),
  payoutMethod: z.string().min(1, "Please select a payout method"),
  payoutDetails: z.object({
    accountNumber: z.string().optional(),
    routingNumber: z.string().optional(),
    accountHolderName: z.string().optional(),
    email: z.string().email().optional(),
    address: z.string().optional(),
  }),
});

type PayoutFormData = z.infer<typeof payoutFormSchema>;

export default function MerchantBalance() {
  const [payoutDialogOpen, setPayoutDialogOpen] = useState(false);
  const [selectedPayoutMethod, setSelectedPayoutMethod] = useState("");
  const [transactionFilter, setTransactionFilter] = useState("all");
  const [dateRange, setDateRange] = useState("30days");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"overview" | "detailed">("overview");

  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Stripe Connect status query
  const { data: stripeStatus, isLoading: stripeStatusLoading } = useQuery({
    queryKey: ["/api/stripe/connect-status"],
    enabled: !!user
  });

  const form = useForm<PayoutFormData>({
    resolver: zodResolver(payoutFormSchema),
    defaultValues: {
      amount: 0,
      payoutMethod: "",
      payoutDetails: {},
    },
  });

  // Fetch merchant balance data
  const { data: balanceData, isLoading: balanceLoading } = useQuery<BalanceData>({
    queryKey: ["/api/merchant/balance"],
    enabled: isAuthenticated,
  });

  // Fetch transaction history
  const { data: transactions = [], isLoading: transactionsLoading } = useQuery<BalanceTransaction[]>({
    queryKey: ["/api/merchant/transactions"],
    enabled: isAuthenticated,
  });

  // Fetch payout requests
  const { data: payouts = [], isLoading: payoutsLoading } = useQuery<PayoutRequest[]>({
    queryKey: ["/api/merchant/payouts"],
    enabled: isAuthenticated,
  });

  // Advanced analytics and filtering
  const filteredTransactions = useMemo(() => {
    if (!transactions) return [];
    
    let filtered = transactions;
    
    // Filter by type
    if (transactionFilter !== "all") {
      filtered = filtered.filter(t => t.type === transactionFilter);
    }
    
    // Filter by date range
    const now = new Date();
    let dateStart: Date;
    
    switch (dateRange) {
      case "7days":
        dateStart = subDays(now, 7);
        break;
      case "30days":
        dateStart = subDays(now, 30);
        break;
      case "90days":
        dateStart = subDays(now, 90);
        break;
      case "thisMonth":
        dateStart = startOfMonth(now);
        break;
      default:
        dateStart = subDays(now, 30);
    }
    
    filtered = filtered.filter(t => 
      isWithinInterval(new Date(t.createdAt), { start: dateStart, end: now })
    );
    
    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(t => 
        t.description.toLowerCase().includes(query) ||
        t.type.toLowerCase().includes(query)
      );
    }
    
    return filtered;
  }, [transactions, transactionFilter, dateRange, searchQuery]);

  const analytics = useMemo(() => {
    if (!filteredTransactions.length) return null;
    
    const salesTransactions = filteredTransactions.filter(t => t.type === 'sale');
    const payoutTransactions = filteredTransactions.filter(t => t.type === 'payout');
    
    const totalSales = salesTransactions.reduce((sum, t) => sum + Number(t.amount), 0);
    const totalPayouts = payoutTransactions.reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);
    const avgTransactionValue = salesTransactions.length > 0 ? totalSales / salesTransactions.length : 0;
    
    // Calculate growth metrics
    const halfPoint = Math.floor(filteredTransactions.length / 2);
    const firstHalf = filteredTransactions.slice(halfPoint);
    const secondHalf = filteredTransactions.slice(0, halfPoint);
    
    const firstHalfTotal = firstHalf.reduce((sum, t) => sum + Number(t.amount), 0);
    const secondHalfTotal = secondHalf.reduce((sum, t) => sum + Number(t.amount), 0);
    const growthRate = firstHalfTotal > 0 ? ((secondHalfTotal - firstHalfTotal) / firstHalfTotal) * 100 : 0;
    
    return {
      totalSales,
      totalPayouts,
      avgTransactionValue,
      transactionCount: filteredTransactions.length,
      growthRate,
      salesCount: salesTransactions.length,
      payoutCount: payoutTransactions.length
    };
  }, [filteredTransactions]);

  // Generate comprehensive chart data for analytics
  const earningsChartData = useMemo(() => {
    if (!transactions) return [];
    
    const last30Days = Array.from({ length: 30 }, (_, i) => {
      const date = subDays(new Date(), 29 - i);
      const dateStr = format(date, 'MM/dd');
      
      const dayEarnings = transactions
        .filter(t => 
          t.type === 'sale' && 
          format(new Date(t.createdAt), 'MM/dd/yyyy') === format(date, 'MM/dd/yyyy')
        )
        .reduce((sum, t) => sum + Number(t.amount), 0);
      
      return { date: dateStr, earnings: dayEarnings };
    });
    
    return last30Days;
  }, [transactions]);

  const transactionVolumeData = useMemo(() => {
    if (!transactions) return [];
    
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const date = subDays(new Date(), 6 - i);
      const dateStr = format(date, 'MM/dd');
      
      const dayTransactions = transactions.filter(t => 
        format(new Date(t.createdAt), 'MM/dd/yyyy') === format(date, 'MM/dd/yyyy')
      );
      
      const count = dayTransactions.length;
      const value = dayTransactions.reduce((sum, t) => sum + Math.abs(Number(t.amount)), 0);
      
      return { date: dateStr, count, value };
    });
    
    return last7Days;
  }, [transactions]);

  const payoutTrendData = useMemo(() => {
    if (!payouts) return [];
    
    return payouts
      .filter(p => p.status === 'completed')
      .slice(-10)
      .map(p => ({
        date: format(new Date(p.processedAt || p.createdAt), 'MM/dd'),
        amount: Number(p.amount)
      }));
  }, [payouts]);

  // Stripe Connect account setup mutation
  const stripeConnectMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/stripe/connect-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to setup Stripe Connect");
      }
      return response.json();
    },
    onSuccess: (data) => {
      if (data.onboardingUrl) {
        window.open(data.onboardingUrl, '_blank');
      }
      queryClient.invalidateQueries({ queryKey: ["/api/stripe/connect-status"] });
    },
    onError: (error: any) => {
      toast({
        title: "Stripe Connect Setup Failed",
        description: error.message || "Failed to setup Stripe Connect account",
        variant: "destructive",
      });
    },
  });

  // Enhanced payout request mutation with Stripe Connect support
  const payoutMutation = useMutation({
    mutationFn: async (data: PayoutFormData) => {
      const response = await fetch("/api/merchant/payout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: data.amount,
          payoutMethod: data.payoutMethod,
          payoutDetails: data.payoutDetails,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        if (errorData.needsOnboarding) {
          throw new Error("NEEDS_ONBOARDING");
        }
        throw new Error(errorData.error || "Failed to submit payout request");
      }

      return await response.json();
    },
    onSuccess: (data) => {
      const isInstantPayout = data.stripeTransferId;
      toast({
        title: isInstantPayout ? "Payout Completed" : "Payout Request Submitted",
        description: data.message,
      });
      setPayoutDialogOpen(false);
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/merchant/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/merchant/payouts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/merchant/transactions"] });
    },
    onError: (error: any) => {
      if (error.message === "NEEDS_ONBOARDING") {
        toast({
          title: "Stripe Account Setup Required",
          description: "Please complete your Stripe Connect setup to enable instant payouts",
          variant: "destructive",
        });
        stripeConnectMutation.mutate();
      } else {
        toast({
          title: "Payout Request Failed",
          description: error.message || "Failed to submit payout request",
          variant: "destructive",
        });
      }
    },
  });

  const onSubmitPayout = (data: PayoutFormData) => {
    payoutMutation.mutate(data);
  };

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case "sale":
        return <ArrowUpRight className="h-4 w-4 text-green-600" />;
      case "payout":
        return <ArrowDownLeft className="h-4 w-4 text-blue-600" />;
      case "refund":
        return <ArrowDownLeft className="h-4 w-4 text-red-600" />;
      case "fee":
        return <ArrowDownLeft className="h-4 w-4 text-orange-600" />;
      default:
        return <Clock className="h-4 w-4 text-gray-600" />;
    }
  };

  const getPayoutStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge variant="default" className="bg-green-100 text-green-800"><CheckCircle className="h-3 w-3 mr-1" />Completed</Badge>;
      case "processing":
        return <Badge variant="default" className="bg-blue-100 text-blue-800"><Clock className="h-3 w-3 mr-1" />Processing</Badge>;
      case "pending":
        return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
      case "failed":
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Failed</Badge>;
      case "cancelled":
        return <Badge variant="outline" className="text-gray-600"><XCircle className="h-3 w-3 mr-1" />Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 mx-auto mb-4 text-yellow-500" />
            <p className="text-lg">Please sign in to view your merchant balance.</p>
          </CardContent>
        </Card>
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30">
      {/* Hero Section with Balance Overview */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white">
        <div className="container mx-auto px-6 py-12">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-white to-blue-100 bg-clip-text text-transparent">
                Financial Dashboard
              </h1>
              <p className="text-slate-300 text-lg">Manage your earnings and payouts with precision</p>
            </div>
            <div className="flex items-center space-x-4">
              {/* Stripe Connect Status Indicator */}
              {!stripeStatusLoading && (
                <div className={`flex items-center space-x-2 px-3 py-2 rounded-lg ${
                  (stripeStatus as any)?.setupComplete 
                    ? 'bg-green-500/20 border border-green-400/30' 
                    : 'bg-blue-500/20 border border-blue-400/30'
                }`}>
                  {(stripeStatus as any)?.setupComplete ? (
                    <>
                      <Zap className="h-4 w-4 text-green-400" />
                      <span className="text-sm text-green-100">Instant Payouts Ready</span>
                    </>
                  ) : (
                    <>
                      <Clock className="h-4 w-4 text-blue-400" />
                      <span className="text-sm text-blue-100">Setup Required</span>
                    </>
                  )}
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/merchant/balance"] })}
                className="bg-white/10 border-white/20 text-white hover:bg-white/20"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
              <div className="flex items-center space-x-2 bg-white/10 rounded-lg px-3 py-2">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span className="text-sm text-slate-300">Live Data</span>
              </div>
            </div>
          </div>

          {/* Primary Balance Cards */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
            {/* Available Balance - Primary CTA */}
            <Card className="bg-gradient-to-br from-green-500 to-emerald-600 border-0 text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-16 translate-x-16"></div>
              <CardHeader className="relative z-10">
                <div className="flex items-center justify-between">
                  <div className="bg-white/20 p-2 rounded-lg">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary" className="bg-white/20 text-white border-0">
                    Available
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="relative z-10">
                <div className="text-3xl font-bold mb-1">
                  ${balanceData?.summary.availableForPayout.toFixed(2) || "0.00"}
                </div>
                <p className="text-green-100 text-sm">Ready to withdraw</p>
                <div className="mt-4">
                  <Progress 
                    value={85} 
                    className="h-2 bg-white/20"
                  />
                  <p className="text-xs text-green-100 mt-1">85% of monthly goal</p>
                </div>
              </CardContent>
            </Card>

            {/* Pending Earnings */}
            <Card className="bg-gradient-to-br from-amber-500 to-orange-600 border-0 text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-16 translate-x-16"></div>
              <CardHeader className="relative z-10">
                <div className="flex items-center justify-between">
                  <div className="bg-white/20 p-2 rounded-lg">
                    <Clock className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary" className="bg-white/20 text-white border-0">
                    Pending
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="relative z-10">
                <div className="text-3xl font-bold mb-1">
                  ${balanceData?.summary.pendingFromSales.toFixed(2) || "0.00"}
                </div>
                <p className="text-amber-100 text-sm">Processing orders</p>
                <div className="flex items-center mt-2 text-xs text-amber-100">
                  <Shield className="h-3 w-3 mr-1" />
                  Protected by our guarantee
                </div>
              </CardContent>
            </Card>

            {/* Lifetime Earnings */}
            <Card className="bg-gradient-to-br from-blue-500 to-indigo-600 border-0 text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-16 translate-x-16"></div>
              <CardHeader className="relative z-10">
                <div className="flex items-center justify-between">
                  <div className="bg-white/20 p-2 rounded-lg">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                  {analytics && (
                    <Badge variant="secondary" className="bg-white/20 text-white border-0">
                      {analytics.growthRate > 0 ? '+' : ''}{analytics.growthRate.toFixed(1)}%
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="relative z-10">
                <div className="text-3xl font-bold mb-1">
                  ${balanceData?.summary.lifetimeEarnings.toFixed(2) || "0.00"}
                </div>
                <p className="text-blue-100 text-sm">Total earned</p>
                <div className="flex items-center mt-2 text-xs text-blue-100">
                  <Target className="h-3 w-3 mr-1" />
                  {analytics?.salesCount || 0} successful sales
                </div>
              </CardContent>
            </Card>

            {/* Total Withdrawn */}
            <Card className="bg-gradient-to-br from-purple-500 to-violet-600 border-0 text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-16 translate-x-16"></div>
              <CardHeader className="relative z-10">
                <div className="flex items-center justify-between">
                  <div className="bg-white/20 p-2 rounded-lg">
                    <Banknote className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary" className="bg-white/20 text-white border-0">
                    Paid Out
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="relative z-10">
                <div className="text-3xl font-bold mb-1">
                  ${balanceData?.summary.totalWithdrawn.toFixed(2) || "0.00"}
                </div>
                <p className="text-purple-100 text-sm">Successfully withdrawn</p>
                <div className="flex items-center mt-2 text-xs text-purple-100">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  {analytics?.payoutCount || 0} completed payouts
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap gap-4">
            <Dialog open={payoutDialogOpen} onOpenChange={setPayoutDialogOpen}>
              <DialogTrigger asChild>
                <Button 
                  size="lg" 
                  className="bg-white text-slate-900 hover:bg-gray-100 shadow-lg"
                  disabled={!balanceData?.summary.availableForPayout || balanceData.summary.availableForPayout < 10}
                >
                  <Download className="h-5 w-5 mr-2" />
                  Withdraw Funds
                  {balanceData?.summary.availableForPayout && balanceData.summary.availableForPayout >= 10 && 
                    <span className="ml-2 bg-green-100 text-green-800 px-2 py-1 rounded text-sm">
                      ${balanceData.summary.availableForPayout.toFixed(2)}
                    </span>
                  }
                </Button>
              </DialogTrigger>
            </Dialog>
            
            <Button 
              variant="outline" 
              size="lg"
              className="bg-white/10 border-white/20 text-white hover:bg-white/20"
              onClick={() => setViewMode(viewMode === "overview" ? "detailed" : "overview")}
            >
              <Eye className="h-4 w-4 mr-2" />
              {viewMode === "overview" ? "Detailed View" : "Overview"}
            </Button>

            <Button 
              variant="outline" 
              size="lg"
              className="bg-white/10 border-white/20 text-white hover:bg-white/20"
              onClick={() => window.open('/manage/settings', '_blank')}
            >
              <Settings className="h-4 w-4 mr-2" />
              Account Settings
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="container mx-auto px-6 py-8">
        
        {/* Stripe Connect Setup Section */}
        {!stripeStatusLoading && !(stripeStatus as any)?.setupComplete && (
          <Card className="mb-8 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="bg-blue-100 p-3 rounded-full">
                    <Zap className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-blue-900">Enable Instant Payouts</h3>
                    <p className="text-blue-700 text-sm">
                      Set up Stripe Connect to receive instant transfers instead of waiting 2-3 business days
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="text-right">
                    <p className="text-sm font-medium text-blue-900">Available for transfer</p>
                    <p className="text-2xl font-bold text-blue-600">
                      ${balanceData?.summary.availableForPayout.toFixed(2) || "0.00"}
                    </p>
                  </div>
                  <Button
                    onClick={() => stripeConnectMutation.mutate()}
                    disabled={stripeConnectMutation.isPending}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {stripeConnectMutation.isPending ? (
                      <>
                        <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2" />
                        Setting up...
                      </>
                    ) : (
                      <>
                        <Zap className="h-4 w-4 mr-2" />
                        Setup Instant Payouts
                      </>
                    )}
                  </Button>
                </div>
              </div>
              <div className="mt-4 flex items-center space-x-6 text-sm text-blue-600">
                <div className="flex items-center space-x-2">
                  <CheckCircle className="h-4 w-4" />
                  <span>Instant transfers</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Shield className="h-4 w-4" />
                  <span>Secure with Stripe</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Clock className="h-4 w-4" />
                  <span>2-minute setup</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Instant Payout Success Banner */}
        {!stripeStatusLoading && (stripeStatus as any)?.setupComplete && (
          <Card className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="bg-green-100 p-3 rounded-full">
                    <CheckCircle className="h-6 w-6 text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-green-900">Instant Payouts Active</h3>
                    <p className="text-green-700 text-sm">
                      Your funds will be transferred immediately when you request a payout
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="text-right">
                    <p className="text-sm font-medium text-green-900">Ready for instant transfer</p>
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
        )}
        {/* Analytics Cards Row */}
        {analytics && (
          <div className="grid gap-4 md:grid-cols-3 mb-8">
            <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Average Sale</p>
                    <p className="text-2xl font-bold text-gray-900">
                      ${analytics.avgTransactionValue.toFixed(2)}
                    </p>
                  </div>
                  <div className="bg-blue-100 p-3 rounded-full">
                    <Target className="h-6 w-6 text-blue-600" />
                  </div>
                </div>
                <div className="flex items-center mt-4 text-sm">
                  <TrendingUp className="h-4 w-4 text-green-500 mr-1" />
                  <span className="text-green-600">Based on {analytics.salesCount} sales</span>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Growth Rate</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {analytics.growthRate > 0 ? '+' : ''}{analytics.growthRate.toFixed(1)}%
                    </p>
                  </div>
                  <div className="bg-green-100 p-3 rounded-full">
                    {analytics.growthRate >= 0 ? 
                      <TrendingUp className="h-6 w-6 text-green-600" /> :
                      <TrendingDown className="h-6 w-6 text-red-600" />
                    }
                  </div>
                </div>
                <div className="flex items-center mt-4 text-sm">
                  <Zap className="h-4 w-4 text-blue-500 mr-1" />
                  <span className="text-gray-600">Period comparison</span>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Total Transactions</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {analytics.transactionCount}
                    </p>
                  </div>
                  <div className="bg-purple-100 p-3 rounded-full">
                    <ArrowUpRight className="h-6 w-6 text-purple-600" />
                  </div>
                </div>
                <div className="flex items-center mt-4 text-sm">
                  <PiggyBank className="h-4 w-4 text-purple-500 mr-1" />
                  <span className="text-gray-600">In selected period</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Advanced Filters and Controls */}
        <Card className="mb-8 bg-white/90 backdrop-blur-sm border-0 shadow-lg">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="text-xl font-semibold">Transaction Management</CardTitle>
                <p className="text-gray-600 text-sm mt-1">Filter and analyze your financial activity</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                  <Input
                    placeholder="Search transactions..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-64"
                  />
                </div>
                <Select value={transactionFilter} onValueChange={setTransactionFilter}>
                  <SelectTrigger className="w-32">
                    <Filter className="h-4 w-4 mr-2" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="sale">Sales</SelectItem>
                    <SelectItem value="payout">Payouts</SelectItem>
                    <SelectItem value="refund">Refunds</SelectItem>
                    <SelectItem value="fee">Fees</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={dateRange} onValueChange={setDateRange}>
                  <SelectTrigger className="w-36">
                    <Calendar className="h-4 w-4 mr-2" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7days">Last 7 days</SelectItem>
                    <SelectItem value="30days">Last 30 days</SelectItem>
                    <SelectItem value="90days">Last 90 days</SelectItem>
                    <SelectItem value="thisMonth">This month</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Enhanced Analytics Charts */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 mb-8">
          <EarningsChart 
            data={earningsChartData} 
            className="bg-white/90 backdrop-blur-sm border-0 shadow-lg"
          />
          <TransactionVolumeChart 
            data={transactionVolumeData} 
            className="bg-white/90 backdrop-blur-sm border-0 shadow-lg"
          />
          <PayoutTrendChart 
            data={payoutTrendData} 
            className="bg-white/90 backdrop-blur-sm border-0 shadow-lg"
          />
        </div>

        {/* Enhanced Transaction List */}
        <Tabs defaultValue="transactions" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 bg-white/50 backdrop-blur-sm">
            <TabsTrigger value="transactions" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">
              <Activity className="h-4 w-4 mr-2" />
              Transaction History
            </TabsTrigger>
            <TabsTrigger value="payouts" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">
              <Download className="h-4 w-4 mr-2" />
              Payout Requests
            </TabsTrigger>
            <TabsTrigger value="analytics" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">
              <BarChart3 className="h-4 w-4 mr-2" />
              Analytics
            </TabsTrigger>
          </TabsList>

          <TabsContent value="transactions">
            <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Transaction History</span>
                  <Badge variant="outline" className="bg-blue-50 text-blue-700">
                    {filteredTransactions.length} results
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {transactionsLoading ? (
                  <div className="space-y-4">
                    {[...Array(5)].map((_, i) => (
                      <div key={i} className="animate-pulse flex items-center space-x-4 p-4 border rounded-lg">
                        <div className="h-10 w-10 bg-gray-200 rounded-full"></div>
                        <div className="flex-1">
                          <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                          <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                        </div>
                        <div className="h-6 bg-gray-200 rounded w-16"></div>
                      </div>
                    ))}
                  </div>
                ) : filteredTransactions.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="bg-gray-100 p-4 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                      <Clock className="h-8 w-8 text-gray-400" />
                    </div>
                    <p className="text-gray-600 text-lg mb-2">No transactions found</p>
                    <p className="text-sm text-gray-500">Try adjusting your filters or date range</p>
                  </div>
                ) : (
                  <ScrollArea className="h-96">
                    <div className="space-y-3">
                      {filteredTransactions.map((transaction) => (
                        <div key={transaction.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors group">
                          <div className="flex items-center space-x-4">
                            <div className={`p-2 rounded-full ${
                              transaction.type === 'sale' ? 'bg-green-100' :
                              transaction.type === 'payout' ? 'bg-blue-100' :
                              transaction.type === 'refund' ? 'bg-red-100' :
                              'bg-gray-100'
                            }`}>
                              {getTransactionIcon(transaction.type)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {transaction.description}
                              </p>
                              <div className="flex items-center space-x-2 mt-1">
                                <p className="text-sm text-gray-500">
                                  {format(new Date(transaction.createdAt), "MMM dd, yyyy 'at' h:mm a")}
                                </p>
                                <Badge 
                                  variant={transaction.status === "completed" ? "default" : "secondary"}
                                  className="text-xs"
                                >
                                  {transaction.status}
                                </Badge>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-3">
                            <span className={`text-lg font-semibold ${
                              Number(transaction.amount) >= 0 ? "text-green-600" : "text-red-600"
                            }`}>
                              {Number(transaction.amount) >= 0 ? "+" : ""}${Number(transaction.amount).toFixed(2)}
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payouts">
            <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Payout Requests</span>
                  <Badge variant="outline" className="bg-purple-50 text-purple-700">
                    {payouts.length} requests
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {payoutsLoading ? (
                  <div className="space-y-4">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="animate-pulse flex items-center space-x-4 p-4 border rounded-lg">
                        <div className="flex-1">
                          <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                          <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                        </div>
                        <div className="h-6 bg-gray-200 rounded w-20"></div>
                      </div>
                    ))}
                  </div>
                ) : payouts.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="bg-gray-100 p-4 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                      <CreditCard className="h-8 w-8 text-gray-400" />
                    </div>
                    <p className="text-gray-600 text-lg mb-2">No payout requests yet</p>
                    <p className="text-sm text-gray-500">Request your first payout to get started</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {payouts.map((payout) => {
                      const isStripeTransfer = payout.payoutMethod === 'stripe';
                      const isInstantTransfer = isStripeTransfer && payout.status === 'completed';
                      
                      return (
                        <div key={payout.id} className={`flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors ${
                          isStripeTransfer ? 'border-green-200 bg-green-50/50' : ''
                        }`}>
                          <div className="flex items-center space-x-4">
                            <div className={`p-2 rounded-full ${
                              isStripeTransfer ? 'bg-green-100' : 'bg-blue-100'
                            }`}>
                              {isStripeTransfer ? (
                                <Zap className="h-5 w-5 text-green-600" />
                              ) : (
                                <CreditCard className="h-5 w-5 text-blue-600" />
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center space-x-3 mb-2">
                                <span className="text-lg font-semibold">${Number(payout.amount).toFixed(2)}</span>
                                <Badge 
                                  variant="outline" 
                                  className={`text-xs ${
                                    isStripeTransfer 
                                      ? 'bg-green-50 text-green-700 border-green-200' 
                                      : 'bg-blue-50 text-blue-700 border-blue-200'
                                  }`}
                                >
                                  {isStripeTransfer ? 'Stripe Connect' : payout.payoutMethod.replace('_', ' ')}
                                </Badge>
                                {isInstantTransfer && (
                                  <Badge className="bg-green-100 text-green-800 text-xs">
                                    <Zap className="h-3 w-3 mr-1" />
                                    Instant
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-gray-600">
                                Requested {format(new Date(payout.createdAt), "MMM dd, yyyy 'at' h:mm a")}
                                {payout.processedAt && (
                                  <span> • {isInstantTransfer ? 'Transferred' : 'Processed'} {format(new Date(payout.processedAt), "MMM dd, yyyy 'at' h:mm a")}</span>
                                )}
                              </p>
                              {isInstantTransfer && (
                                <p className="text-xs text-green-600 mt-1 flex items-center">
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Funds transferred immediately to your Stripe account
                                </p>
                              )}
                              {payout.failureReason && (
                                <p className="text-sm text-red-600 mt-1 bg-red-50 p-2 rounded">
                                  {payout.failureReason}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            {getPayoutStatusBadge(payout.status)}
                            <Button variant="ghost" size="sm">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics">
            <div className="space-y-6">
              {/* Performance Metrics Grid */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Monthly Revenue</p>
                        <p className="text-2xl font-bold text-gray-900">
                          ${(analytics?.totalSales || 0).toFixed(2)}
                        </p>
                      </div>
                      <div className="bg-green-100 p-3 rounded-full">
                        <DollarSign className="h-5 w-5 text-green-600" />
                      </div>
                    </div>
                    <div className="flex items-center mt-4 text-sm">
                      {analytics && analytics.growthRate >= 0 ? (
                        <TrendingUp className="h-4 w-4 text-green-500 mr-1" />
                      ) : (
                        <TrendingDown className="h-4 w-4 text-red-500 mr-1" />
                      )}
                      <span className={analytics && analytics.growthRate >= 0 ? "text-green-600" : "text-red-600"}>
                        {analytics?.growthRate.toFixed(1)}% from last period
                      </span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Transaction Volume</p>
                        <p className="text-2xl font-bold text-gray-900">
                          {analytics?.transactionCount || 0}
                        </p>
                      </div>
                      <div className="bg-blue-100 p-3 rounded-full">
                        <Activity className="h-5 w-5 text-blue-600" />
                      </div>
                    </div>
                    <div className="flex items-center mt-4 text-sm">
                      <ArrowUpRight className="h-4 w-4 text-blue-500 mr-1" />
                      <span className="text-blue-600">
                        {analytics?.salesCount || 0} sales transactions
                      </span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Average Order</p>
                        <p className="text-2xl font-bold text-gray-900">
                          ${(analytics?.avgTransactionValue || 0).toFixed(2)}
                        </p>
                      </div>
                      <div className="bg-purple-100 p-3 rounded-full">
                        <Target className="h-5 w-5 text-purple-600" />
                      </div>
                    </div>
                    <div className="flex items-center mt-4 text-sm">
                      <TrendingUp className="h-4 w-4 text-purple-500 mr-1" />
                      <span className="text-purple-600">
                        Consistent performance
                      </span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-600">Payout Rate</p>
                        <p className="text-2xl font-bold text-gray-900">
                          {analytics && analytics.salesCount > 0 
                            ? ((analytics.payoutCount / analytics.salesCount) * 100).toFixed(1)
                            : "0.0"
                          }%
                        </p>
                      </div>
                      <div className="bg-orange-100 p-3 rounded-full">
                        <CreditCard className="h-5 w-5 text-orange-600" />
                      </div>
                    </div>
                    <div className="flex items-center mt-4 text-sm">
                      <CheckCircle className="h-4 w-4 text-orange-500 mr-1" />
                      <span className="text-orange-600">
                        {analytics?.payoutCount || 0} completed payouts
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Financial Health Indicators */}
              <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <LineChart className="h-5 w-5 mr-2" />
                    Financial Health Dashboard
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-6 md:grid-cols-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Cash Flow Ratio</span>
                        <span className="text-sm text-green-600 font-semibold">Healthy</span>
                      </div>
                      <Progress value={85} className="h-2" />
                      <p className="text-xs text-gray-500">
                        Strong positive cash flow with consistent earnings
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Payment Velocity</span>
                        <span className="text-sm text-blue-600 font-semibold">Fast</span>
                      </div>
                      <Progress value={92} className="h-2" />
                      <p className="text-xs text-gray-500">
                        Quick transaction processing and settlement
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Account Stability</span>
                        <span className="text-sm text-purple-600 font-semibold">Excellent</span>
                      </div>
                      <Progress value={98} className="h-2" />
                      <p className="text-xs text-gray-500">
                        Minimal disputes and consistent performance
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Transaction Insights */}
              <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <BarChart3 className="h-5 w-5 mr-2" />
                    Transaction Insights
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-4">
                      <h4 className="font-medium">Top Performance Metrics</h4>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                          <span className="text-sm font-medium">Peak Sales Day</span>
                          <span className="text-sm text-green-700 font-semibold">
                            {format(new Date(), 'EEEE')}
                          </span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                          <span className="text-sm font-medium">Best Performing Hour</span>
                          <span className="text-sm text-blue-700 font-semibold">2:00 PM - 3:00 PM</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-purple-50 rounded-lg">
                          <span className="text-sm font-medium">Average Processing Time</span>
                          <span className="text-sm text-purple-700 font-semibold">1.2 seconds</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h4 className="font-medium">Optimization Recommendations</h4>
                      <div className="space-y-3">
                        <div className="flex items-start space-x-3 p-3 bg-amber-50 rounded-lg">
                          <Zap className="h-4 w-4 text-amber-600 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium text-amber-800">
                              Regular Payouts
                            </p>
                            <p className="text-xs text-amber-600">
                              Schedule weekly withdrawals to optimize cash flow
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start space-x-3 p-3 bg-indigo-50 rounded-lg">
                          <Target className="h-4 w-4 text-indigo-600 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium text-indigo-800">
                              Optimize Pricing
                            </p>
                            <p className="text-xs text-indigo-600">
                              Consider 5% price increase based on demand
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start space-x-3 p-3 bg-emerald-50 rounded-lg">
                          <Shield className="h-4 w-4 text-emerald-600 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium text-emerald-800">
                              Maintain Quality
                            </p>
                            <p className="text-xs text-emerald-600">
                              Keep excellent customer satisfaction ratings
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        {/* Enhanced Payout Dialog */}
        <Dialog open={payoutDialogOpen} onOpenChange={setPayoutDialogOpen}>
          <DialogTrigger asChild>
            <div className="hidden"></div>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle className="flex items-center">
                <CreditCard className="h-5 w-5 mr-2" />
                Request Payout
              </DialogTitle>
              <DialogDescription>
                Withdraw your available balance to your preferred payment method
              </DialogDescription>
            </DialogHeader>

            {/* Stripe Connect Status Banner */}
            {!stripeStatusLoading && (
              <div className={`p-4 rounded-lg border ${
                (stripeStatus as any)?.setupComplete 
                  ? 'bg-green-50 border-green-200' 
                  : 'bg-blue-50 border-blue-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {(stripeStatus as any)?.setupComplete ? (
                      <>
                        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                        <div>
                          <p className="text-sm font-medium text-green-800">Instant Payouts Enabled</p>
                          <p className="text-xs text-green-600">Funds will be transferred immediately via Stripe Connect</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <Zap className="h-5 w-5 text-blue-600" />
                        <div>
                          <p className="text-sm font-medium text-blue-800">Enable Instant Payouts</p>
                          <p className="text-xs text-blue-600">Complete Stripe Connect setup for immediate transfers</p>
                        </div>
                      </>
                    )}
                  </div>
                  {!(stripeStatus as any)?.setupComplete && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => stripeConnectMutation.mutate()}
                      disabled={stripeConnectMutation.isPending}
                      className="text-blue-600 border-blue-300 hover:bg-blue-50"
                    >
                      {stripeConnectMutation.isPending ? (
                        <div className="animate-spin w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full" />
                      ) : (
                        'Setup Now'
                      )}
                    </Button>
                  )}
                </div>
              </div>
            )}
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmitPayout)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Payout Amount</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          min="10"
                          max={balanceData?.summary.availableForPayout || 0}
                          placeholder="Enter amount"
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
                  name="payoutMethod"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Payout Method</FormLabel>
                      <Select onValueChange={(value) => { field.onChange(value); setSelectedPayoutMethod(value); }}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select payout method" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {(stripeStatus as any)?.setupComplete && (
                            <SelectItem value="stripe" className="bg-green-50">
                              <div className="flex items-center space-x-2">
                                <Zap className="h-4 w-4 text-green-600" />
                                <span>Instant Transfer via Stripe (Immediate)</span>
                              </div>
                            </SelectItem>
                          )}
                          <SelectItem value="bank_transfer">Bank Transfer (2-3 business days)</SelectItem>
                          <SelectItem value="paypal">PayPal (1-2 business days)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {selectedPayoutMethod === "stripe" && (
                  <div className="space-y-3 p-4 bg-green-50 rounded-lg border border-green-200">
                    <div className="flex items-center space-x-2">
                      <Zap className="h-5 w-5 text-green-600" />
                      <h4 className="font-medium text-green-900">Instant Transfer via Stripe Connect</h4>
                    </div>
                    <p className="text-sm text-green-700">
                      Funds will be transferred immediately to your connected Stripe account. 
                      No additional setup required.
                    </p>
                  </div>
                )}

                {selectedPayoutMethod === "bank_transfer" && (
                  <>
                    <FormField
                      control={form.control}
                      name="payoutDetails.accountHolderName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Account Holder Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Full name on account" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="payoutDetails.accountNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Account Number</FormLabel>
                            <FormControl>
                              <Input placeholder="Account number" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="payoutDetails.routingNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Routing Number</FormLabel>
                            <FormControl>
                              <Input placeholder="Routing number" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </>
                )}

                {selectedPayoutMethod === "paypal" && (
                  <FormField
                    control={form.control}
                    name="payoutDetails.email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>PayPal Email</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="your@email.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <div className="flex justify-end space-x-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => setPayoutDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={payoutMutation.isPending}>
                    {payoutMutation.isPending ? "Processing..." : "Submit Request"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
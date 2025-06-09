import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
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
  XCircle
} from "lucide-react";
import { format } from "date-fns";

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
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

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

  // Payout request mutation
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
        throw new Error(errorData.error || "Failed to submit payout request");
      }

      return await response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Payout Request Submitted",
        description: data.message,
      });
      setPayoutDialogOpen(false);
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/merchant/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/merchant/payouts"] });
    },
    onError: (error: any) => {
      toast({
        title: "Payout Request Failed",
        description: error.message || "Failed to submit payout request",
        variant: "destructive",
      });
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
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Merchant Balance</h1>
        <p className="text-gray-600">Track your earnings, manage payouts, and view transaction history</p>
      </div>

      {/* Balance Overview Cards */}
      <div className="grid gap-6 md:grid-cols-4 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available Balance</CardTitle>
            <DollarSign className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              ${balanceData?.summary.availableForPayout.toFixed(2) || "0.00"}
            </div>
            <p className="text-xs text-gray-600 mt-1">Ready for payout</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Earnings</CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              ${balanceData?.summary.pendingFromSales.toFixed(2) || "0.00"}
            </div>
            <p className="text-xs text-gray-600 mt-1">From recent sales</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Lifetime Earnings</CardTitle>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              ${balanceData?.summary.lifetimeEarnings.toFixed(2) || "0.00"}
            </div>
            <p className="text-xs text-gray-600 mt-1">Total earnings</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Withdrawn</CardTitle>
            <CreditCard className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              ${balanceData?.summary.totalWithdrawn.toFixed(2) || "0.00"}
            </div>
            <p className="text-xs text-gray-600 mt-1">Successfully paid out</p>
          </CardContent>
        </Card>
      </div>

      {/* Action Button */}
      <div className="mb-8">
        <Dialog open={payoutDialogOpen} onOpenChange={setPayoutDialogOpen}>
          <DialogTrigger asChild>
            <Button 
              size="lg" 
              className="bg-green-600 hover:bg-green-700"
              disabled={!balanceData?.summary.availableForPayout || balanceData.summary.availableForPayout < 10}
            >
              <Download className="h-4 w-4 mr-2" />
              Request Payout
              {balanceData?.summary.availableForPayout && balanceData.summary.availableForPayout >= 10 && 
                ` ($${balanceData.summary.availableForPayout.toFixed(2)} available)`
              }
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Request Payout</DialogTitle>
              <DialogDescription>
                Request a payout from your available balance. Minimum payout amount is $10.00.
              </DialogDescription>
            </DialogHeader>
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
                          <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                          <SelectItem value="paypal">PayPal</SelectItem>
                          <SelectItem value="stripe">Stripe Connect</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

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

      {/* Tabs for detailed information */}
      <Tabs defaultValue="transactions" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="transactions">Transaction History</TabsTrigger>
          <TabsTrigger value="payouts">Payout Requests</TabsTrigger>
        </TabsList>

        <TabsContent value="transactions">
          <Card>
            <CardHeader>
              <CardTitle>Recent Transactions</CardTitle>
            </CardHeader>
            <CardContent>
              {transactionsLoading ? (
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="animate-pulse flex items-center space-x-4">
                      <div className="h-10 w-10 bg-gray-200 rounded-full"></div>
                      <div className="flex-1">
                        <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                      <div className="h-6 bg-gray-200 rounded w-16"></div>
                    </div>
                  ))}
                </div>
              ) : transactions.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-600">No transactions yet</p>
                  <p className="text-sm text-gray-500">Your transaction history will appear here</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {transactions.map((transaction) => (
                    <div key={transaction.id} className="flex items-center space-x-4 p-4 border rounded-lg">
                      <div className="flex-shrink-0">
                        {getTransactionIcon(transaction.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {transaction.description}
                        </p>
                        <p className="text-sm text-gray-500">
                          {format(new Date(transaction.createdAt), "MMM dd, yyyy 'at' h:mm a")}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge variant={transaction.status === "completed" ? "default" : "secondary"}>
                          {transaction.status}
                        </Badge>
                        <span className={`text-sm font-medium ${
                          Number(transaction.amount) >= 0 ? "text-green-600" : "text-red-600"
                        }`}>
                          {Number(transaction.amount) >= 0 ? "+" : ""}${Number(transaction.amount).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payouts">
          <Card>
            <CardHeader>
              <CardTitle>Payout Requests</CardTitle>
            </CardHeader>
            <CardContent>
              {payoutsLoading ? (
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="animate-pulse flex items-center space-x-4">
                      <div className="flex-1">
                        <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                      <div className="h-6 bg-gray-200 rounded w-20"></div>
                      <div className="h-6 bg-gray-200 rounded w-16"></div>
                    </div>
                  ))}
                </div>
              ) : payouts.length === 0 ? (
                <div className="text-center py-8">
                  <CreditCard className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                  <p className="text-gray-600">No payout requests yet</p>
                  <p className="text-sm text-gray-500">Your payout requests will appear here</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {payouts.map((payout) => (
                    <div key={payout.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="text-sm font-medium">${Number(payout.amount).toFixed(2)}</span>
                          <span className="text-xs text-gray-500">via {payout.payoutMethod}</span>
                        </div>
                        <p className="text-sm text-gray-600">
                          Requested {format(new Date(payout.createdAt), "MMM dd, yyyy")}
                          {payout.processedAt && (
                            <span> • Processed {format(new Date(payout.processedAt), "MMM dd, yyyy")}</span>
                          )}
                        </p>
                        {payout.failureReason && (
                          <p className="text-sm text-red-600 mt-1">{payout.failureReason}</p>
                        )}
                      </div>
                      <div className="flex items-center space-x-2">
                        {getPayoutStatusBadge(payout.status)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
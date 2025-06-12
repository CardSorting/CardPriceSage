import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { 
  DollarSign, 
  TrendingUp, 
  Clock, 
  ArrowDown,
  CreditCard,
  Building2,
  Mail,
  Phone,
  MapPin,
  CheckCircle,
  XCircle,
  AlertCircle
} from "lucide-react";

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
  payoutMethod: z.string().min(1, "Please select a payout method"),
  payoutDetails: z.object({
    // Bank Transfer
    accountNumber: z.string().optional(),
    routingNumber: z.string().optional(),
    accountName: z.string().optional(),
    bankName: z.string().optional(),
    // PayPal
    paypalEmail: z.string().email().optional().or(z.literal("")),
    // Check
    mailingAddress: z.string().optional(),
    // Venmo/Zelle
    phoneNumber: z.string().optional(),
    username: z.string().optional(),
  }),
  notes: z.string().optional(),
}).refine((data) => {
  if (data.payoutMethod === "bank_transfer") {
    return data.payoutDetails.accountNumber && data.payoutDetails.routingNumber && data.payoutDetails.accountName;
  }
  if (data.payoutMethod === "paypal") {
    return data.payoutDetails.paypalEmail;
  }
  if (data.payoutMethod === "check") {
    return data.payoutDetails.mailingAddress;
  }
  if (data.payoutMethod === "venmo" || data.payoutMethod === "zelle") {
    return data.payoutDetails.username || data.payoutDetails.phoneNumber;
  }
  return true;
}, {
  message: "Please provide all required information for the selected payout method",
});

type PayoutFormData = z.infer<typeof payoutFormSchema>;

export default function MerchantBalance() {
  const [payoutDialogOpen, setPayoutDialogOpen] = useState(false);
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<PayoutFormData>({
    resolver: zodResolver(payoutFormSchema),
    defaultValues: {
      amount: 0,
      payoutMethod: "",
      payoutDetails: {},
      notes: "",
    },
  });

  const selectedMethod = form.watch("payoutMethod");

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
      const response = await fetch("/api/merchant/payout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: data.amount,
          payoutMethod: data.payoutMethod,
          payoutDetails: data.payoutDetails,
          notes: data.notes
        }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to submit payout request");
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Payout Request Submitted",
        description: "Your payout request has been submitted for manual processing.",
      });
      setPayoutDialogOpen(false);
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/merchant/balance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/merchant/payouts"] });
    },
    onError: (error: any) => {
      toast({
        title: "Payout Failed",
        description: error.message || "Failed to submit payout request",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: PayoutFormData) => {
    payoutMutation.mutate(data);
  };

  if (balanceLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-64"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const getPayoutStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "failed":
        return <XCircle className="h-4 w-4 text-red-500" />;
      case "processing":
        return <Clock className="h-4 w-4 text-blue-500" />;
      default:
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
    }
  };

  const getPayoutStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-green-100 text-green-800";
      case "failed":
        return "bg-red-100 text-red-800";
      case "processing":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-yellow-100 text-yellow-800";
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Balance & Payouts</h1>
          <p className="text-gray-600 mt-2">Manage your earnings and request payouts</p>
        </div>
        <Dialog open={payoutDialogOpen} onOpenChange={setPayoutDialogOpen}>
          <DialogTrigger asChild>
            <Button 
              size="lg"
              disabled={!balanceData || Number(balanceData.balance.availableBalance) < 10}
            >
              <ArrowDown className="h-4 w-4 mr-2" />
              Request Payout
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Request Payout</DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Amount</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            min="10"
                            max={balanceData?.balance.availableBalance || "0"}
                            placeholder="0.00"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value))}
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
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select method" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                            <SelectItem value="paypal">PayPal</SelectItem>
                            <SelectItem value="check">Check (Mail)</SelectItem>
                            <SelectItem value="venmo">Venmo</SelectItem>
                            <SelectItem value="zelle">Zelle</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Bank Transfer Fields */}
                {selectedMethod === "bank_transfer" && (
                  <div className="space-y-4 p-4 border rounded-lg">
                    <h4 className="font-medium flex items-center">
                      <Building2 className="h-4 w-4 mr-2" />
                      Bank Transfer Details
                    </h4>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="payoutDetails.accountName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Account Name</FormLabel>
                            <FormControl>
                              <Input placeholder="John Doe" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="payoutDetails.bankName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Bank Name</FormLabel>
                            <FormControl>
                              <Input placeholder="Chase Bank" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="payoutDetails.accountNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Account Number</FormLabel>
                            <FormControl>
                              <Input placeholder="123456789" {...field} />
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
                              <Input placeholder="021000021" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                )}

                {/* PayPal Fields */}
                {selectedMethod === "paypal" && (
                  <div className="space-y-4 p-4 border rounded-lg">
                    <h4 className="font-medium flex items-center">
                      <Mail className="h-4 w-4 mr-2" />
                      PayPal Details
                    </h4>
                    <FormField
                      control={form.control}
                      name="payoutDetails.paypalEmail"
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
                  </div>
                )}

                {/* Check Fields */}
                {selectedMethod === "check" && (
                  <div className="space-y-4 p-4 border rounded-lg">
                    <h4 className="font-medium flex items-center">
                      <MapPin className="h-4 w-4 mr-2" />
                      Mailing Address
                    </h4>
                    <FormField
                      control={form.control}
                      name="payoutDetails.mailingAddress"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Complete Mailing Address</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="123 Main St&#10;Apt 4B&#10;City, State 12345"
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {/* Venmo/Zelle Fields */}
                {(selectedMethod === "venmo" || selectedMethod === "zelle") && (
                  <div className="space-y-4 p-4 border rounded-lg">
                    <h4 className="font-medium flex items-center">
                      <Phone className="h-4 w-4 mr-2" />
                      {selectedMethod === "venmo" ? "Venmo" : "Zelle"} Details
                    </h4>
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="payoutDetails.username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Username</FormLabel>
                            <FormControl>
                              <Input placeholder="@username" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="payoutDetails.phoneNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone Number</FormLabel>
                            <FormControl>
                              <Input placeholder="(555) 123-4567" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes (Optional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Any additional information..."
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
                    {payoutMutation.isPending ? "Submitting..." : "Submit Request"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Balance Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available Balance</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${balanceData?.balance.availableBalance || "0.00"}
            </div>
            <p className="text-xs text-muted-foreground">
              Ready for payout
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Balance</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${balanceData?.balance.pendingBalance || "0.00"}
            </div>
            <p className="text-xs text-muted-foreground">
              From recent sales
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Earnings</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${balanceData?.balance.totalEarnings || "0.00"}
            </div>
            <p className="text-xs text-muted-foreground">
              Lifetime total
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Payouts</CardTitle>
            <ArrowDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${balanceData?.balance.totalPayouts || "0.00"}
            </div>
            <p className="text-xs text-muted-foreground">
              Total withdrawn
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Payout Requests */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Recent Payout Requests</CardTitle>
        </CardHeader>
        <CardContent>
          {payoutRequests.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              No payout requests yet. Request your first payout above.
            </p>
          ) : (
            <div className="space-y-4">
              {payoutRequests.slice(0, 10).map((payout) => (
                <div key={payout.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-4">
                    {getPayoutStatusIcon(payout.status)}
                    <div>
                      <p className="font-medium">${payout.amount}</p>
                      <p className="text-sm text-muted-foreground">
                        {payout.payoutMethod.replace('_', ' ').toUpperCase()} • {new Date(payout.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <Badge className={getPayoutStatusColor(payout.status)}>
                    {payout.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              No transactions yet.
            </p>
          ) : (
            <div className="space-y-4">
              {transactions.slice(0, 10).map((transaction) => (
                <div key={transaction.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <p className="font-medium">{transaction.description}</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(transaction.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`font-medium ${
                      Number(transaction.amount) >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {Number(transaction.amount) >= 0 ? '+' : ''}${transaction.amount}
                    </p>
                    <Badge variant={transaction.status === 'completed' ? 'default' : 'secondary'}>
                      {transaction.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
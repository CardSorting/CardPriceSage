import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  ShoppingCart, 
  Package, 
  Truck, 
  CheckCircle, 
  Clock, 
  XCircle,
  MapPin,
  CreditCard,
  Calendar,
  Star,
  MessageSquare,
  Eye,
  Search,
  Filter,
  Download,
  RefreshCw,
  ArrowUpDown,
  ArrowLeft,
  MoreHorizontal,
  ExternalLink,
  Copy,
  AlertCircle,
  CheckCircle2,
  User,
  Phone,
  Mail,
  Home,
  TrendingUp,
  DollarSign,
  Package2,
  BarChart3,
  Bell,
  Shield,
  Zap,
  Gift,
  HeartHandshake
} from "lucide-react";

interface Purchase {
  id: number;
  buyerId: string;
  sellerId: string;
  cardId: number;
  purchasePrice: number;
  quantity: number;
  status: string;
  paymentStatus: string;
  transactionId?: string;
  trackingNumber?: string;
  shippingAddress?: {
    name: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  estimatedDelivery?: string;
  deliveredAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  // Extended fields for enhanced UX
  cardName?: string;
  cardImage?: string;
  setName?: string;
  game?: string;
  condition?: string;
  sellerName?: string;
  sellerStore?: string;
  sellerRating?: number;
}

const statusConfig = {
  pending: { 
    label: "Order Placed", 
    color: "bg-amber-50 text-amber-700 border-amber-200", 
    icon: Clock,
    progress: 25,
    description: "Your order has been received and is being processed"
  },
  confirmed: { 
    label: "Confirmed", 
    color: "bg-blue-50 text-blue-700 border-blue-200", 
    icon: CheckCircle,
    progress: 50,
    description: "Order confirmed by seller and preparing for shipment"
  },
  shipped: { 
    label: "In Transit", 
    color: "bg-purple-50 text-purple-700 border-purple-200", 
    icon: Truck,
    progress: 75,
    description: "Your order is on its way to you"
  },
  delivered: { 
    label: "Delivered", 
    color: "bg-emerald-50 text-emerald-700 border-emerald-200", 
    icon: Package,
    progress: 100,
    description: "Order successfully delivered"
  },
  cancelled: { 
    label: "Cancelled", 
    color: "bg-red-50 text-red-700 border-red-200", 
    icon: XCircle,
    progress: 0,
    description: "Order has been cancelled"
  },
  refunded: { 
    label: "Refunded", 
    color: "bg-gray-50 text-gray-700 border-gray-200", 
    icon: XCircle,
    progress: 0,
    description: "Order refunded successfully"
  }
};

const paymentStatusConfig = {
  pending: { label: "Payment Processing", color: "bg-amber-50 text-amber-700 border-amber-200", icon: Clock },
  completed: { label: "Payment Complete", color: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: CheckCircle2 },
  failed: { label: "Payment Failed", color: "bg-red-50 text-red-700 border-red-200", icon: AlertCircle },
  refunded: { label: "Refunded", color: "bg-gray-50 text-gray-700 border-gray-200", icon: CheckCircle2 }
};

const cancelOrderSchema = z.object({
  reason: z.string().min(10, "Please provide a reason (at least 10 characters)")
});

type CancelOrderForm = z.infer<typeof cancelOrderSchema>;

export default function OrdersPage() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Purchase | null>(null);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isOrderDetailOpen, setIsOrderDetailOpen] = useState(false);
  const [sortBy, setSortBy] = useState<string>("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Authentication Required",
        description: "Please log in to view your orders",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  const { data: orders = [], isLoading: ordersLoading, refetch } = useQuery<Purchase[]>({
    queryKey: ["/api/buyer/orders", statusFilter !== "all" ? statusFilter : undefined],
    enabled: isAuthenticated,
    retry: false,
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  const cancelForm = useForm<CancelOrderForm>({
    resolver: zodResolver(cancelOrderSchema),
    defaultValues: {
      reason: ""
    }
  });

  const cancelOrderMutation = useMutation({
    mutationFn: async ({ orderId, reason }: { orderId: number; reason: string }) => {
      const response = await fetch(`/api/orders/${orderId}/cancel`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ reason }),
      });
      if (!response.ok) {
        throw new Error("Failed to cancel order");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/buyer/orders"] });
      setIsCancelDialogOpen(false);
      setSelectedOrder(null);
      cancelForm.reset();
      toast({
        title: "Order Cancelled",
        description: "Your order has been cancelled successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Cancellation Failed",
        description: error.message || "Failed to cancel order",
        variant: "destructive",
      });
    },
  });

  const filteredAndSortedOrders = useMemo(() => {
    let filtered = orders.filter((order: Purchase) => {
      const matchesSearch = searchTerm === "" || 
        order.id.toString().includes(searchTerm) ||
        (order.trackingNumber && order.trackingNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (order.cardName && order.cardName.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesStatus = statusFilter === "all" || order.status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });

    // Sort orders
    switch (sortBy) {
      case "newest":
        filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      case "oldest":
        filtered.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        break;
      case "amount-high":
        filtered.sort((a, b) => b.purchasePrice - a.purchasePrice);
        break;
      case "amount-low":
        filtered.sort((a, b) => a.purchasePrice - b.purchasePrice);
        break;
      case "status":
        filtered.sort((a, b) => a.status.localeCompare(b.status));
        break;
    }

    return filtered;
  }, [orders, searchTerm, statusFilter, sortBy]);

  const getStatusBadge = (status: string) => {
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    const Icon = config.icon;
    return (
      <div className="flex items-center gap-2">
        <Badge className={`${config.color} border flex items-center gap-1.5 px-3 py-1.5 font-medium`}>
          <Icon className="h-3.5 w-3.5" />
          <span>{config.label}</span>
        </Badge>
      </div>
    );
  };

  const getPaymentStatusBadge = (status: string) => {
    const config = paymentStatusConfig[status as keyof typeof paymentStatusConfig] || paymentStatusConfig.pending;
    const Icon = config.icon;
    return (
      <Badge className={`${config.color} border flex items-center gap-1.5 px-3 py-1.5 font-medium`}>
        <Icon className="h-3.5 w-3.5" />
        {config.label}
      </Badge>
    );
  };

  const formatPrice = (price: number) => {
    return `$${(price / 100).toFixed(2)}`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getOrderSummary = () => {
    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o: Purchase) => o.status === 'pending').length;
    const shippedOrders = orders.filter((o: Purchase) => o.status === 'shipped').length;
    const deliveredOrders = orders.filter((o: Purchase) => o.status === 'delivered').length;
    const totalSpent = orders.reduce((sum: number, order: Purchase) => sum + order.purchasePrice, 0);
    const cancelledOrders = orders.filter((o: Purchase) => o.status === 'cancelled').length;

    return { totalOrders, pendingOrders, shippedOrders, deliveredOrders, totalSpent, cancelledOrders };
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "Text copied to clipboard",
    });
  };

  if (!isAuthenticated || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full mx-auto mb-4" />
            <div className="absolute inset-0 w-12 h-12 border-4 border-transparent border-t-blue-300 rounded-full animate-ping mx-auto" />
          </div>
          <p className="text-slate-600 dark:text-slate-400 font-medium">Loading your orders...</p>
        </div>
      </div>
    );
  }

  const summary = getOrderSummary();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Enhanced Header with Gradient */}
        <div className="relative mb-12">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-purple-600/10 rounded-3xl blur-3xl" />
          <div className="relative bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl border border-white/20 dark:border-slate-700/50 rounded-3xl p-8 shadow-2xl">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
                    <Package2 className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h1 className="text-4xl font-bold bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-800 dark:from-white dark:via-blue-200 dark:to-indigo-200 bg-clip-text text-transparent">
                      Order Management
                    </h1>
                    <p className="text-slate-600 dark:text-slate-400 font-medium">
                      Track your purchases with real-time updates
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setLocation("/")}
                  className="bg-white/50 dark:bg-slate-800/50 border-white/20 dark:border-slate-700/50 backdrop-blur-sm"
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Marketplace
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => refetch()}
                  className="bg-white/50 dark:bg-slate-800/50 border-white/20 dark:border-slate-700/50 backdrop-blur-sm"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  className="bg-white/50 dark:bg-slate-800/50 border-white/20 dark:border-slate-700/50 backdrop-blur-sm"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Enhanced Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6 mb-12">
          {[
            { 
              title: "Total Orders", 
              value: summary.totalOrders, 
              icon: ShoppingCart, 
              color: "from-blue-500 to-blue-600",
              bg: "from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20",
              change: "+12%"
            },
            { 
              title: "Processing", 
              value: summary.pendingOrders, 
              icon: Clock, 
              color: "from-amber-500 to-amber-600",
              bg: "from-amber-50 to-amber-100 dark:from-amber-900/20 dark:to-amber-800/20",
              change: "+3"
            },
            { 
              title: "In Transit", 
              value: summary.shippedOrders, 
              icon: Truck, 
              color: "from-purple-500 to-purple-600",
              bg: "from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20",
              change: "+5"
            },
            { 
              title: "Delivered", 
              value: summary.deliveredOrders, 
              icon: Package, 
              color: "from-emerald-500 to-emerald-600",
              bg: "from-emerald-50 to-emerald-100 dark:from-emerald-900/20 dark:to-emerald-800/20",
              change: "+8"
            },
            { 
              title: "Total Spent", 
              value: formatPrice(summary.totalSpent), 
              icon: DollarSign, 
              color: "from-green-500 to-green-600",
              bg: "from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20",
              change: "+$127"
            },
            { 
              title: "Cancelled", 
              value: summary.cancelledOrders, 
              icon: XCircle, 
              color: "from-red-500 to-red-600",
              bg: "from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20",
              change: "-2"
            }
          ].map((stat, index) => (
            <Card key={index} className="relative group overflow-hidden border-0 shadow-lg hover:shadow-xl transition-all duration-500">
              <div className={`absolute inset-0 bg-gradient-to-br ${stat.bg}`} />
              <CardContent className="relative p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className={`w-12 h-12 bg-gradient-to-br ${stat.color} rounded-2xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                    <stat.icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{stat.change}</p>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">{stat.title}</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{stat.value}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Enhanced Filters & Controls */}
        <Card className="mb-8 border-0 shadow-xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row gap-6">
              {/* Search */}
              <div className="flex-1">
                <Label htmlFor="search" className="text-sm font-semibold mb-3 block text-slate-700 dark:text-slate-300">
                  Search Orders
                </Label>
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                  <Input
                    id="search"
                    placeholder="Search by order ID, card name, or tracking number..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-12 h-12 bg-white/50 dark:bg-slate-900/50 border-slate-200/50 dark:border-slate-700/50 backdrop-blur-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>
              
              {/* Status Filter */}
              <div className="lg:w-48">
                <Label htmlFor="status-filter" className="text-sm font-semibold mb-3 block text-slate-700 dark:text-slate-300">
                  Filter by Status
                </Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-12 bg-white/50 dark:bg-slate-900/50 border-slate-200/50 dark:border-slate-700/50 backdrop-blur-sm">
                    <SelectValue placeholder="All Orders" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Orders</SelectItem>
                    <SelectItem value="pending">Processing</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="shipped">In Transit</SelectItem>
                    <SelectItem value="delivered">Delivered</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                    <SelectItem value="refunded">Refunded</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Sort */}
              <div className="lg:w-48">
                <Label htmlFor="sort" className="text-sm font-semibold mb-3 block text-slate-700 dark:text-slate-300">
                  Sort by
                </Label>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="h-12 bg-white/50 dark:bg-slate-900/50 border-slate-200/50 dark:border-slate-700/50 backdrop-blur-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Newest First</SelectItem>
                    <SelectItem value="oldest">Oldest First</SelectItem>
                    <SelectItem value="amount-high">Highest Amount</SelectItem>
                    <SelectItem value="amount-low">Lowest Amount</SelectItem>
                    <SelectItem value="status">Status</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Orders List */}
        {ordersLoading ? (
          <div className="flex justify-center py-20">
            <div className="text-center">
              <div className="relative">
                <div className="animate-spin w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full mx-auto mb-6" />
                <div className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-blue-300 rounded-full animate-ping mx-auto" />
              </div>
              <p className="text-slate-600 dark:text-slate-400 font-medium">Loading your orders...</p>
            </div>
          </div>
        ) : filteredAndSortedOrders.length === 0 ? (
          <Card className="border-0 shadow-xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl">
            <CardContent className="text-center py-20">
              <div className="relative">
                <div className="w-24 h-24 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                  <ShoppingCart className="h-12 w-12 text-slate-400" />
                </div>
                <div className="absolute -top-2 -right-2 w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center shadow-lg">
                  <Search className="h-4 w-4 text-white" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">
                {searchTerm || statusFilter !== "all" ? "No matching orders found" : "No orders yet"}
              </h3>
              <p className="text-slate-500 dark:text-slate-400 mb-6 max-w-md mx-auto">
                {searchTerm || statusFilter !== "all" 
                  ? "Try adjusting your search criteria or filters to find what you're looking for"
                  : "Start shopping to see your orders appear here with real-time tracking"
                }
              </p>
              {!searchTerm && statusFilter === "all" && (
                <Button className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg">
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  Start Shopping
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {filteredAndSortedOrders.map((order: Purchase) => {
              const statusInfo = statusConfig[order.status as keyof typeof statusConfig] || statusConfig.pending;
              return (
                <Card key={order.id} className="group overflow-hidden border-0 shadow-lg hover:shadow-2xl transition-all duration-500 bg-white/80 dark:bg-slate-800/80 backdrop-blur-xl">
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500" />
                  
                  <CardHeader className="bg-gradient-to-r from-slate-50/50 to-blue-50/50 dark:from-slate-800/50 dark:to-slate-700/50 border-b border-slate-200/50 dark:border-slate-700/50">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <CardTitle className="text-xl font-bold">Order #{order.id}</CardTitle>
                          <Badge variant="outline" className="bg-white/50 dark:bg-slate-800/50">
                            {order.cardName || `Card #${order.cardId}`}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            Placed {formatDate(order.createdAt)}
                          </div>
                          {order.trackingNumber && (
                            <div className="flex items-center gap-1">
                              <Truck className="h-4 w-4" />
                              Tracking: {order.trackingNumber}
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-3">
                        {getStatusBadge(order.status)}
                        {getPaymentStatusBadge(order.paymentStatus)}
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="p-6">
                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                      {/* Order Progress */}
                      <div className="lg:col-span-3 space-y-6">
                        {/* Progress Bar */}
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Order Progress</span>
                            <span className="text-sm text-slate-500 dark:text-slate-400">{statusInfo.progress}% Complete</span>
                          </div>
                          <Progress value={statusInfo.progress} className="h-2" />
                          <p className="text-sm text-slate-600 dark:text-slate-400">{statusInfo.description}</p>
                        </div>

                        {/* Order Details Grid */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                          <div className="bg-slate-50/50 dark:bg-slate-700/30 rounded-xl p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <Package className="h-4 w-4 text-slate-500" />
                              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">Quantity</span>
                            </div>
                            <p className="text-lg font-bold text-slate-900 dark:text-white">{order.quantity}</p>
                          </div>
                          
                          <div className="bg-slate-50/50 dark:bg-slate-700/30 rounded-xl p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <DollarSign className="h-4 w-4 text-slate-500" />
                              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">Total</span>
                            </div>
                            <p className="text-lg font-bold text-slate-900 dark:text-white">{formatPrice(order.purchasePrice)}</p>
                          </div>

                          {order.setName && (
                            <div className="bg-slate-50/50 dark:bg-slate-700/30 rounded-xl p-4">
                              <div className="flex items-center gap-2 mb-2">
                                <Gift className="h-4 w-4 text-slate-500" />
                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">Set</span>
                              </div>
                              <p className="text-sm font-medium text-slate-900 dark:text-white">{order.setName}</p>
                            </div>
                          )}

                          {order.condition && (
                            <div className="bg-slate-50/50 dark:bg-slate-700/30 rounded-xl p-4">
                              <div className="flex items-center gap-2 mb-2">
                                <Shield className="h-4 w-4 text-slate-500" />
                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">Condition</span>
                              </div>
                              <p className="text-sm font-medium text-slate-900 dark:text-white">{order.condition}</p>
                            </div>
                          )}
                        </div>

                        {/* Seller Info */}
                        {order.sellerName && (
                          <div className="bg-gradient-to-r from-blue-50/50 to-indigo-50/50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl p-4 border border-blue-200/50 dark:border-blue-700/50">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-10 w-10">
                                <AvatarFallback className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-semibold">
                                  {order.sellerName.charAt(0)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <p className="font-semibold text-slate-900 dark:text-white">{order.sellerName}</p>
                                  {order.sellerRating && (
                                    <div className="flex items-center gap-1">
                                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                                      <span className="text-sm font-medium text-slate-600 dark:text-slate-400">{order.sellerRating}</span>
                                    </div>
                                  )}
                                </div>
                                {order.sellerStore && (
                                  <p className="text-sm text-slate-500 dark:text-slate-400">{order.sellerStore}</p>
                                )}
                              </div>
                              <Button variant="outline" size="sm" className="bg-white/50 dark:bg-slate-800/50">
                                <MessageSquare className="h-4 w-4 mr-2" />
                                Contact
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Actions Column */}
                      <div className="space-y-4">
                        <div className="bg-slate-50/50 dark:bg-slate-700/30 rounded-xl p-4 space-y-3">
                          <h4 className="font-semibold text-slate-900 dark:text-white mb-3">Quick Actions</h4>
                          
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="w-full justify-start bg-white/50 dark:bg-slate-800/50"
                            onClick={() => {
                              setSelectedOrder(order);
                              setIsOrderDetailOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            View Details
                          </Button>
                          
                          {order.trackingNumber && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="w-full justify-start bg-white/50 dark:bg-slate-800/50"
                              onClick={() => copyToClipboard(order.trackingNumber!)}
                            >
                              <Copy className="h-4 w-4 mr-2" />
                              Copy Tracking
                            </Button>
                          )}
                          
                          {order.status === 'delivered' && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="w-full justify-start bg-white/50 dark:bg-slate-800/50"
                            >
                              <Star className="h-4 w-4 mr-2" />
                              Leave Review
                            </Button>
                          )}
                          
                          {(order.status === 'pending' || order.status === 'confirmed') && (
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="w-full justify-start text-red-600 hover:text-red-700 bg-white/50 dark:bg-slate-800/50"
                              onClick={() => {
                                setSelectedOrder(order);
                                setIsCancelDialogOpen(true);
                              }}
                            >
                              <XCircle className="h-4 w-4 mr-2" />
                              Cancel Order
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Enhanced Order Detail Modal */}
        <Dialog open={isOrderDetailOpen} onOpenChange={setIsOrderDetailOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl">Order Details #{selectedOrder?.id}</DialogTitle>
              <DialogDescription>
                Complete information about your order
              </DialogDescription>
            </DialogHeader>
            
            {selectedOrder && (
              <div className="space-y-6 mt-6">
                {/* Order Status Timeline */}
                <div className="bg-gradient-to-r from-slate-50 to-blue-50 dark:from-slate-800 dark:to-slate-700 rounded-xl p-6">
                  <h3 className="font-semibold text-lg mb-4">Order Timeline</h3>
                  <div className="space-y-4">
                    {Object.entries(statusConfig).map(([status, config]) => {
                      const isActive = selectedOrder.status === status;
                      const isPassed = statusConfig[selectedOrder.status as keyof typeof statusConfig]?.progress >= config.progress;
                      
                      return (
                        <div key={status} className={`flex items-center gap-4 ${isActive ? 'scale-105' : ''} transition-transform`}>
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            isPassed ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-400'
                          }`}>
                            <config.icon className="h-5 w-5" />
                          </div>
                          <div className="flex-1">
                            <p className={`font-medium ${isPassed ? 'text-slate-900 dark:text-white' : 'text-slate-500'}`}>
                              {config.label}
                            </p>
                            <p className="text-sm text-slate-500">{config.description}</p>
                          </div>
                          {isActive && (
                            <Badge className="bg-blue-100 text-blue-700">Current</Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Shipping Information */}
                {selectedOrder.shippingAddress && (
                  <div className="bg-slate-50/50 dark:bg-slate-700/30 rounded-xl p-6">
                    <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                      <MapPin className="h-5 w-5" />
                      Shipping Address
                    </h3>
                    <div className="space-y-2 text-sm">
                      <p className="font-medium">{selectedOrder.shippingAddress.name}</p>
                      <p>{selectedOrder.shippingAddress.address1}</p>
                      {selectedOrder.shippingAddress.address2 && <p>{selectedOrder.shippingAddress.address2}</p>}
                      <p>{selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state} {selectedOrder.shippingAddress.zipCode}</p>
                      <p>{selectedOrder.shippingAddress.country}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Enhanced Cancel Order Modal */}
        <Dialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-xl">Cancel Order #{selectedOrder?.id}</DialogTitle>
              <DialogDescription>
                Please tell us why you're cancelling this order. This helps us improve our service.
              </DialogDescription>
            </DialogHeader>
            
            <Form {...cancelForm}>
              <form onSubmit={cancelForm.handleSubmit((data) => {
                if (selectedOrder) {
                  cancelOrderMutation.mutate({ orderId: selectedOrder.id, reason: data.reason });
                }
              })} className="space-y-6">
                <FormField
                  control={cancelForm.control}
                  name="reason"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base font-medium">Cancellation Reason</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Please provide a reason for cancelling this order..."
                          className="min-h-[120px] resize-none"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="flex gap-3 pt-4">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsCancelDialogOpen(false)}
                    className="flex-1"
                  >
                    Keep Order
                  </Button>
                  <Button 
                    type="submit" 
                    variant="destructive"
                    className="flex-1"
                    disabled={cancelOrderMutation.isPending}
                  >
                    {cancelOrderMutation.isPending ? (
                      <>
                        <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2" />
                        Cancelling...
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4 mr-2" />
                        Cancel Order
                      </>
                    )}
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
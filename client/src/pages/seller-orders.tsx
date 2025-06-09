import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { 
  Package, 
  Truck, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Search, 
  Filter,
  Eye,
  Edit,
  Calendar,
  DollarSign,
  User,
  MapPin,
  Phone,
  Mail,
  ExternalLink,
  FileText,
  Printer,
  Download,
  ClipboardList,
  CheckSquare,
  Square,
  MoreHorizontal,
  ArrowUpDown,
  SlidersHorizontal,
  RefreshCw,
  TrendingUp,
  AlertCircle,
  Star,
  Copy,
  Archive,
  Zap,
  Grid3X3,
  List,
  BarChart3,
  Filter as FilterIcon,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";

import type { PurchaseWithCardDetails } from "@/../../shared/schema";

const updateOrderSchema = z.object({
  status: z.string().min(1, "Status is required"),
  trackingNumber: z.string().optional(),
  estimatedDelivery: z.string().optional(),
  notes: z.string().optional()
});

type UpdateOrderForm = z.infer<typeof updateOrderSchema>;

const statusConfig = {
  pending: { label: "Pending", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-300", icon: Clock },
  confirmed: { label: "Confirmed", color: "bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-300", icon: CheckCircle },
  processing: { label: "Processing", color: "bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-300", icon: Package },
  shipped: { label: "Shipped", color: "bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-300", icon: Truck },
  delivered: { label: "Delivered", color: "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300", icon: CheckCircle },
  cancelled: { label: "Cancelled", color: "bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-300", icon: XCircle },
  refunded: { label: "Refunded", color: "bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-300", icon: XCircle }
};

const paymentStatusConfig = {
  pending: { label: "Payment Pending", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-300" },
  completed: { label: "Payment Complete", color: "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300" },
  failed: { label: "Payment Failed", color: "bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-300" },
  refunded: { label: "Refunded", color: "bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-300" }
};

export default function SellerOrdersPage() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Advanced filtering and search state
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [dateRange, setDateRange] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("date-desc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [isCompactView, setIsCompactView] = useState(false);
  
  // Selection and batch operations
  const [selectedOrders, setSelectedOrders] = useState<Set<number>>(new Set());
  const [isSelectMode, setIsSelectMode] = useState(false);
  
  // Dialog states
  const [selectedOrder, setSelectedOrder] = useState<PurchaseWithCardDetails | null>(null);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false);
  const [packingListOrder, setPackingListOrder] = useState<PurchaseWithCardDetails | null>(null);
  const [isPackingListOpen, setIsPackingListOpen] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Set<number>>(new Set());
  
  // Performance optimization
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  const { data: orders = [], isLoading: ordersLoading, error } = useQuery({
    queryKey: ["/api/seller/orders"],
    enabled: isAuthenticated,
    retry: false,
  });

  const updateOrderMutation = useMutation({
    mutationFn: async ({ orderId, data }: { orderId: number; data: UpdateOrderForm }) => {
      const response = await fetch(`/api/orders/${orderId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw new Error("Failed to update order");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/seller/orders"] });
      setIsUpdateDialogOpen(false);
      setSelectedOrder(null);
      toast({
        title: "Success",
        description: "Order updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update order",
        variant: "destructive",
      });
    },
  });

  const form = useForm<UpdateOrderForm>({
    resolver: zodResolver(updateOrderSchema),
    defaultValues: {
      status: "",
      trackingNumber: "",
      estimatedDelivery: "",
      notes: ""
    }
  });

  useEffect(() => {
    if (selectedOrder && isUpdateDialogOpen) {
      form.reset({
        status: selectedOrder.status,
        trackingNumber: selectedOrder.trackingNumber || "",
        estimatedDelivery: selectedOrder.estimatedDelivery ? 
          new Date(selectedOrder.estimatedDelivery).toISOString().split('T')[0] : "",
        notes: selectedOrder.notes || ""
      });
    }
  }, [selectedOrder, isUpdateDialogOpen, form]);

  // Advanced filtering logic with proper data handling
  const filteredOrders = Array.isArray(orders) ? 
    orders.filter((order: PurchaseWithCardDetails) => {
      const matchesSearch = searchTerm === "" || 
        order.id.toString().includes(searchTerm) ||
        (order.trackingNumber && order.trackingNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (order.transactionId && order.transactionId.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (order.cardName && order.cardName.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesStatus = statusFilter === "all" || order.status === statusFilter;
      
      const matchesDateRange = (() => {
        if (dateRange === "all") return true;
        const orderDate = new Date(order.createdAt);
        const now = new Date();
        
        switch (dateRange) {
          case "today":
            return orderDate.toDateString() === now.toDateString();
          case "week":
            const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            return orderDate >= weekAgo;
          case "month":
            const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            return orderDate >= monthAgo;
          case "quarter":
            const quarterAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
            return orderDate >= quarterAgo;
          default:
            return true;
        }
      })();
      
      return matchesSearch && matchesStatus && matchesDateRange;
    }).sort((a: any, b: any) => {
      switch (sortBy) {
        case "date-desc":
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case "date-asc":
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case "amount-desc":
          return b.purchasePrice - a.purchasePrice;
        case "amount-asc":
          return a.purchasePrice - b.purchasePrice;
        case "status":
          return a.status.localeCompare(b.status);
        default:
          return 0;
      }
    }) : [];

  // Analytics and metrics with proper data handling
  const metrics = {
    total: Array.isArray(orders) ? orders.length : 0,
    pending: Array.isArray(orders) ? orders.filter((o: any) => o.status === 'pending').length : 0,
    processing: Array.isArray(orders) ? orders.filter((o: any) => o.status === 'processing').length : 0,
    shipped: Array.isArray(orders) ? orders.filter((o: any) => o.status === 'shipped').length : 0,
    delivered: Array.isArray(orders) ? orders.filter((o: any) => o.status === 'delivered').length : 0,
    totalRevenue: Array.isArray(orders) ? orders.reduce((sum: number, order: any) => sum + (order.purchasePrice || 0), 0) : 0,
    averageOrderValue: Array.isArray(orders) && orders.length > 0 
      ? orders.reduce((sum: number, order: any) => sum + (order.purchasePrice || 0), 0) / orders.length 
      : 0
  };

  // Batch operations
  const handleSelectAll = () => {
    if (selectedOrders.size === filteredOrders.length) {
      setSelectedOrders(new Set());
    } else {
      setSelectedOrders(new Set(filteredOrders.map(order => order.id)));
    }
  };

  const handleSelectOrder = (orderId: number) => {
    const newSelected = new Set(selectedOrders);
    if (newSelected.has(orderId)) {
      newSelected.delete(orderId);
    } else {
      newSelected.add(orderId);
    }
    setSelectedOrders(newSelected);
  };

  const handleBatchStatusUpdate = async (status: string) => {
    if (selectedOrders.size === 0) return;
    
    try {
      await Promise.all(
        Array.from(selectedOrders).map(orderId =>
          fetch(`/api/orders/${orderId}/status`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ status })
          })
        )
      );
      
      queryClient.invalidateQueries({ queryKey: ["/api/seller/orders"] });
      setSelectedOrders(new Set());
      setIsSelectMode(false);
      
      toast({
        title: "Success",
        description: `Updated ${selectedOrders.size} orders to ${status}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update orders",
        variant: "destructive",
      });
    }
  };

  const refreshData = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ["/api/seller/orders"] });
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const onSubmit = (data: UpdateOrderForm) => {
    if (!selectedOrder) return;
    updateOrderMutation.mutate({ orderId: selectedOrder.id, data });
  };

  const handlePackingListToggle = (orderId: number) => {
    if (checkedItems.has(orderId)) {
      const newCheckedItems = new Set(checkedItems);
      newCheckedItems.delete(orderId);
      setCheckedItems(newCheckedItems);
    } else {
      setCheckedItems(new Set([...checkedItems, orderId]));
    }
  };

  const generatePackingSlip = (order: PurchaseWithCardDetails) => {
    if (!order.shippingAddress) return;
    
    const printWindow = window.open('', '_blank');
    const address = typeof order.shippingAddress === 'string' 
      ? order.shippingAddress.split('\n')
      : [
          (order.shippingAddress as any).name,
          (order.shippingAddress as any).address1,
          (order.shippingAddress as any).address2,
          `${(order.shippingAddress as any).city}, ${(order.shippingAddress as any).state} ${(order.shippingAddress as any).zipCode}`,
          (order.shippingAddress as any).country
        ].filter(Boolean);

    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Packing Slip - Order #${order.id}</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; }
              .header { text-align: center; margin-bottom: 30px; }
              .section { margin-bottom: 20px; }
              .label { font-weight: bold; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>PlayMoreTCG Packing Slip</h1>
              <h2>Order #${order.id}</h2>
            </div>
            <div class="section">
              <div class="label">Ship To:</div>
              ${address.map(line => `<div>${line}</div>`).join('')}
            </div>
            <div class="section">
              <div class="label">Item:</div>
              <div>${order.cardName} (${order.game})</div>
              <div>Set: ${order.setName || 'Unknown'}</div>
              <div>Condition: ${order.condition || 'Unknown'}</div>
              <div>Price: $${(order.purchasePrice / 100).toFixed(2)}</div>
            </div>
            <div class="section">
              <div class="label">Order Date:</div>
              <div>${new Date(order.createdAt).toLocaleDateString()}</div>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  if (isLoading || ordersLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600">Loading orders...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <p className="text-red-600">Failed to load orders</p>
          <Button onClick={refreshData} variant="outline">
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-purple-600/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-tr from-emerald-400/20 to-blue-600/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
      </div>

      {/* Mobile-First Glassmorphism Header */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-white/20 dark:border-slate-700/50 sticky top-0 z-50 shadow-lg shadow-black/5">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-18 lg:h-20">
            <div className="flex items-center space-x-2 sm:space-x-4 lg:space-x-6 min-w-0 flex-1">
              {/* Navigation Breadcrumb */}
              <div className="flex items-center space-x-1 sm:space-x-2 text-sm text-slate-600 dark:text-slate-400">
                <Link 
                  href="/seller/dashboard" 
                  className="flex items-center space-x-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                >
                  <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4 rotate-180" />
                  <span className="hidden sm:inline">Seller Dashboard</span>
                  <span className="sm:hidden">Back</span>
                </Link>
                <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4 text-slate-400" />
                <span className="text-slate-900 dark:text-white font-medium">Orders</span>
              </div>
              
              <div className="flex items-center space-x-2 sm:space-x-3 group min-w-0">
                <div className="relative flex-shrink-0">
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg blur opacity-75 group-hover:opacity-100 transition-opacity"></div>
                  <div className="relative bg-gradient-to-r from-blue-600 to-purple-600 p-1.5 sm:p-2 rounded-lg">
                    <Package className="h-5 w-5 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-white" />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-lg sm:text-xl lg:text-3xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent truncate">
                    Order Management
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium truncate">
                    {filteredOrders.length} orders • ${(metrics.totalRevenue / 100).toLocaleString()} revenue
                  </p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-1 sm:space-x-2 lg:space-x-3">
              {/* Mobile-Optimized Quick Actions */}
              <div className="hidden md:flex items-center space-x-1 lg:space-x-2 bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm rounded-full p-1 lg:p-2 border border-white/20 dark:border-slate-700/50">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={refreshData}
                  disabled={isRefreshing}
                  className="rounded-full hover:bg-white/80 dark:hover:bg-slate-700/80 transition-all duration-200 h-8 w-8 lg:h-9 lg:w-9"
                >
                  <RefreshCw className={`h-3 w-3 lg:h-4 lg:w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                </Button>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setViewMode(viewMode === "list" ? "grid" : "list")}
                  className="rounded-full hover:bg-white/80 dark:hover:bg-slate-700/80 transition-all duration-200 h-8 w-8 lg:h-9 lg:w-9"
                >
                  {viewMode === "list" ? <Grid3X3 className="h-3 w-3 lg:h-4 lg:w-4" /> : <List className="h-3 w-3 lg:h-4 lg:w-4" />}
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsCompactView(!isCompactView)}
                  className="rounded-full hover:bg-white/80 dark:hover:bg-slate-700/80 transition-all duration-200 h-8 w-8 lg:h-9 lg:w-9 hidden lg:flex"
                >
                  {isCompactView ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
                </Button>
              </div>

              <Button
                variant={isSelectMode ? "default" : "outline"}
                size="sm"
                onClick={() => setIsSelectMode(!isSelectMode)}
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white border-none shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 text-xs sm:text-sm px-2 sm:px-3 lg:px-4"
              >
                <CheckSquare className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">{isSelectMode ? 'Exit Select' : 'Bulk Actions'}</span>
                <span className="sm:hidden">{isSelectMode ? 'Exit' : 'Select'}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Advanced Analytics Dashboard with Mobile-First Design */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6 mb-6 sm:mb-8 lg:mb-10">
          {/* Total Orders Card with Mobile-Optimized Layout */}
          <Card className="group relative overflow-hidden bg-white/70 dark:bg-slate-800/70 backdrop-blur-xl border-0 shadow-xl shadow-blue-500/10 hover:shadow-blue-500/20 transition-all duration-500 hover:scale-105">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-purple-600/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <CardContent className="p-3 sm:p-4 lg:p-6 relative z-10">
              <div className="flex items-center justify-between">
                <div className="space-y-1 sm:space-y-2">
                  <div className="flex items-center space-x-1 sm:space-x-2">
                    <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-blue-500 rounded-full animate-pulse"></div>
                    <p className="text-xs sm:text-sm font-semibold text-blue-700 dark:text-blue-300 uppercase tracking-wider">Orders</p>
                  </div>
                  <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {metrics.total.toLocaleString()}
                  </p>
                  <div className="flex items-center text-xs text-slate-600 dark:text-slate-400">
                    <TrendingUp className="h-2.5 w-2.5 sm:h-3 sm:w-3 mr-1 text-green-500" />
                    <span className="truncate">{metrics.total > 0 ? 'Active' : 'Ready'}</span>
                  </div>
                </div>
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full blur-xl opacity-30 group-hover:opacity-50 transition-opacity"></div>
                  <div className="relative bg-gradient-to-r from-blue-500 to-purple-600 p-2 sm:p-3 lg:p-4 rounded-xl sm:rounded-2xl">
                    <BarChart3 className="h-4 w-4 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-white" />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pending Orders with Mobile-Optimized Urgency Indicator */}
          <Card className="group relative overflow-hidden bg-white/70 dark:bg-slate-800/70 backdrop-blur-xl border-0 shadow-xl shadow-amber-500/10 hover:shadow-amber-500/20 transition-all duration-500 hover:scale-105">
            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 to-orange-600/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <CardContent className="p-3 sm:p-4 lg:p-6 relative z-10">
              <div className="flex items-center justify-between">
                <div className="space-y-1 sm:space-y-2">
                  <div className="flex items-center space-x-1 sm:space-x-2">
                    <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-amber-500 rounded-full animate-bounce"></div>
                    <p className="text-xs sm:text-sm font-semibold text-amber-700 dark:text-amber-300 uppercase tracking-wider">Pending</p>
                  </div>
                  <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {metrics.pending.toLocaleString()}
                  </p>
                  <div className="flex items-center text-xs text-slate-600 dark:text-slate-400">
                    <AlertCircle className="h-2.5 w-2.5 sm:h-3 sm:w-3 mr-1 text-amber-500" />
                    <span className="truncate">{metrics.pending > 0 ? 'Action needed' : 'All current'}</span>
                  </div>
                </div>
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-r from-amber-500 to-orange-600 rounded-full blur-xl opacity-30 group-hover:opacity-50 transition-opacity"></div>
                  <div className="relative bg-gradient-to-r from-amber-500 to-orange-600 p-2 sm:p-3 lg:p-4 rounded-xl sm:rounded-2xl">
                    <Clock className="h-4 w-4 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-white animate-pulse" />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Delivered Orders with Mobile-Optimized Success Animation */}
          <Card className="group relative overflow-hidden bg-white/70 dark:bg-slate-800/70 backdrop-blur-xl border-0 shadow-xl shadow-emerald-500/10 hover:shadow-emerald-500/20 transition-all duration-500 hover:scale-105">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-green-600/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <CardContent className="p-3 sm:p-4 lg:p-6 relative z-10">
              <div className="flex items-center justify-between">
                <div className="space-y-1 sm:space-y-2">
                  <div className="flex items-center space-x-1 sm:space-x-2">
                    <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-emerald-500 rounded-full"></div>
                    <p className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">Delivered</p>
                  </div>
                  <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {metrics.delivered.toLocaleString()}
                  </p>
                  <div className="flex items-center text-xs text-slate-600 dark:text-slate-400">
                    <CheckCircle className="h-2.5 w-2.5 sm:h-3 sm:w-3 mr-1 text-emerald-500" />
                    <span className="truncate">{metrics.total > 0 ? `${((metrics.delivered / metrics.total) * 100).toFixed(0)}% done` : 'Perfect rate'}</span>
                  </div>
                </div>
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 to-green-600 rounded-full blur-xl opacity-30 group-hover:opacity-50 transition-opacity"></div>
                  <div className="relative bg-gradient-to-r from-emerald-500 to-green-600 p-2 sm:p-3 lg:p-4 rounded-xl sm:rounded-2xl">
                    <CheckCircle className="h-4 w-4 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-white" />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Revenue with Mobile-Optimized Counter */}
          <Card className="group relative overflow-hidden bg-white/70 dark:bg-slate-800/70 backdrop-blur-xl border-0 shadow-xl shadow-violet-500/10 hover:shadow-violet-500/20 transition-all duration-500 hover:scale-105">
            <div className="absolute inset-0 bg-gradient-to-br from-violet-500/10 to-purple-600/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            <CardContent className="p-3 sm:p-4 lg:p-6 relative z-10">
              <div className="flex items-center justify-between">
                <div className="space-y-1 sm:space-y-2">
                  <div className="flex items-center space-x-1 sm:space-x-2">
                    <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-violet-500 rounded-full animate-pulse"></div>
                    <p className="text-xs sm:text-sm font-semibold text-violet-700 dark:text-violet-300 uppercase tracking-wider">Revenue</p>
                  </div>
                  <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                    ${(metrics.totalRevenue / 100).toLocaleString()}
                  </p>
                  <div className="flex items-center text-xs text-slate-600 dark:text-slate-400">
                    <DollarSign className="h-2.5 w-2.5 sm:h-3 sm:w-3 mr-1 text-violet-500" />
                    <span className="truncate">Avg: ${(metrics.averageOrderValue / 100).toFixed(0)}</span>
                  </div>
                </div>
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-r from-violet-500 to-purple-600 rounded-full blur-xl opacity-30 group-hover:opacity-50 transition-opacity"></div>
                  <div className="relative bg-gradient-to-r from-violet-500 to-purple-600 p-2 sm:p-3 lg:p-4 rounded-xl sm:rounded-2xl">
                    <TrendingUp className="h-4 w-4 sm:h-6 sm:w-6 lg:h-8 lg:w-8 text-white" />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Mobile-Responsive Filtering Command Center */}
        <Card className="mb-6 sm:mb-8 lg:mb-10 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl border-0 shadow-2xl shadow-black/5">
          <CardContent className="p-4 sm:p-6 lg:p-8">
            {/* Smart Search with AI-powered suggestions */}
            <div className="mb-6">
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl blur opacity-20 group-hover:opacity-30 transition-opacity"></div>
                <div className="relative bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl border border-white/20 dark:border-slate-700/50">
                  <div className="flex items-center px-6 py-4">
                    <Search className="h-5 w-5 text-slate-400 mr-4" />
                    <Input
                      placeholder="Search orders, tracking numbers, customer names, cards..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="border-0 bg-transparent text-lg placeholder:text-slate-400 focus:ring-0 shadow-none"
                    />
                    {searchTerm && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSearchTerm("")}
                        className="ml-2 rounded-full"
                      >
                        <XCircle className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Advanced Filter Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                  <FilterIcon className="h-4 w-4 mr-2" />
                  Status Filter
                </label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border-white/20 dark:border-slate-700/50 hover:bg-white/90 dark:hover:bg-slate-800/90 transition-all">
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-xl border-white/20 dark:border-slate-700/50">
                    <SelectItem value="all">🔘 All Status</SelectItem>
                    <SelectItem value="pending">⏳ Pending</SelectItem>
                    <SelectItem value="confirmed">✅ Confirmed</SelectItem>
                    <SelectItem value="processing">📦 Processing</SelectItem>
                    <SelectItem value="shipped">🚚 Shipped</SelectItem>
                    <SelectItem value="delivered">🎉 Delivered</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                  <CalendarIcon className="h-4 w-4 mr-2" />
                  Time Period
                </label>
                <Select value={dateRange} onValueChange={setDateRange}>
                  <SelectTrigger className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border-white/20 dark:border-slate-700/50 hover:bg-white/90 dark:hover:bg-slate-800/90 transition-all">
                    <SelectValue placeholder="Date Range" />
                  </SelectTrigger>
                  <SelectContent className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-xl border-white/20 dark:border-slate-700/50">
                    <SelectItem value="all">📅 All Time</SelectItem>
                    <SelectItem value="today">🌅 Today</SelectItem>
                    <SelectItem value="week">📊 This Week</SelectItem>
                    <SelectItem value="month">📈 This Month</SelectItem>
                    <SelectItem value="quarter">📉 This Quarter</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                  <ArrowUpDown className="h-4 w-4 mr-2" />
                  Sort Orders
                </label>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border-white/20 dark:border-slate-700/50 hover:bg-white/90 dark:hover:bg-slate-800/90 transition-all">
                    <SelectValue placeholder="Sort By" />
                  </SelectTrigger>
                  <SelectContent className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-xl border-white/20 dark:border-slate-700/50">
                    <SelectItem value="date-desc">⬇️ Newest First</SelectItem>
                    <SelectItem value="date-asc">⬆️ Oldest First</SelectItem>
                    <SelectItem value="amount-desc">💰 Highest Value</SelectItem>
                    <SelectItem value="amount-asc">💸 Lowest Value</SelectItem>
                    <SelectItem value="status">🔤 By Status</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                  <Eye className="h-4 w-4 mr-2" />
                  View Mode
                </label>
                <div className="flex bg-white/60 dark:bg-slate-800/60 rounded-lg p-1 backdrop-blur-sm border border-white/20 dark:border-slate-700/50">
                  <Button
                    variant={viewMode === "list" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setViewMode("list")}
                    className="flex-1 rounded-md transition-all"
                  >
                    <List className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewMode === "grid" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setViewMode("grid")}
                    className="flex-1 rounded-md transition-all"
                  >
                    <Grid3X3 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                  <SlidersHorizontal className="h-4 w-4 mr-2" />
                  Density
                </label>
                <Button
                  variant="outline"
                  onClick={() => setIsCompactView(!isCompactView)}
                  className="w-full bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border-white/20 dark:border-slate-700/50 hover:bg-white/90 dark:hover:bg-slate-800/90 transition-all"
                >
                  {isCompactView ? <Minimize2 className="h-4 w-4 mr-2" /> : <Maximize2 className="h-4 w-4 mr-2" />}
                  {isCompactView ? "Compact" : "Comfortable"}
                </Button>
              </div>
            </div>

            {/* Smart Batch Operations Command Bar */}
            {isSelectMode && (
              <div className="bg-gradient-to-r from-blue-500/10 to-purple-600/10 dark:from-blue-500/20 dark:to-purple-600/20 rounded-2xl p-6 border border-blue-200/50 dark:border-blue-700/50">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-3">
                      <Checkbox
                        checked={selectedOrders.size === filteredOrders.length && filteredOrders.length > 0}
                        onCheckedChange={handleSelectAll}
                        className="scale-110"
                      />
                      <div>
                        <span className="text-lg font-semibold text-slate-900 dark:text-white">
                          {selectedOrders.size} selected
                        </span>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          out of {filteredOrders.length} orders
                        </p>
                      </div>
                    </div>
                    
                    {selectedOrders.size > 0 && (
                      <div className="h-8 w-px bg-slate-300 dark:bg-slate-600"></div>
                    )}
                  </div>
                  
                  {selectedOrders.size > 0 && (
                    <div className="flex items-center space-x-3">
                      <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-xl p-2 border border-white/20 dark:border-slate-700/50">
                        <div className="flex items-center space-x-2">
                          <Button
                            size="sm"
                            onClick={() => handleBatchStatusUpdate('processing')}
                            className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white border-none shadow-lg hover:shadow-xl transition-all duration-200"
                          >
                            <Package className="h-4 w-4 mr-2" />
                            Process ({selectedOrders.size})
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleBatchStatusUpdate('shipped')}
                            className="bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white border-none shadow-lg hover:shadow-xl transition-all duration-200"
                          >
                            <Truck className="h-4 w-4 mr-2" />
                            Ship ({selectedOrders.size})
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleBatchStatusUpdate('delivered')}
                            className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white border-none shadow-lg hover:shadow-xl transition-all duration-200"
                          >
                            <CheckCircle className="h-4 w-4 mr-2" />
                            Deliver ({selectedOrders.size})
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {selectedOrders.size > 0 && (
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>💡 Tip: Use bulk actions to save time on multiple orders</span>
                    <span>Total value: ${Array.from(selectedOrders).reduce((sum, id) => {
                      const order = filteredOrders.find((o: any) => o.id === id);
                      return sum + (order?.purchasePrice || 0);
                    }, 0) / 100}</span>
                  </div>
                )}
              </div>
            )}

            {/* Quick Filter Pills */}
            <div className="flex flex-wrap gap-2 mt-6">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Quick filters:</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStatusFilter('pending')}
                className="rounded-full bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/20 dark:hover:bg-amber-900/30 border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-300"
              >
                ⏳ Needs Action ({metrics.pending})
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDateRange('today')}
                className="rounded-full bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:hover:bg-blue-900/30 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300"
              >
                🌅 Today's Orders
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSortBy('amount-desc')}
                className="rounded-full bg-green-50 hover:bg-green-100 dark:bg-green-900/20 dark:hover:bg-green-900/30 border-green-200 dark:border-green-700 text-green-700 dark:text-green-300"
              >
                💰 High Value First
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Enhanced Orders Display with Advanced Micro-interactions */}
        {filteredOrders.length === 0 ? (
          <Card className="text-center py-16 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl border-0 shadow-2xl">
            <CardContent>
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-slate-400 to-slate-600 rounded-full blur-2xl opacity-10"></div>
                <Package className="relative h-16 w-16 text-slate-400 mx-auto mb-6" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">
                {searchTerm ? "No matching orders" : "No orders yet"}
              </h3>
              <p className="text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                {searchTerm 
                  ? "Try adjusting your search terms or filters to find what you're looking for" 
                  : "When customers purchase your cards, their orders will appear here for easy management"
                }
              </p>
              {searchTerm && (
                <Button 
                  variant="outline" 
                  onClick={() => setSearchTerm("")}
                  className="mt-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm"
                >
                  Clear Search
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className={viewMode === "grid" 
            ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6" 
            : "space-y-6"
          }>
            {filteredOrders.map((order: PurchaseWithCardDetails, index: number) => (
              <Card 
                key={order.id} 
                className={`group relative overflow-hidden bg-white/70 dark:bg-slate-800/70 backdrop-blur-xl border-0 shadow-xl hover:shadow-2xl transition-all duration-500 hover:scale-[1.02] ${
                  isCompactView ? 'p-3' : 'p-6'
                } ${selectedOrders.has(order.id) ? 'ring-2 ring-blue-500 shadow-blue-500/25' : ''}`}
                style={{ 
                  animationDelay: `${index * 50}ms`,
                  animation: 'fadeInUp 0.6s ease-out forwards'
                }}
              >
                {/* Status Indicator Glow */}
                <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${
                  order.status === 'pending' ? 'from-amber-400 to-yellow-500' :
                  order.status === 'processing' ? 'from-blue-400 to-purple-500' :
                  order.status === 'shipped' ? 'from-orange-400 to-red-500' :
                  order.status === 'delivered' ? 'from-green-400 to-emerald-500' :
                  'from-gray-400 to-slate-500'
                }`}></div>

                {/* Hover Glow Effect */}
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-purple-600/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

                <CardContent className={`relative z-10 ${isCompactView ? 'p-4' : 'p-6'}`}>
                  {/* Header Section with Smart Status */}
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex items-center space-x-4">
                      {isSelectMode && (
                        <Checkbox
                          checked={selectedOrders.has(order.id)}
                          onCheckedChange={() => handleSelectOrder(order.id)}
                          className="scale-110 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                        />
                      )}
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                            Order #{order.id}
                          </h3>
                          <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                          {new Date(order.createdAt).toLocaleDateString('en-US', {
                            weekday: 'short',
                            month: 'short', 
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-3">
                      {/* Enhanced Status Badge with Icon */}
                      <div className="relative">
                        <Badge className={`${statusConfig[order.status as keyof typeof statusConfig]?.color || "bg-gray-100 text-gray-800"} px-3 py-1 text-xs font-semibold uppercase tracking-wider flex items-center space-x-1 shadow-lg`}>
                          {(() => {
                            const StatusIcon = statusConfig[order.status as keyof typeof statusConfig]?.icon || Clock;
                            return <StatusIcon className="h-3 w-3" />;
                          })()}
                          <span>{statusConfig[order.status as keyof typeof statusConfig]?.label || order.status}</span>
                        </Badge>
                        
                        {/* Urgency Indicator */}
                        {order.status === 'pending' && (
                          <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-bounce"></div>
                        )}
                      </div>
                      
                      {/* Smart Actions Menu */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            className="opacity-60 group-hover:opacity-100 transition-opacity h-8 w-8 rounded-full hover:bg-white/80 dark:hover:bg-slate-700/80"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent 
                          align="end" 
                          className="bg-white/95 dark:bg-slate-800/95 backdrop-blur-xl border-white/20 dark:border-slate-700/50 shadow-xl"
                        >
                          <DropdownMenuLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                            Quick Actions
                          </DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          
                          {/* Smart Status Transitions */}
                          {order.status === 'pending' && (
                            <DropdownMenuItem 
                              onClick={() => updateOrderMutation.mutate({ 
                                orderId: order.id, 
                                data: { status: 'processing' }
                              })}
                              className="text-blue-600 dark:text-blue-400"
                            >
                              <Package className="h-4 w-4 mr-2" />
                              Start Processing
                            </DropdownMenuItem>
                          )}
                          
                          {order.status === 'processing' && (
                            <DropdownMenuItem 
                              onClick={() => {
                                setSelectedOrder(order);
                                setIsUpdateDialogOpen(true);
                              }}
                              className="text-orange-600 dark:text-orange-400"
                            >
                              <Truck className="h-4 w-4 mr-2" />
                              Mark as Shipped
                            </DropdownMenuItem>
                          )}

                          <DropdownMenuItem onClick={() => {
                            setSelectedOrder(order);
                            setIsUpdateDialogOpen(true);
                          }}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit Details
                          </DropdownMenuItem>
                          
                          <DropdownMenuItem onClick={() => {
                            setPackingListOrder(order);
                            setIsPackingListOpen(true);
                          }}>
                            <ClipboardList className="h-4 w-4 mr-2" />
                            Packing List
                          </DropdownMenuItem>
                          
                          <DropdownMenuItem onClick={() => generatePackingSlip(order)}>
                            <Printer className="h-4 w-4 mr-2" />
                            Print Shipping Label
                          </DropdownMenuItem>
                          
                          {order.shippingAddress && (
                            <DropdownMenuItem onClick={() => {
                              const address = typeof order.shippingAddress === 'string' 
                                ? order.shippingAddress 
                                : `${(order.shippingAddress as any).name}\n${(order.shippingAddress as any).address1}\n${(order.shippingAddress as any).city}, ${(order.shippingAddress as any).state} ${(order.shippingAddress as any).zipCode}`;
                              navigator.clipboard.writeText(address);
                              toast({ 
                                title: "Address copied to clipboard",
                                description: "Ready to paste into shipping labels"
                              });
                            }}>
                              <Copy className="h-4 w-4 mr-2" />
                              Copy Address
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Enhanced Product Information Card */}
                  <div className="bg-gradient-to-r from-slate-50/50 to-blue-50/50 dark:from-slate-800/50 dark:to-slate-700/50 rounded-xl p-4 mb-6 border border-slate-200/50 dark:border-slate-700/50">
                    <div className="flex items-center space-x-4">
                      <div className="relative">
                        <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 rounded-xl flex items-center justify-center shadow-lg">
                          {order.cardImage ? (
                            <img 
                              src={order.cardImage} 
                              alt={order.cardName || 'Card'} 
                              className="w-full h-full object-cover rounded-xl"
                            />
                          ) : (
                            <div className="text-2xl">🎴</div>
                          )}
                        </div>
                        <div className="absolute -top-1 -right-1 w-4 h-4 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                          <Star className="h-2 w-2 text-white" />
                        </div>
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <h4 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                          {order.cardName}
                        </h4>
                        <div className="flex items-center space-x-2 mt-1">
                          <Badge variant="outline" className="text-xs bg-white/80 dark:bg-slate-800/80">
                            {order.game}
                          </Badge>
                          <Badge variant="outline" className="text-xs bg-white/80 dark:bg-slate-800/80">
                            {order.setName}
                          </Badge>
                          <Badge variant="outline" className="text-xs bg-white/80 dark:bg-slate-800/80">
                            {order.condition}
                          </Badge>
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <div className="text-2xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                          ${(order.purchasePrice / 100).toFixed(2)}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Sale Price</p>
                      </div>
                    </div>
                  </div>

                  {/* Intelligent Shipping Workflow Progress */}
                  <div className="space-y-4 mb-6">
                    <div className="flex items-center justify-between">
                      <h5 className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                        <Truck className="h-4 w-4 mr-2" />
                        Fulfillment Progress
                      </h5>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {order.status === 'pending' ? '0%' : 
                         order.status === 'processing' ? '33%' :
                         order.status === 'shipped' ? '66%' :
                         order.status === 'delivered' ? '100%' : '0%'} Complete
                      </span>
                    </div>

                    {/* Progress Timeline */}
                    <div className="relative">
                      <div className="flex items-center justify-between">
                        {/* Pending */}
                        <div className="flex flex-col items-center space-y-2">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                            order.status === 'pending' 
                              ? 'bg-gradient-to-r from-amber-400 to-yellow-500 shadow-lg shadow-amber-500/30 animate-pulse' 
                              : order.status !== 'pending' 
                                ? 'bg-gradient-to-r from-green-400 to-emerald-500 shadow-lg shadow-green-500/30'
                                : 'bg-slate-200 dark:bg-slate-700'
                          }`}>
                            {order.status !== 'pending' ? (
                              <CheckCircle className="h-5 w-5 text-white" />
                            ) : (
                              <Clock className="h-5 w-5 text-white" />
                            )}
                          </div>
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Received</span>
                        </div>

                        {/* Processing */}
                        <div className="flex flex-col items-center space-y-2">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                            order.status === 'processing' 
                              ? 'bg-gradient-to-r from-blue-400 to-purple-500 shadow-lg shadow-blue-500/30 animate-pulse' 
                              : ['shipped', 'delivered'].includes(order.status)
                                ? 'bg-gradient-to-r from-green-400 to-emerald-500 shadow-lg shadow-green-500/30'
                                : 'bg-slate-200 dark:bg-slate-700'
                          }`}>
                            {['shipped', 'delivered'].includes(order.status) ? (
                              <CheckCircle className="h-5 w-5 text-white" />
                            ) : order.status === 'processing' ? (
                              <Package className="h-5 w-5 text-white" />
                            ) : (
                              <Package className="h-5 w-5 text-slate-400" />
                            )}
                          </div>
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Processing</span>
                        </div>

                        {/* Shipped */}
                        <div className="flex flex-col items-center space-y-2">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                            order.status === 'shipped' 
                              ? 'bg-gradient-to-r from-orange-400 to-red-500 shadow-lg shadow-orange-500/30 animate-pulse' 
                              : order.status === 'delivered'
                                ? 'bg-gradient-to-r from-green-400 to-emerald-500 shadow-lg shadow-green-500/30'
                                : 'bg-slate-200 dark:bg-slate-700'
                          }`}>
                            {order.status === 'delivered' ? (
                              <CheckCircle className="h-5 w-5 text-white" />
                            ) : order.status === 'shipped' ? (
                              <Truck className="h-5 w-5 text-white" />
                            ) : (
                              <Truck className="h-5 w-5 text-slate-400" />
                            )}
                          </div>
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Shipped</span>
                        </div>

                        {/* Delivered */}
                        <div className="flex flex-col items-center space-y-2">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                            order.status === 'delivered' 
                              ? 'bg-gradient-to-r from-green-400 to-emerald-500 shadow-lg shadow-green-500/30' 
                              : 'bg-slate-200 dark:bg-slate-700'
                          }`}>
                            <CheckCircle className={`h-5 w-5 ${order.status === 'delivered' ? 'text-white' : 'text-slate-400'}`} />
                          </div>
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Delivered</span>
                        </div>
                      </div>

                      {/* Progress Line */}
                      <div className="absolute top-5 left-5 right-5 h-0.5 bg-slate-200 dark:bg-slate-700 -z-10">
                        <div 
                          className="h-full bg-gradient-to-r from-blue-500 to-green-500 transition-all duration-1000"
                          style={{
                            width: order.status === 'pending' ? '0%' : 
                                   order.status === 'processing' ? '33%' :
                                   order.status === 'shipped' ? '66%' :
                                   order.status === 'delivered' ? '100%' : '0%'
                          }}
                        ></div>
                      </div>
                    </div>
                  </div>

                  {/* Enhanced Information Grid */}
                  <div className="grid grid-cols-1 gap-4 mb-6">
                    {order.trackingNumber && (
                      <div className="bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm rounded-lg p-3 border border-white/20 dark:border-slate-700/50">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-gradient-to-r from-orange-400 to-red-500 rounded-lg flex items-center justify-center">
                            <Truck className="h-4 w-4 text-white" />
                          </div>
                          <div className="flex-1">
                            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Tracking Number</p>
                            <p className="font-mono text-sm font-medium text-slate-900 dark:text-white">{order.trackingNumber}</p>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              navigator.clipboard.writeText(order.trackingNumber || '');
                              toast({ title: "Tracking number copied" });
                            }}
                            className="opacity-60 hover:opacity-100"
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}

                    {order.shippingAddress && (
                      <div className="bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm rounded-lg p-3 border border-white/20 dark:border-slate-700/50">
                        <div className="flex items-start space-x-3">
                          <div className="w-8 h-8 bg-gradient-to-r from-blue-400 to-purple-500 rounded-lg flex items-center justify-center">
                            <MapPin className="h-4 w-4 text-white" />
                          </div>
                          <div className="flex-1">
                            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">Shipping Address</p>
                            <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                              {typeof order.shippingAddress === 'string' ? (
                                <div className="whitespace-pre-line">{order.shippingAddress}</div>
                              ) : (
                                <div>
                                  <div className="font-medium">{(order.shippingAddress as any).name}</div>
                                  <div>{(order.shippingAddress as any).address1}</div>
                                  {(order.shippingAddress as any).address2 && <div>{(order.shippingAddress as any).address2}</div>}
                                  <div>{(order.shippingAddress as any).city}, {(order.shippingAddress as any).state} {(order.shippingAddress as any).zipCode}</div>
                                  {(order.shippingAddress as any).country && <div>{(order.shippingAddress as any).country}</div>}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {order.estimatedDelivery && (
                      <div className="bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm rounded-lg p-3 border border-white/20 dark:border-slate-700/50">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-gradient-to-r from-green-400 to-emerald-500 rounded-lg flex items-center justify-center">
                            <Calendar className="h-4 w-4 text-white" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Estimated Delivery</p>
                            <p className="text-sm font-medium text-slate-900 dark:text-white">
                              {new Date(order.estimatedDelivery).toLocaleDateString('en-US', {
                                weekday: 'long',
                                month: 'long',
                                day: 'numeric'
                              })}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Smart Footer with Payment Status and Quick Actions */}
                  <div className="bg-gradient-to-r from-slate-50/80 to-blue-50/80 dark:from-slate-800/80 dark:to-slate-700/80 rounded-lg p-4 border border-slate-200/50 dark:border-slate-700/50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className={`w-3 h-3 rounded-full ${
                          order.paymentStatus === 'completed' ? 'bg-green-500 animate-pulse' :
                          order.paymentStatus === 'pending' ? 'bg-yellow-500 animate-pulse' :
                          'bg-red-500'
                        }`}></div>
                        <div>
                          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Payment Status</p>
                          <p className="text-sm font-medium text-slate-900 dark:text-white">
                            {paymentStatusConfig[order.paymentStatus as keyof typeof paymentStatusConfig]?.label || 'Unknown'}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        {/* Smart Next Action Button */}
                        {order.status === 'pending' && (
                          <Button
                            size="sm"
                            onClick={() => updateOrderMutation.mutate({ 
                              orderId: order.id, 
                              data: { status: 'processing' }
                            })}
                            className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white border-none shadow-lg hover:shadow-xl transition-all duration-200"
                          >
                            <Package className="h-4 w-4 mr-2" />
                            Start Processing
                          </Button>
                        )}
                        
                        {order.status === 'processing' && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setSelectedOrder(order);
                              setIsUpdateDialogOpen(true);
                            }}
                            className="bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white border-none shadow-lg hover:shadow-xl transition-all duration-200"
                          >
                            <Truck className="h-4 w-4 mr-2" />
                            Ship Now
                          </Button>
                        )}

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedOrder(order);
                            setIsUpdateDialogOpen(true);
                          }}
                          className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm hover:bg-white dark:hover:bg-slate-700 transition-all"
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Update Order Dialog */}
      <Dialog open={isUpdateDialogOpen} onOpenChange={setIsUpdateDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Order #{selectedOrder?.id}</DialogTitle>
            <DialogDescription>
              Update the status and tracking information for this order.
            </DialogDescription>
          </DialogHeader>
          
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="confirmed">Confirmed</SelectItem>
                        <SelectItem value="processing">Processing</SelectItem>
                        <SelectItem value="shipped">Shipped</SelectItem>
                        <SelectItem value="delivered">Delivered</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="trackingNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tracking Number</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter tracking number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="estimatedDelivery"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Estimated Delivery</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Add notes about this order" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="flex justify-end space-x-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsUpdateDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={updateOrderMutation.isPending}>
                  {updateOrderMutation.isPending ? "Updating..." : "Update Order"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Packing List Dialog */}
      <Dialog open={isPackingListOpen} onOpenChange={setIsPackingListOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Packing List - Order #{packingListOrder?.id}</DialogTitle>
            <DialogDescription>
              Check items as you pack them for shipment.
            </DialogDescription>
          </DialogHeader>
          
          {packingListOrder && (
            <div className="space-y-6">
              <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-4">
                <h4 className="font-medium mb-2">Shipping Address</h4>
                <div className="text-sm text-slate-600 dark:text-slate-400">
                  {typeof packingListOrder.shippingAddress === 'string' ? (
                    <div className="whitespace-pre-line">{packingListOrder.shippingAddress}</div>
                  ) : packingListOrder.shippingAddress ? (
                    <div>
                      <div>{(packingListOrder.shippingAddress as any).name}</div>
                      <div>{(packingListOrder.shippingAddress as any).address1}</div>
                      {(packingListOrder.shippingAddress as any).address2 && (
                        <div>{(packingListOrder.shippingAddress as any).address2}</div>
                      )}
                      <div>
                        {(packingListOrder.shippingAddress as any).city}, {(packingListOrder.shippingAddress as any).state} {(packingListOrder.shippingAddress as any).zipCode}
                      </div>
                      <div>{(packingListOrder.shippingAddress as any).country}</div>
                    </div>
                  ) : (
                    <div>No shipping address available</div>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium">Items to Pack</h4>
                <div className="space-y-2">
                  <div className="flex items-center space-x-3 p-3 bg-white dark:bg-slate-700 rounded-lg border">
                    <Checkbox
                      checked={checkedItems.has(packingListOrder.id)}
                      onCheckedChange={() => handlePackingListToggle(packingListOrder.id)}
                    />
                    <div className="flex-1">
                      <h5 className="font-medium">{packingListOrder.cardName}</h5>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {packingListOrder.setName} • {packingListOrder.game} • {packingListOrder.condition}
                      </p>
                      <p className="text-sm font-medium">${(packingListOrder.purchasePrice / 100).toFixed(2)}</p>
                    </div>
                    {checkedItems.has(packingListOrder.id) && (
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="text-sm text-slate-600 dark:text-slate-400">
                  Progress: {checkedItems.size} / 1 items packed
                </div>
                <Progress value={checkedItems.has(packingListOrder.id) ? 100 : 0} className="w-32" />
              </div>

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => generatePackingSlip(packingListOrder)}>
                  <Printer className="h-4 w-4 mr-2" />
                  Print Slip
                </Button>
                <Button onClick={() => setIsPackingListOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
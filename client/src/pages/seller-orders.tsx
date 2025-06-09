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

  // Advanced filtering logic with date ranges and sorting
  const filteredOrders = orders.filter((order: PurchaseWithCardDetails) => {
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
  }).sort((a, b) => {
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
  });

  // Analytics and metrics
  const metrics = {
    total: orders.length,
    pending: orders.filter((o: any) => o.status === 'pending').length,
    processing: orders.filter((o: any) => o.status === 'processing').length,
    shipped: orders.filter((o: any) => o.status === 'shipped').length,
    delivered: orders.filter((o: any) => o.status === 'delivered').length,
    totalRevenue: orders.reduce((sum: number, order: any) => sum + order.purchasePrice, 0),
    averageOrderValue: orders.length > 0 ? orders.reduce((sum: number, order: any) => sum + order.purchasePrice, 0) / orders.length : 0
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800">
      {/* Modern Header with Analytics Dashboard */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Package className="h-8 w-8 text-blue-600" />
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Order Management</h1>
                  <p className="text-sm text-slate-600 dark:text-slate-400">Manage your sales and shipments</p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                size="sm"
                onClick={refreshData}
                disabled={isRefreshing}
                className="hidden sm:flex"
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              
              <Button
                variant={isSelectMode ? "default" : "outline"}
                size="sm"
                onClick={() => setIsSelectMode(!isSelectMode)}
                className="hidden sm:flex"
              >
                <CheckSquare className="h-4 w-4 mr-2" />
                {isSelectMode ? 'Exit Select' : 'Select Mode'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Analytics Dashboard */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 border-blue-200 dark:border-blue-700">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-700 dark:text-blue-300">Total Orders</p>
                  <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{metrics.total}</p>
                </div>
                <BarChart3 className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-900/20 dark:to-yellow-800/20 border-yellow-200 dark:border-yellow-700">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-yellow-700 dark:text-yellow-300">Pending</p>
                  <p className="text-2xl font-bold text-yellow-900 dark:text-yellow-100">{metrics.pending}</p>
                </div>
                <Clock className="h-8 w-8 text-yellow-600" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 border-green-200 dark:border-green-700">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-700 dark:text-green-300">Delivered</p>
                  <p className="text-2xl font-bold text-green-900 dark:text-green-100">{metrics.delivered}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20 border-purple-200 dark:border-purple-700">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-purple-700 dark:text-purple-300">Revenue</p>
                  <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">
                    ${(metrics.totalRevenue / 100).toFixed(2)}
                  </p>
                </div>
                <TrendingUp className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Advanced Filtering Controls */}
        <Card className="mb-8 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm border-slate-200 dark:border-slate-700">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
                  <Input
                    placeholder="Search orders, tracking numbers, cards..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              
              <div className="flex flex-wrap gap-3">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="All Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="processing">Processing</SelectItem>
                    <SelectItem value="shipped">Shipped</SelectItem>
                    <SelectItem value="delivered">Delivered</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={dateRange} onValueChange={setDateRange}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Date Range" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Time</SelectItem>
                    <SelectItem value="today">Today</SelectItem>
                    <SelectItem value="week">This Week</SelectItem>
                    <SelectItem value="month">This Month</SelectItem>
                    <SelectItem value="quarter">This Quarter</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Sort By" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="date-desc">Newest First</SelectItem>
                    <SelectItem value="date-asc">Oldest First</SelectItem>
                    <SelectItem value="amount-desc">Highest Amount</SelectItem>
                    <SelectItem value="amount-asc">Lowest Amount</SelectItem>
                    <SelectItem value="status">Status</SelectItem>
                  </SelectContent>
                </Select>

                <div className="flex items-center space-x-2">
                  <Button
                    variant={viewMode === "list" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setViewMode("list")}
                  >
                    <List className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewMode === "grid" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setViewMode("grid")}
                  >
                    <Grid3X3 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Batch Operations Bar */}
            {isSelectMode && (
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <Checkbox
                      checked={selectedOrders.size === filteredOrders.length && filteredOrders.length > 0}
                      onCheckedChange={handleSelectAll}
                    />
                    <span className="text-sm text-slate-600 dark:text-slate-400">
                      {selectedOrders.size} of {filteredOrders.length} selected
                    </span>
                  </div>
                  
                  {selectedOrders.size > 0 && (
                    <div className="flex items-center space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleBatchStatusUpdate('processing')}
                      >
                        Mark Processing
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleBatchStatusUpdate('shipped')}
                      >
                        Mark Shipped
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleBatchStatusUpdate('delivered')}
                      >
                        Mark Delivered
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Orders List/Grid */}
        {filteredOrders.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Package className="h-12 w-12 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">No orders found</h3>
              <p className="text-slate-600 dark:text-slate-400">
                {searchTerm ? "Try adjusting your search terms" : "You haven't received any orders yet"}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className={viewMode === "grid" ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" : "space-y-4"}>
            {filteredOrders.map((order: PurchaseWithCardDetails) => (
              <Card key={order.id} className="group hover:shadow-lg transition-all duration-200 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      {isSelectMode && (
                        <Checkbox
                          checked={selectedOrders.has(order.id)}
                          onCheckedChange={() => handleSelectOrder(order.id)}
                        />
                      )}
                      <div>
                        <h3 className="font-semibold text-slate-900 dark:text-white">
                          Order #{order.id}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          {new Date(order.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <Badge className={statusConfig[order.status as keyof typeof statusConfig]?.color || "bg-gray-100 text-gray-800"}>
                        {statusConfig[order.status as keyof typeof statusConfig]?.label || order.status}
                      </Badge>
                      
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => {
                            setSelectedOrder(order);
                            setIsUpdateDialogOpen(true);
                          }}>
                            <Edit className="h-4 w-4 mr-2" />
                            Update Status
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
                            Print Slip
                          </DropdownMenuItem>
                          {order.shippingAddress && (
                            <DropdownMenuItem onClick={() => {
                              const address = typeof order.shippingAddress === 'string' 
                                ? order.shippingAddress 
                                : `${(order.shippingAddress as any).name}\n${(order.shippingAddress as any).address1}\n${(order.shippingAddress as any).city}, ${(order.shippingAddress as any).state} ${(order.shippingAddress as any).zipCode}`;
                              navigator.clipboard.writeText(address);
                              toast({ title: "Address copied to clipboard" });
                            }}>
                              <Copy className="h-4 w-4 mr-2" />
                              Copy Address
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center space-x-2">
                      <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center">
                        <Package className="h-6 w-6 text-slate-600 dark:text-slate-400" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium text-slate-900 dark:text-white">{order.cardName}</h4>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          {order.setName} • {order.game} • {order.condition}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          ${(order.purchasePrice / 100).toFixed(2)}
                        </p>
                      </div>
                    </div>

                    {order.trackingNumber && (
                      <div className="flex items-center space-x-2 text-sm">
                        <Truck className="h-4 w-4 text-slate-400" />
                        <span className="text-slate-600 dark:text-slate-400">Tracking:</span>
                        <span className="font-mono text-slate-900 dark:text-white">{order.trackingNumber}</span>
                      </div>
                    )}

                    {order.shippingAddress && (
                      <div className="flex items-start space-x-2 text-sm">
                        <MapPin className="h-4 w-4 text-slate-400 mt-0.5" />
                        <div className="text-slate-600 dark:text-slate-400">
                          {typeof order.shippingAddress === 'string' ? (
                            <div>{order.shippingAddress}</div>
                          ) : (
                            <div>
                              <div>{(order.shippingAddress as any).name}</div>
                              <div>{(order.shippingAddress as any).address1}</div>
                              {(order.shippingAddress as any).address2 && <div>{(order.shippingAddress as any).address2}</div>}
                              <div>{(order.shippingAddress as any).city}, {(order.shippingAddress as any).state} {(order.shippingAddress as any).zipCode}</div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {order.estimatedDelivery && (
                      <div className="flex items-center space-x-2 text-sm">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        <span className="text-slate-600 dark:text-slate-400">
                          Est. Delivery: {new Date(order.estimatedDelivery).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-2 h-2 rounded-full bg-green-500"></div>
                        <span className="text-sm text-slate-600 dark:text-slate-400">
                          Payment: {paymentStatusConfig[order.paymentStatus as keyof typeof paymentStatusConfig]?.label || 'Unknown'}
                        </span>
                      </div>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedOrder(order);
                          setIsUpdateDialogOpen(true);
                        }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        Update
                      </Button>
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
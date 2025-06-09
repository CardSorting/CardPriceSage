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
  Square
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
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
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<PurchaseWithCardDetails | null>(null);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false);
  const [packingListOrder, setPackingListOrder] = useState<PurchaseWithCardDetails | null>(null);
  const [isPackingListOpen, setIsPackingListOpen] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Set<number>>(new Set());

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

  const { data: orders = [], isLoading: ordersLoading } = useQuery<PurchaseWithCardDetails[]>({
    queryKey: ["/api/seller/orders", statusFilter !== "all" ? statusFilter : undefined],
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

  const filteredOrders = orders.filter((order: PurchaseWithCardDetails) => {
    const matchesSearch = searchTerm === "" || 
      order.id.toString().includes(searchTerm) ||
      (order.trackingNumber && order.trackingNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (order.transactionId && order.transactionId.toLowerCase().includes(searchTerm.toLowerCase()));
    
    return matchesSearch;
  });

  const getOrderSummary = () => {
    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) => o.status === 'pending').length;
    const processingOrders = orders.filter((o) => ['confirmed', 'processing'].includes(o.status)).length;
    const shippedOrders = orders.filter((o) => o.status === 'shipped').length;
    const completedOrders = orders.filter((o) => o.status === 'delivered').length;
    const totalRevenue = orders
      .filter((o) => ['delivered', 'shipped'].includes(o.status))
      .reduce((sum: number, order) => sum + order.purchasePrice, 0);

    return { totalOrders, pendingOrders, processingOrders, shippedOrders, completedOrders, totalRevenue };
  };

  const getStatusBadge = (status: string) => {
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    const Icon = config.icon;
    return (
      <Badge className={`${config.color} flex items-center space-x-1`}>
        <Icon className="h-3 w-3" />
        <span>{config.label}</span>
      </Badge>
    );
  };

  const getPaymentStatusBadge = (status: string) => {
    const config = paymentStatusConfig[status as keyof typeof paymentStatusConfig] || paymentStatusConfig.pending;
    return (
      <Badge className={config.color}>
        {config.label}
      </Badge>
    );
  };

  const formatPrice = (price: number) => {
    return `$${(price / 100).toFixed(2)}`;
  };

  const formatDate = (dateString: string | Date) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleUpdateOrder = (data: UpdateOrderForm) => {
    if (!selectedOrder) return;
    updateOrderMutation.mutate({ orderId: selectedOrder.id, data });
  };

  const handleOrderAction = (order: PurchaseWithCardDetails, action: string) => {
    setSelectedOrder(order);
    if (action === 'update') {
      setIsUpdateDialogOpen(true);
    }
  };

  const openPackingList = (order: PurchaseWithCardDetails) => {
    setPackingListOrder(order);
    setIsPackingListOpen(true);
    setCheckedItems(new Set());
  };

  const toggleItemCheck = (itemId: number) => {
    const newChecked = new Set(checkedItems);
    if (newChecked.has(itemId)) {
      newChecked.delete(itemId);
    } else {
      newChecked.add(itemId);
    }
    setCheckedItems(newChecked);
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
              body { font-family: Arial, sans-serif; padding: 20px; max-width: 800px; margin: 0 auto; }
              .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 20px; margin-bottom: 30px; }
              .order-info { display: flex; justify-content: space-between; margin-bottom: 30px; }
              .shipping-address { margin-bottom: 30px; }
              .items-table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
              .items-table th, .items-table td { border: 1px solid #ddd; padding: 12px; text-align: left; }
              .items-table th { background-color: #f5f5f5; font-weight: bold; }
              .total-row { font-weight: bold; background-color: #f9f9f9; }
              .notes { margin-top: 20px; padding: 15px; background-color: #f9f9f9; border-radius: 5px; }
              .signature { margin-top: 40px; border-top: 1px solid #000; padding-top: 20px; }
              @media print {
                .no-print { display: none; }
              }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>PACKING SLIP</h1>
              <p>Trading Card Marketplace</p>
            </div>
            
            <div class="order-info">
              <div>
                <h3>Order Information</h3>
                <p><strong>Order #:</strong> ${order.id}</p>
                <p><strong>Date:</strong> ${new Date(order.createdAt).toLocaleDateString()}</p>
                <p><strong>Payment Status:</strong> ${order.paymentStatus}</p>
                <p><strong>Order Status:</strong> ${order.status}</p>
              </div>
              <div>
                <h3>Tracking Information</h3>
                <p><strong>Tracking #:</strong> ${order.trackingNumber || 'Not assigned'}</p>
                <p><strong>Shipping Method:</strong> Standard</p>
                <p><strong>Est. Delivery:</strong> ${order.estimatedDelivery || 'TBD'}</p>
              </div>
            </div>

            <div class="shipping-address">
              <h3>Ship To:</h3>
              <div style="font-size: 16px; line-height: 1.6;">
                ${address.map((line: string) => `<div>${line}</div>`).join('')}
              </div>
            </div>

            <table class="items-table">
              <thead>
                <tr>
                  <th style="width: 50%;">Item Description</th>
                  <th style="width: 15%;">Condition</th>
                  <th style="width: 10%;">Qty</th>
                  <th style="width: 15%;">Unit Price</th>
                  <th style="width: 15%;">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>${order.cardName}</strong><br>
                    <small>${order.setName} - ${order.game}</small>
                  </td>
                  <td>${order.condition}</td>
                  <td>1</td>
                  <td>$${order.purchasePrice.toFixed(2)}</td>
                  <td>$${order.purchasePrice.toFixed(2)}</td>
                </tr>
                <tr class="total-row">
                  <td colspan="4"><strong>Total Amount</strong></td>
                  <td><strong>$${order.purchasePrice.toFixed(2)}</strong></td>
                </tr>
              </tbody>
            </table>

            ${order.notes ? `
              <div class="notes">
                <h4>Order Notes:</h4>
                <p>${order.notes}</p>
              </div>
            ` : ''}

            <div class="signature">
              <p><strong>Packed by:</strong> _____________________ <strong>Date:</strong> _____________________</p>
              <p><small>Please verify all items before shipping. Contact customer service if any issues arise.</small></p>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    }
  };

  if (!isAuthenticated || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  const summary = getOrderSummary();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                Order Management
              </h1>
              <p className="text-gray-600 dark:text-gray-300">
                Manage your sales and track order fulfillment
              </p>
            </div>
            <Link href="/manage">
              <Button variant="outline">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Package className="h-8 w-8 text-blue-600" />
                <div className="ml-3">
                  <p className="text-2xl font-bold">{summary.totalOrders}</p>
                  <p className="text-sm text-gray-500">Total Orders</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Clock className="h-8 w-8 text-yellow-600" />
                <div className="ml-3">
                  <p className="text-2xl font-bold">{summary.pendingOrders}</p>
                  <p className="text-sm text-gray-500">Pending</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Package className="h-8 w-8 text-purple-600" />
                <div className="ml-3">
                  <p className="text-2xl font-bold">{summary.processingOrders}</p>
                  <p className="text-sm text-gray-500">Processing</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Truck className="h-8 w-8 text-orange-600" />
                <div className="ml-3">
                  <p className="text-2xl font-bold">{summary.shippedOrders}</p>
                  <p className="text-sm text-gray-500">Shipped</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <CheckCircle className="h-8 w-8 text-green-600" />
                <div className="ml-3">
                  <p className="text-2xl font-bold">{summary.completedOrders}</p>
                  <p className="text-sm text-gray-500">Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <DollarSign className="h-8 w-8 text-green-600" />
                <div className="ml-3">
                  <p className="text-2xl font-bold">{formatPrice(summary.totalRevenue)}</p>
                  <p className="text-sm text-gray-500">Revenue</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Search by order ID, tracking number..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <div className="sm:w-48">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <Filter className="h-4 w-4 mr-2" />
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Orders</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="processing">Processing</SelectItem>
                    <SelectItem value="shipped">Shipped</SelectItem>
                    <SelectItem value="delivered">Delivered</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Orders List */}
        {ordersLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                {searchTerm || statusFilter !== "all" ? "No matching orders" : "No orders yet"}
              </h3>
              <p className="text-gray-500 dark:text-gray-400">
                {searchTerm || statusFilter !== "all" 
                  ? "Try adjusting your search or filter criteria"
                  : "Orders from buyers will appear here"
                }
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {filteredOrders.map((order: PurchaseWithCardDetails) => (
              <Card key={order.id} className="overflow-hidden">
                <CardHeader className="bg-gray-50 dark:bg-gray-800/50 border-b">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                      <CardTitle className="text-lg">Order #{order.id}</CardTitle>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        Placed on {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {getStatusBadge(order.status)}
                      {getPaymentStatusBadge(order.paymentStatus)}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Order Details */}
                    <div className="lg:col-span-2">
                      <div className="space-y-4">
                        <div>
                          <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Order Details</h4>
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="text-gray-500 dark:text-gray-400">Card ID:</span>
                              <span className="ml-2 font-medium">#{order.cardId}</span>
                            </div>
                            <div>
                              <span className="text-gray-500 dark:text-gray-400">Quantity:</span>
                              <span className="ml-2 font-medium">{order.quantity}</span>
                            </div>
                            <div>
                              <span className="text-gray-500 dark:text-gray-400">Total Price:</span>
                              <span className="ml-2 font-medium">{formatPrice(order.purchasePrice)}</span>
                            </div>
                            {order.transactionId && (
                              <div>
                                <span className="text-gray-500 dark:text-gray-400">Transaction ID:</span>
                                <span className="ml-2 font-medium text-xs">{order.transactionId}</span>
                              </div>
                            )}
                            {order.trackingNumber && (
                              <div>
                                <span className="text-gray-500 dark:text-gray-400">Tracking:</span>
                                <span className="ml-2 font-medium">{order.trackingNumber}</span>
                              </div>
                            )}
                            {order.estimatedDelivery && (
                              <div>
                                <span className="text-gray-500 dark:text-gray-400">Est. Delivery:</span>
                                <span className="ml-2 font-medium">{formatDate(order.estimatedDelivery.toString())}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {order.shippingAddress && (
                          <div>
                            <h4 className="font-semibold text-gray-900 dark:text-white mb-2 flex items-center">
                              <MapPin className="h-4 w-4 mr-2" />
                              Shipping Address
                            </h4>
                            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
                              {typeof order.shippingAddress === 'string' ? (
                                <div className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line">
                                  {order.shippingAddress}
                                </div>
                              ) : (
                                <div className="text-sm space-y-1">
                                  <p className="font-medium text-gray-900 dark:text-white">{order.shippingAddress.name}</p>
                                  <p className="text-gray-700 dark:text-gray-300">{order.shippingAddress.address1}</p>
                                  {order.shippingAddress.address2 && (
                                    <p className="text-gray-700 dark:text-gray-300">{order.shippingAddress.address2}</p>
                                  )}
                                  <p className="text-gray-700 dark:text-gray-300">
                                    {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.zipCode}
                                  </p>
                                  <p className="text-gray-700 dark:text-gray-300">{order.shippingAddress.country}</p>
                                </div>
                              )}
                              <div className="mt-3 pt-3 border-t border-blue-200 dark:border-blue-700">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center text-xs text-blue-700 dark:text-blue-300">
                                    <Package className="h-3 w-3 mr-1" />
                                    Ship to this address for Order #{order.id}
                                  </div>
                                  <div className="flex gap-2">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        if (!order.shippingAddress) return;
                                        const address = typeof order.shippingAddress === 'string' 
                                          ? order.shippingAddress
                                          : `${order.shippingAddress.name}\n${order.shippingAddress.address1}\n${order.shippingAddress.address2 ? order.shippingAddress.address2 + '\n' : ''}${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.zipCode}\n${order.shippingAddress.country}`;
                                        navigator.clipboard.writeText(address);
                                        toast({
                                          title: "Address Copied",
                                          description: "Shipping address copied to clipboard",
                                        });
                                      }}
                                      className="text-xs h-7"
                                    >
                                      Copy Address
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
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
                                                <title>Shipping Label - Order #${order.id}</title>
                                                <style>
                                                  body { font-family: Arial, sans-serif; padding: 20px; }
                                                  .shipping-label { border: 2px solid #000; padding: 20px; margin: 20px 0; }
                                                  .order-info { font-size: 14px; margin-bottom: 15px; }
                                                  .address { font-size: 16px; line-height: 1.5; }
                                                  .barcode { margin-top: 20px; font-family: monospace; font-size: 12px; }
                                                </style>
                                              </head>
                                              <body>
                                                <div class="shipping-label">
                                                  <div class="order-info">
                                                    <strong>Order #${order.id}</strong> | 
                                                    ${new Date(order.createdAt).toLocaleDateString()}
                                                  </div>
                                                  <div class="address">
                                                    ${address.map((line: string) => `<div>${line}</div>`).join('')}
                                                  </div>
                                                  <div class="barcode">
                                                    Order ID: ${order.id} | Tracking: ${order.trackingNumber || 'TBD'}
                                                  </div>
                                                </div>
                                              </body>
                                            </html>
                                          `);
                                          printWindow.document.close();
                                          printWindow.focus();
                                          printWindow.print();
                                        }
                                      }}
                                      className="text-xs h-7"
                                    >
                                      Print Label
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {order.notes && (
                          <div>
                            <h4 className="font-semibold text-gray-900 dark:text-white mb-2">Notes</h4>
                            <div className="text-sm text-gray-600 dark:text-gray-300">
                              {order.notes}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="space-y-3">
                      <h4 className="font-semibold text-gray-900 dark:text-white">Actions</h4>
                      
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full justify-start"
                        onClick={() => handleOrderAction(order, 'update')}
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        Update Order
                      </Button>
                      
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full justify-start"
                        onClick={() => openPackingList(order)}
                      >
                        <ClipboardList className="h-4 w-4 mr-2" />
                        Packing List
                      </Button>
                      
                      <Button variant="outline" size="sm" className="w-full justify-start">
                        <Eye className="h-4 w-4 mr-2" />
                        View Details
                      </Button>
                      
                      <Button variant="outline" size="sm" className="w-full justify-start">
                        <User className="h-4 w-4 mr-2" />
                        Contact Buyer
                      </Button>

                      {order.trackingNumber && (
                        <Button variant="outline" size="sm" className="w-full justify-start">
                          <ExternalLink className="h-4 w-4 mr-2" />
                          Track Package
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Update Order Dialog */}
        <Dialog open={isUpdateDialogOpen} onOpenChange={setIsUpdateDialogOpen}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Update Order #{selectedOrder?.id}</DialogTitle>
              <DialogDescription>
                Update the order status and shipping information
              </DialogDescription>
            </DialogHeader>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleUpdateOrder)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Order Status</FormLabel>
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
                      <FormLabel>Tracking Number (Optional)</FormLabel>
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
                      <FormLabel>Estimated Delivery (Optional)</FormLabel>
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
                      <FormLabel>Notes (Optional)</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Add any notes about this order..."
                          {...field}
                        />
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
                  <Button 
                    type="submit" 
                    disabled={updateOrderMutation.isPending}
                  >
                    {updateOrderMutation.isPending ? "Updating..." : "Update Order"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Packing List Dialog */}
        <Dialog open={isPackingListOpen} onOpenChange={setIsPackingListOpen}>
          <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                Packing List - Order #{packingListOrder?.id}
              </DialogTitle>
              <DialogDescription>
                Review and check off items as you pack them. Generate shipping labels when ready.
              </DialogDescription>
            </DialogHeader>

            {packingListOrder && (
              <div className="space-y-6">
                {/* Order Summary */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Order Information</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium text-gray-600">Order ID:</span>
                        <p className="font-mono">#{packingListOrder.id}</p>
                      </div>
                      <div>
                        <span className="font-medium text-gray-600">Date:</span>
                        <p>{formatDate(packingListOrder.createdAt)}</p>
                      </div>
                      <div>
                        <span className="font-medium text-gray-600">Status:</span>
                        <div className="mt-1">{getStatusBadge(packingListOrder.status)}</div>
                      </div>
                      <div>
                        <span className="font-medium text-gray-600">Payment:</span>
                        <div className="mt-1">{getPaymentStatusBadge(packingListOrder.paymentStatus)}</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Shipping Address */}
                {packingListOrder.shippingAddress && (
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <MapPin className="h-4 w-4" />
                        Shipping Address
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
                        {typeof packingListOrder.shippingAddress === 'string' ? (
                          <div className="whitespace-pre-line text-sm">
                            {packingListOrder.shippingAddress}
                          </div>
                        ) : (
                          <div className="text-sm space-y-1">
                            <div className="font-medium">{packingListOrder.shippingAddress.name}</div>
                            <div>{packingListOrder.shippingAddress.address1}</div>
                            {packingListOrder.shippingAddress.address2 && (
                              <div>{packingListOrder.shippingAddress.address2}</div>
                            )}
                            <div>
                              {packingListOrder.shippingAddress.city}, {packingListOrder.shippingAddress.state} {packingListOrder.shippingAddress.zipCode}
                            </div>
                            <div>{packingListOrder.shippingAddress.country}</div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Items to Pack */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      Items to Pack
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-4 border rounded-lg bg-white dark:bg-gray-800">
                        <div className="flex items-center gap-4">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleItemCheck(packingListOrder.cardId)}
                            className="p-1"
                          >
                            {checkedItems.has(packingListOrder.cardId) ? (
                              <CheckSquare className="h-5 w-5 text-green-600" />
                            ) : (
                              <Square className="h-5 w-5 text-gray-400" />
                            )}
                          </Button>
                          
                          <div className="flex-1">
                            <div className="font-medium text-lg">
                              {packingListOrder.cardName || 'Trading Card'}
                            </div>
                            <div className="text-sm text-gray-600 dark:text-gray-400">
                              {packingListOrder.setName && (
                                <span>{packingListOrder.setName} • </span>
                              )}
                              {packingListOrder.game && (
                                <span>{packingListOrder.game} • </span>
                              )}
                              <span className="capitalize">{packingListOrder.condition}</span>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              Quantity: {packingListOrder.quantity}
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="font-bold text-lg">
                              ${packingListOrder.purchasePrice.toFixed(2)}
                            </div>
                            <div className="text-xs text-gray-500">
                              Unit Price
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Packing Notes */}
                      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                        <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2">Packing Instructions</h4>
                        <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-1">
                          <li>• Ensure card is in protective sleeve or toploader</li>
                          <li>• Use appropriate packaging for card condition</li>
                          <li>• Include tracking number with shipment</li>
                          <li>• Take photos of packaged item if high value</li>
                        </ul>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Actions */}
                <div className="flex flex-wrap gap-3 pt-4 border-t">
                  <Button
                    onClick={() => generatePackingSlip(packingListOrder)}
                    className="flex items-center gap-2"
                  >
                    <Printer className="h-4 w-4" />
                    Print Packing Slip
                  </Button>
                  
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (!packingListOrder.shippingAddress) return;
                      const address = typeof packingListOrder.shippingAddress === 'string' 
                        ? packingListOrder.shippingAddress
                        : `${packingListOrder.shippingAddress.name}\n${packingListOrder.shippingAddress.address1}\n${packingListOrder.shippingAddress.address2 ? packingListOrder.shippingAddress.address2 + '\n' : ''}${packingListOrder.shippingAddress.city}, ${packingListOrder.shippingAddress.state} ${packingListOrder.shippingAddress.zipCode}\n${packingListOrder.shippingAddress.country}`;
                      navigator.clipboard.writeText(address);
                      toast({
                        title: "Address Copied",
                        description: "Shipping address copied to clipboard",
                      });
                    }}
                    className="flex items-center gap-2"
                  >
                    <FileText className="h-4 w-4" />
                    Copy Address
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => {
                      const allItemsChecked = checkedItems.has(packingListOrder.cardId);
                      if (allItemsChecked) {
                        toast({
                          title: "Ready to Ship",
                          description: "All items have been checked and are ready for shipping",
                        });
                        // Could automatically update order status to 'processing' or 'ready_to_ship'
                      } else {
                        toast({
                          title: "Items Pending",
                          description: "Please check off all items before marking as complete",
                          variant: "destructive",
                        });
                      }
                    }}
                    className="flex items-center gap-2"
                    disabled={!checkedItems.has(packingListOrder.cardId)}
                  >
                    <CheckCircle className="h-4 w-4" />
                    Mark as Packed
                  </Button>

                  <Button
                    variant="secondary"
                    onClick={() => setIsPackingListOpen(false)}
                    className="ml-auto"
                  >
                    Close
                  </Button>
                </div>

                {/* Progress Indicator */}
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Packing Progress</span>
                    <span className="text-sm text-gray-600">
                      {checkedItems.has(packingListOrder.cardId) ? '1' : '0'} of 1 items checked
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div 
                      className="bg-green-600 h-2 rounded-full transition-all duration-300"
                      style={{ 
                        width: checkedItems.has(packingListOrder.cardId) ? '100%' : '0%' 
                      }}
                    ></div>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
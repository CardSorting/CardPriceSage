import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Package, 
  Truck, 
  CheckCircle, 
  Clock, 
  XCircle,
  ArrowLeft,
  ChevronRight,
  Search,
  Filter,
  RefreshCw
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
    label: "Processing", 
    color: "bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400", 
    icon: Clock
  },
  confirmed: { 
    label: "Confirmed", 
    color: "bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400", 
    icon: CheckCircle
  },
  shipped: { 
    label: "Shipped", 
    color: "bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-400", 
    icon: Truck
  },
  delivered: { 
    label: "Delivered", 
    color: "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400", 
    icon: Package
  },
  cancelled: { 
    label: "Cancelled", 
    color: "bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400", 
    icon: XCircle
  }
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
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Purchase | null>(null);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);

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
    queryKey: ["/api/buyer/orders"],
    enabled: isAuthenticated,
    retry: false,
    refetchInterval: 30000,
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

  const filteredOrders = useMemo(() => {
    return orders.filter((order: Purchase) => {
      const matchesSearch = searchTerm === "" || 
        order.id.toString().includes(searchTerm) ||
        (order.trackingNumber && order.trackingNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (order.cardName && order.cardName.toLowerCase().includes(searchTerm.toLowerCase()));
      
      return matchesSearch;
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [orders, searchTerm]);

  const getStatusBadge = (status: string) => {
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    const Icon = config.icon;
    return (
      <Badge className={`${config.color} border-0 font-medium`}>
        <Icon className="h-3 w-3 mr-1" />
        {config.label}
      </Badge>
    );
  };

  const formatPrice = (price: number) => {
    return `$${(price / 100).toFixed(2)}`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  if (!isAuthenticated || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">Loading your orders...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-6">
        
        {/* Simple Header */}
        <div className="mb-6">
          <div className="flex items-center mb-4">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setLocation("/")}
              className="p-2"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </div>
          
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            My Orders
          </h1>
          <p className="text-gray-600 dark:text-gray-400 text-sm">
            {searchTerm ? `${filteredOrders.length} result${filteredOrders.length !== 1 ? 's' : ''}` : `${filteredOrders.length} order${filteredOrders.length !== 1 ? 's' : ''}`}
          </p>
        </div>

        {/* Simple Search Only */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search your orders..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-10 py-3 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-500"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Orders List */}
        {ordersLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                {searchTerm ? "No matching orders" : "No orders yet"}
              </h3>
              <p className="text-gray-500 dark:text-gray-400 text-sm">
                {searchTerm 
                  ? "Try adjusting your search"
                  : "Start shopping to see your orders here"
                }
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((order: Purchase) => (
              <Card key={order.id} className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                <CardContent className="p-4">
                  {/* Status Update - Amazon Style */}
                  <div className="mb-4">
                    {getStatusBadge(order.status)}
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      {order.status === 'delivered' && 'Order was delivered'}
                      {order.status === 'shipped' && order.trackingNumber && `Package is in transit • Tracking: ${order.trackingNumber}`}
                      {order.status === 'shipped' && !order.trackingNumber && 'Package is in transit'}
                      {order.status === 'confirmed' && 'Order confirmed and preparing for shipment'}
                      {order.status === 'pending' && 'Order received and being processed'}
                      {order.status === 'cancelled' && 'Order was cancelled'}
                    </p>
                  </div>

                  {/* Order Details */}
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900 dark:text-white text-base truncate">
                          {order.cardName || 'Trading Card'}
                        </h3>
                        {order.setName && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 truncate">
                            {order.setName} • {order.condition || 'Good'}
                          </p>
                        )}
                        {order.quantity > 1 && (
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Quantity: {order.quantity}
                          </p>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0 ml-4">
                        <p className="font-bold text-lg text-gray-900 dark:text-white">
                          {formatPrice(order.purchasePrice)}
                        </p>
                      </div>
                    </div>

                    {/* Order Meta */}
                    <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                      <span>Order #{order.id}</span>
                      <span>{formatDate(order.createdAt)}</span>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 pt-2">
                      {order.status === 'delivered' && (
                        <Button variant="outline" size="sm" className="text-sm">
                          Leave Review
                        </Button>
                      )}
                      {order.trackingNumber && (
                        <Button variant="outline" size="sm" className="text-sm">
                          Track Package
                        </Button>
                      )}
                      {(order.status === 'pending' || order.status === 'confirmed') && (
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            setSelectedOrder(order);
                            setIsCancelDialogOpen(true);
                          }}
                          className="text-red-600 hover:text-red-700 border-red-200 hover:bg-red-50 text-sm"
                        >
                          Cancel Order
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" className="text-sm ml-auto">
                        View Details
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Cancel Order Dialog */}
        <Dialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Cancel Order</DialogTitle>
              <DialogDescription>
                Are you sure you want to cancel order #{selectedOrder?.id}?
              </DialogDescription>
            </DialogHeader>
            <Form {...cancelForm}>
              <form onSubmit={cancelForm.handleSubmit((data) => {
                if (selectedOrder) {
                  cancelOrderMutation.mutate({ orderId: selectedOrder.id, reason: data.reason });
                }
              })} className="space-y-4">
                <FormField
                  control={cancelForm.control}
                  name="reason"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reason for cancellation</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Please provide a reason for cancelling this order..."
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex gap-2 justify-end">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsCancelDialogOpen(false)}
                  >
                    Keep Order
                  </Button>
                  <Button 
                    type="submit" 
                    variant="destructive"
                    disabled={cancelOrderMutation.isPending}
                  >
                    {cancelOrderMutation.isPending ? "Cancelling..." : "Cancel Order"}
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
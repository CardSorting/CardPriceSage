import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { 
  CreditCard, 
  MapPin, 
  Package, 
  ShoppingCart, 
  Truck,
  CheckCircle,
  ArrowLeft,
  Shield,
  Lock,
  Clock,
  Star,
  Users,
  Zap
} from "lucide-react";

const checkoutSchema = z.object({
  // Shipping Address
  shippingName: z.string().min(2, "Name is required"),
  shippingAddress1: z.string().min(5, "Address is required"),
  shippingAddress2: z.string().optional(),
  shippingCity: z.string().min(2, "City is required"),
  shippingState: z.string().min(2, "State is required"),
  shippingZip: z.string().min(5, "ZIP code is required"),
  shippingCountry: z.string().min(2, "Country is required"),
  
  // Billing Address
  billingSameAsShipping: z.boolean().default(true),
  billingName: z.string().optional(),
  billingAddress1: z.string().optional(),
  billingAddress2: z.string().optional(),
  billingCity: z.string().optional(),
  billingState: z.string().optional(),
  billingZip: z.string().optional(),
  billingCountry: z.string().optional(),
  
  // Payment
  paymentMethod: z.string().min(1, "Payment method is required"),
  cardNumber: z.string().optional(),
  expiryDate: z.string().optional(),
  cvv: z.string().optional(),
  cardName: z.string().optional()
});

type CheckoutForm = z.infer<typeof checkoutSchema>;

// Initialize Stripe
if (!import.meta.env.VITE_STRIPE_PUBLIC_KEY) {
  throw new Error('Missing required Stripe key: VITE_STRIPE_PUBLIC_KEY');
}
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);

function EnhancedStripeForm({ cart, onSuccess }: { 
  cart: any; 
  onSuccess: (orders: any[]) => void 
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPaymentError(null);

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);

    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/orders`,
        },
        redirect: 'if_required',
      });

      if (error) {
        setPaymentError(error.message || "Payment failed");
        toast({
          title: "Payment Failed",
          description: error.message,
          variant: "destructive",
        });
      } else {
        // Payment succeeded, process the order
        const response = await fetch("/api/checkout/complete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        });

        if (response.ok) {
          const data = await response.json();
          onSuccess(data.orders);
        } else {
          throw new Error("Failed to complete order");
        }
      }
    } catch (error: any) {
      const errorMessage = error.message || "Payment processing failed";
      setPaymentError(errorMessage);
      toast({
        title: "Payment Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const totalAmount = cart.total + cart.total * 0.08;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Payment Element with Enhanced Styling */}
      <div className="space-y-4">
        <PaymentElement 
          options={{
            layout: {
              type: 'tabs',
              defaultCollapsed: false,
            }
          }}
        />
        
        {paymentError && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
            <p className="text-sm text-red-600 dark:text-red-400">{paymentError}</p>
          </div>
        )}
      </div>

      {/* Enhanced Submit Button */}
      <div className="space-y-4">
        <Button 
          type="submit" 
          className="w-full h-14 text-base font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-xl shadow-blue-600/25 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={!stripe || isProcessing}
        >
          {isProcessing ? (
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Processing Payment...</span>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                <Package className="h-4 w-4" />
              </div>
              <span>Complete Order • ${totalAmount.toFixed(2)}</span>
            </div>
          )}
        </Button>

        {/* Payment Security Notice */}
        <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Shield className="h-3 w-3" />
          <span>Your payment information is encrypted and secure</span>
        </div>
      </div>
    </form>
  );
}

export default function CheckoutPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [createdOrders, setCreatedOrders] = useState<any[]>([]);
  const [clientSecret, setClientSecret] = useState<string>("");

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/api/login");
      return;
    }
  }, [isAuthenticated, isLoading, setLocation]);

  const { data: cart, isLoading: cartLoading } = useQuery<{
    items: Array<{
      id: number;
      cardId: number;
      cardName: string;
      setName: string;
      condition: string;
      price: number;
      quantity: number;
      sellerId: string;
      sellerName: string;
    }>;
    total: number;
    itemCount: number;
  }>({
    queryKey: ["/api/cart"],
    enabled: isAuthenticated,
    retry: false,
  });

  const form = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      billingSameAsShipping: true,
      shippingCountry: "United States",
      billingCountry: "United States",
      paymentMethod: "credit_card"
    }
  });

  // Create Payment Intent when cart is available
  useEffect(() => {
    if (cart && cart.items?.length > 0 && !clientSecret) {
      const createPaymentIntent = async () => {
        try {
          const formData = form.getValues();
          const shippingAddress = `${formData.shippingName || 'TBD'}\n${formData.shippingAddress1 || 'TBD'}\n${formData.shippingAddress2 ? formData.shippingAddress2 + '\n' : ''}${formData.shippingCity || 'TBD'}, ${formData.shippingState || 'TBD'} ${formData.shippingZip || 'TBD'}\n${formData.shippingCountry || 'United States'}`;
          
          const response = await fetch("/api/checkout/create-payment-intent", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify({
              shippingAddress,
              billingAddress: shippingAddress
            }),
          });

          if (response.ok) {
            const data = await response.json();
            setClientSecret(data.clientSecret);
          }
        } catch (error) {
          console.error("Failed to create payment intent:", error);
        }
      };

      createPaymentIntent();
    }
  }, [cart, clientSecret, form]);

  const handleOrderSuccess = (orders: any[]) => {
    setCreatedOrders(orders);
    setOrderSuccess(true);
    queryClient.invalidateQueries({ queryKey: ["/api/cart"] });
    queryClient.invalidateQueries({ queryKey: ["/api/buyer/orders"] });
    toast({
      title: "Order Placed Successfully!",
      description: `${orders.length} order(s) created successfully`,
    });
  };

  if (!isAuthenticated || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (orderSuccess) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Card className="text-center">
            <CardContent className="p-8">
              <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                Order Placed Successfully!
              </h1>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                Thank you for your purchase. You will receive confirmation emails shortly.
              </p>
              
              <div className="space-y-4 mb-6">
                {createdOrders.map((order) => (
                  <div key={order.id} className="border rounded-lg p-4">
                    <div className="flex justify-between items-center">
                      <span className="font-medium">Order #{order.id}</span>
                      <Badge>Pending</Badge>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                      ${order.purchasePrice.toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex gap-4 justify-center">
                <Button onClick={() => setLocation("/orders")}>
                  View Orders
                </Button>
                <Button variant="outline" onClick={() => setLocation("/")}>
                  Continue Shopping
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (cartLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!cart || !cart.items?.length) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Card>
            <CardContent className="text-center py-12">
              <ShoppingCart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                Your cart is empty
              </h3>
              <p className="text-gray-500 dark:text-gray-400 mb-4">
                Add items to your cart before checking out
              </p>
              <Button onClick={() => setLocation("/")}>
                Continue Shopping
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      {/* Enhanced Header with Progress */}
      <div className="sticky top-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-200/60 dark:border-slate-700/60">
        <div className="container mx-auto px-4 py-4 max-w-6xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setLocation("/cart")}
                className="group p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all duration-200"
              >
                <ArrowLeft className="h-5 w-5 text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors" />
              </button>
              <div>
                <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
                  Secure Checkout
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <Shield className="h-3.5 w-3.5 text-green-600" />
                  <span className="text-sm text-slate-500 dark:text-slate-400">SSL Protected</span>
                </div>
              </div>
            </div>
            
            {/* Progress Indicator */}
            <div className="hidden md:flex items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-blue-600 shadow-lg shadow-blue-600/25 text-white flex items-center justify-center text-sm font-medium">
                    1
                  </div>
                  <span className="text-sm font-medium text-blue-600">Payment</span>
                </div>
                <div className="w-12 h-0.5 bg-slate-200 dark:bg-slate-700 rounded-full"></div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center text-sm font-medium">
                    2
                  </div>
                  <span className="text-sm text-slate-500 dark:text-slate-400">Complete</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Payment Form */}
          <div className="lg:col-span-7">
            <div className="space-y-8">
              {/* Payment Section */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl shadow-slate-900/5 dark:shadow-slate-900/20 border border-slate-200/50 dark:border-slate-700/50 overflow-hidden">
                {/* Section Header */}
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-slate-800 dark:to-slate-700 px-8 py-6 border-b border-slate-200/50 dark:border-slate-700/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 shadow-lg shadow-blue-600/25 flex items-center justify-center">
                      <CreditCard className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                        Payment Details
                      </h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Your payment information is encrypted and secure
                      </p>
                    </div>
                  </div>
                </div>

                {/* Payment Form Content */}
                <div className="p-8">
                  {clientSecret ? (
                    <Elements stripe={stripePromise} options={{ 
                      clientSecret,
                      appearance: {
                        theme: 'stripe',
                        variables: {
                          colorPrimary: '#2563eb',
                          colorBackground: '#ffffff',
                          colorText: '#1e293b',
                          colorDanger: '#ef4444',
                          fontFamily: 'system-ui, sans-serif',
                          spacingUnit: '4px',
                          borderRadius: '12px',
                        },
                        rules: {
                          '.Input': {
                            border: '1px solid #e2e8f0',
                            boxShadow: 'none',
                            padding: '12px 16px',
                          },
                          '.Input:focus': {
                            border: '1px solid #2563eb',
                            boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.1)',
                          },
                        }
                      }
                    }}>
                      <EnhancedStripeForm cart={cart} onSuccess={handleOrderSuccess} />
                    </Elements>
                  ) : (
                    <div className="text-center py-12">
                      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-900/20 mb-4">
                        <div className="animate-spin w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full" />
                      </div>
                      <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">
                        Preparing secure payment
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Setting up your encrypted payment session...
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Trust Indicators */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200/50 dark:border-slate-700/50 p-6">
                <div className="flex items-center justify-center gap-8 text-sm text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-green-600" />
                    <span>SSL Encrypted</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-green-600" />
                    <span>Secure Payments</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-blue-600" />
                    <span>Instant Processing</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Enhanced Order Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 space-y-6">
              {/* Order Summary Card */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl shadow-slate-900/5 dark:shadow-slate-900/20 border border-slate-200/50 dark:border-slate-700/50 overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-700 px-6 py-5 border-b border-slate-200/50 dark:border-slate-700/50">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                      Order Summary
                    </h3>
                    <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span>{cart.itemCount} item{cart.itemCount !== 1 ? 's' : ''}</span>
                    </div>
                  </div>
                </div>

                {/* Items */}
                <div className="p-6 space-y-4">
                  {cart.items.map((item: any) => (
                    <div key={item.id} className="group relative">
                      <div className="flex gap-4">
                        <div className="w-16 h-20 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-800 rounded-xl flex items-center justify-center overflow-hidden">
                          {item.cardImage ? (
                            <div className="w-full h-full bg-slate-200 dark:bg-slate-700 rounded-xl flex items-center justify-center">
                              <Package className="h-6 w-6 text-slate-400" />
                            </div>
                          ) : (
                            <Package className="h-6 w-6 text-slate-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-slate-900 dark:text-white text-sm leading-tight">
                            {item.cardName}
                          </h4>
                          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                            {item.setName} • {item.condition}
                          </p>
                          <div className="flex items-center gap-4 mt-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              Qty: {item.quantity}
                            </span>
                            <div className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                              <Star className="h-3 w-3 fill-current" />
                              <span>Verified seller</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            ${(item.price * item.quantity).toFixed(2)}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            ${item.price.toFixed(2)} each
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Calculations */}
                <div className="px-6 pb-6 space-y-4">
                  <div className="w-full h-px bg-gradient-to-r from-transparent via-slate-200 dark:via-slate-700 to-transparent"></div>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-600 dark:text-slate-400">Subtotal</span>
                      <span className="font-medium text-slate-900 dark:text-white">${cart.total.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <div className="flex items-center gap-2">
                        <Truck className="h-4 w-4 text-green-600" />
                        <span className="text-slate-600 dark:text-slate-400">Shipping</span>
                      </div>
                      <span className="font-medium text-green-600">Free</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-slate-600 dark:text-slate-400">Estimated tax</span>
                      <span className="font-medium text-slate-900 dark:text-white">${(cart.total * 0.08).toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="w-full h-px bg-gradient-to-r from-transparent via-slate-300 dark:via-slate-600 to-transparent"></div>

                  <div className="flex justify-between items-center">
                    <span className="text-lg font-semibold text-slate-900 dark:text-white">Total</span>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        ${(cart.total + cart.total * 0.08).toFixed(2)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">USD</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Benefits Card */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl p-6 border border-blue-200/50 dark:border-blue-800/50">
                <h4 className="font-semibold text-slate-900 dark:text-white mb-4">Why shop with us?</h4>
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-sm">
                    <div className="w-8 h-8 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                      <Shield className="h-4 w-4 text-green-600" />
                    </div>
                    <div>
                      <div className="font-medium text-slate-900 dark:text-white">Buyer Protection</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Full refund guarantee</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <Zap className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <div className="font-medium text-slate-900 dark:text-white">Instant Delivery</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Digital items delivered instantly</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                      <Users className="h-4 w-4 text-purple-600" />
                    </div>
                    <div>
                      <div className="font-medium text-slate-900 dark:text-white">Trusted Community</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">10,000+ verified sellers</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
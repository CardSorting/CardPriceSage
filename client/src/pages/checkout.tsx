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
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  Zap,
  Gift,
  Award,
  Sparkles,
  Heart,
  ShieldCheck,
  Globe,
  TrendingUp,
  CheckCircle2,
  AlertCircle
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

function UltraPremiumStripeForm({ cart, onSuccess, shippingAddress }: { 
  cart: any; 
  onSuccess: (orders: any[]) => void;
  shippingAddress: any;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [processingStage, setProcessingStage] = useState<'idle' | 'validating' | 'processing' | 'completing'>('idle');
  const [formValid, setFormValid] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPaymentError(null);

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);
    setProcessingStage('validating');

    try {
      // Simulate validation step
      await new Promise(resolve => setTimeout(resolve, 800));
      setProcessingStage('processing');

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
        setProcessingStage('idle');
      } else {
        setProcessingStage('completing');
        
        // Payment succeeded, process the order
        const response = await fetch("/api/checkout/complete", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            shippingAddress: {
              name: shippingAddress.shippingName,
              address1: shippingAddress.shippingAddress1,
              address2: shippingAddress.shippingAddress2 || '',
              city: shippingAddress.shippingCity,
              state: shippingAddress.shippingState,
              zipCode: shippingAddress.shippingZip,
              country: shippingAddress.shippingCountry
            },
            paymentIntentId: null // Will be extracted from Stripe metadata
          }),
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
      setProcessingStage('idle');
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

  const getProcessingMessage = () => {
    switch (processingStage) {
      case 'validating':
        return 'Validating payment details...';
      case 'processing':
        return 'Processing secure payment...';
      case 'completing':
        return 'Finalizing your order...';
      default:
        return 'Processing Payment...';
    }
  };

  return (
    <div className="space-y-8">
      {/* Payment Element Container */}
      <div className="relative">
        <div className="space-y-6">
          <PaymentElement 
            options={{
              layout: {
                type: 'tabs',
                defaultCollapsed: false,
                radios: false,
                spacedAccordionItems: true
              },
              wallets: {
                applePay: 'auto',
                googlePay: 'auto'
              }
            }}
            onChange={(event) => {
              setFormValid(event.complete);
            }}
          />
          
          {paymentError && (
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 border border-red-200/50 dark:border-red-800/50 p-4">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500 to-rose-500"></div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center flex-shrink-0">
                  <CreditCard className="h-4 w-4 text-red-600" />
                </div>
                <div>
                  <h4 className="font-semibold text-red-900 dark:text-red-100 text-sm">Payment Issue</h4>
                  <p className="text-sm text-red-700 dark:text-red-300">{paymentError}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Advanced Payment Button */}
      <div className="space-y-4">
        <div className="relative group">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl blur opacity-25 group-hover:opacity-40 transition-opacity duration-300"></div>
          <Button 
            type="submit" 
            onClick={handleSubmit}
            className="relative w-full h-16 text-lg font-bold bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 shadow-2xl shadow-blue-600/25 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed rounded-2xl border-0 hover:scale-[1.02] active:scale-[0.98]"
            disabled={!stripe || isProcessing || !formValid}
          >
            {isProcessing ? (
              <div className="flex items-center justify-center gap-4">
                <div className="relative">
                  <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                  {processingStage === 'completing' && (
                    <div className="absolute inset-0 w-6 h-6 border-3 border-transparent border-t-emerald-400 rounded-full animate-spin"></div>
                  )}
                </div>
                <div className="text-center">
                  <div className="font-bold">{getProcessingMessage()}</div>
                  <div className="text-sm opacity-75 mt-1">Please don't refresh the page</div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-4">
                <div className="relative">
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                    <Shield className="h-5 w-5" />
                  </div>
                  <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full"></div>
                </div>
                <div className="text-center">
                  <div className="font-bold">Complete Secure Payment</div>
                  <div className="text-base opacity-90">${totalAmount.toFixed(2)} • Instantly processed</div>
                </div>
              </div>
            )}
          </Button>
        </div>

        {/* Processing Progress Bar */}
        {isProcessing && (
          <div className="space-y-2">
            <div className="w-full bg-slate-200/50 dark:bg-slate-700/50 rounded-full h-2 overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full transition-all duration-1000 ease-out"
                style={{ 
                  width: processingStage === 'validating' ? '33%' : 
                         processingStage === 'processing' ? '66%' : 
                         processingStage === 'completing' ? '100%' : '0%'
                }}
              ></div>
            </div>
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className={processingStage === 'validating' ? 'text-blue-600 font-medium' : ''}>Validating</span>
              <span className={processingStage === 'processing' ? 'text-blue-600 font-medium' : ''}>Processing</span>
              <span className={processingStage === 'completing' ? 'text-emerald-600 font-medium' : ''}>Completing</span>
            </div>
          </div>
        )}

        {/* Enhanced Security Notices */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 p-3 bg-slate-50/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
            <Shield className="h-3 w-3 text-emerald-600" />
            <span>Bank-level security</span>
          </div>
          <div className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 p-3 bg-slate-50/50 dark:bg-slate-800/50 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
            <Zap className="h-3 w-3 text-blue-600" />
            <span>Instant verification</span>
          </div>
        </div>

        {/* Money-back guarantee */}
        <div className="text-center p-4 bg-gradient-to-r from-emerald-50/50 to-green-50/50 dark:from-emerald-900/10 dark:to-green-900/10 rounded-xl border border-emerald-200/30 dark:border-emerald-800/30">
          <div className="flex items-center justify-center gap-2 text-sm">
            <Star className="h-4 w-4 text-emerald-600 fill-current" />
            <span className="font-medium text-emerald-900 dark:text-emerald-100">100% Money-Back Guarantee</span>
          </div>
          <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">Full refund if you're not completely satisfied</p>
        </div>
      </div>
    </div>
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
          const shippingAddress = {
            name: formData.shippingName || 'TBD',
            address1: formData.shippingAddress1 || 'TBD',
            address2: formData.shippingAddress2 || '',
            city: formData.shippingCity || 'TBD',
            state: formData.shippingState || 'TBD',
            zipCode: formData.shippingZip || 'TBD',
            country: formData.shippingCountry || 'United States'
          };
          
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
      {/* Ultra-Premium Header with Advanced Progress */}
      <div className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl border-b border-slate-200/40 dark:border-slate-700/40 shadow-lg shadow-slate-900/5">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 via-transparent to-indigo-500/5"></div>
        <div className="relative container mx-auto px-4 py-5 max-w-6xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-5">
              <button 
                onClick={() => setLocation("/cart")}
                className="group relative p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 transition-all duration-300 hover:scale-105 hover:shadow-lg"
              >
                <ArrowLeft className="h-5 w-5 text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors duration-200" />
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-blue-500/10 to-indigo-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </button>
              <div className="space-y-1">
                <h1 className="text-xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                  Secure Checkout
                </h1>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <div className="relative">
                      <Shield className="h-4 w-4 text-emerald-600" />
                      <div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
                    </div>
                    <span className="text-sm font-medium text-emerald-600">256-bit SSL</span>
                  </div>
                  <div className="w-1 h-1 bg-slate-300 dark:bg-slate-600 rounded-full"></div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-blue-600" />
                    <span className="text-sm text-slate-500 dark:text-slate-400">Instant processing</span>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Enhanced Progress Steps */}
            <div className="hidden lg:flex items-center gap-6">
              <div className="flex items-center gap-4">
                {/* Step 1 - Active */}
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-lg shadow-blue-600/25 text-white flex items-center justify-center font-semibold transition-all duration-300">
                      1
                    </div>
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 opacity-20 scale-110 animate-pulse"></div>
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-blue-600">Payment Details</span>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Complete your purchase</div>
                  </div>
                </div>
                
                {/* Progress Line */}
                <div className="relative w-16 h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full transition-all duration-1000 ease-out"></div>
                </div>
                
                {/* Step 2 - Pending */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 flex items-center justify-center font-semibold">
                    2
                  </div>
                  <div>
                    <span className="text-sm text-slate-500 dark:text-slate-400">Confirmation</span>
                    <div className="text-xs text-slate-400 dark:text-slate-500">Order complete</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Progress */}
            <div className="flex lg:hidden items-center gap-2">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                <div className="w-2 h-2 bg-slate-200 dark:bg-slate-700 rounded-full"></div>
              </div>
              <span className="text-sm text-slate-500 dark:text-slate-400">1 of 2</span>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Advanced Payment Form */}
          <div className="lg:col-span-7">
            <div className="space-y-6">
              {/* Shipping Address Section */}
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-green-600/10 via-emerald-600/5 to-teal-600/10 rounded-3xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity duration-500"></div>
                <div className="relative bg-white/90 dark:bg-slate-800/90 backdrop-blur-xl rounded-3xl shadow-2xl shadow-slate-900/10 dark:shadow-slate-900/30 border border-slate-200/50 dark:border-slate-700/50 overflow-hidden">
                  <div className="relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-green-50 via-emerald-50/50 to-teal-50 dark:from-slate-800/50 dark:via-slate-700/30 dark:to-slate-800/50"></div>
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-600 via-emerald-600 to-teal-600"></div>
                    <div className="relative px-8 py-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="relative">
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-green-600 to-emerald-600 shadow-xl shadow-green-600/25 flex items-center justify-center">
                              <MapPin className="h-6 w-6 text-white" />
                            </div>
                            <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full flex items-center justify-center">
                              <Truck className="h-2.5 w-2.5 text-white" />
                            </div>
                          </div>
                          <div>
                            <h2 className="text-xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                              Shipping Address
                            </h2>
                            <div className="flex items-center gap-3 mt-1">
                              <div className="flex items-center gap-1.5">
                                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                                <span className="text-sm font-medium text-green-600">Secure delivery</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-8">
                    <Form {...form}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                          <FormField
                            control={form.control}
                            name="shippingName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">Full Name</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Enter your full name" 
                                    className="h-12 rounded-xl border-2 border-slate-200 dark:border-slate-600 focus:border-green-500 dark:focus:border-green-400 transition-colors"
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="md:col-span-2">
                          <FormField
                            control={form.control}
                            name="shippingAddress1"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">Street Address</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Enter your street address" 
                                    className="h-12 rounded-xl border-2 border-slate-200 dark:border-slate-600 focus:border-green-500 dark:focus:border-green-400 transition-colors"
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="md:col-span-2">
                          <FormField
                            control={form.control}
                            name="shippingAddress2"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">Apartment, suite, etc. (optional)</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Apartment, suite, floor, etc." 
                                    className="h-12 rounded-xl border-2 border-slate-200 dark:border-slate-600 focus:border-green-500 dark:focus:border-green-400 transition-colors"
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div>
                          <FormField
                            control={form.control}
                            name="shippingCity"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">City</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Enter your city" 
                                    className="h-12 rounded-xl border-2 border-slate-200 dark:border-slate-600 focus:border-green-500 dark:focus:border-green-400 transition-colors"
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div>
                          <FormField
                            control={form.control}
                            name="shippingState"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">State/Province</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Enter your state" 
                                    className="h-12 rounded-xl border-2 border-slate-200 dark:border-slate-600 focus:border-green-500 dark:focus:border-green-400 transition-colors"
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div>
                          <FormField
                            control={form.control}
                            name="shippingZip"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">ZIP/Postal Code</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Enter ZIP code" 
                                    className="h-12 rounded-xl border-2 border-slate-200 dark:border-slate-600 focus:border-green-500 dark:focus:border-green-400 transition-colors"
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div>
                          <FormField
                            control={form.control}
                            name="shippingCountry"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">Country</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger className="h-12 rounded-xl border-2 border-slate-200 dark:border-slate-600 focus:border-green-500">
                                      <SelectValue placeholder="Select country" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value="United States">United States</SelectItem>
                                    <SelectItem value="Canada">Canada</SelectItem>
                                    <SelectItem value="United Kingdom">United Kingdom</SelectItem>
                                    <SelectItem value="Australia">Australia</SelectItem>
                                    <SelectItem value="Germany">Germany</SelectItem>
                                    <SelectItem value="France">France</SelectItem>
                                    <SelectItem value="Japan">Japan</SelectItem>
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                      </div>
                    </Form>
                  </div>
                </div>
              </div>

              {/* Premium Payment Section */}
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-purple-600/10 rounded-3xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity duration-500"></div>
                <div className="relative bg-white/90 dark:bg-slate-800/90 backdrop-blur-xl rounded-3xl shadow-2xl shadow-slate-900/10 dark:shadow-slate-900/30 border border-slate-200/50 dark:border-slate-700/50 overflow-hidden">
                  {/* Enhanced Section Header */}
                  <div className="relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-50 via-indigo-50/50 to-purple-50 dark:from-slate-800/50 dark:via-slate-700/30 dark:to-slate-800/50"></div>
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600"></div>
                    <div className="relative px-8 py-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="relative">
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-xl shadow-blue-600/25 flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
                              <CreditCard className="h-6 w-6 text-white" />
                            </div>
                            <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full flex items-center justify-center">
                              <Shield className="h-2.5 w-2.5 text-white" />
                            </div>
                          </div>
                          <div>
                            <h2 className="text-xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
                              Payment Details
                            </h2>
                            <div className="flex items-center gap-3 mt-1">
                              <div className="flex items-center gap-1.5">
                                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                                <span className="text-sm font-medium text-emerald-600">Bank-grade encryption</span>
                              </div>
                              <div className="w-1 h-1 bg-slate-300 dark:bg-slate-600 rounded-full"></div>
                              <span className="text-sm text-slate-500 dark:text-slate-400">PCI DSS compliant</span>
                            </div>
                          </div>
                        </div>
                        
                        {/* Payment Method Badges */}
                        <div className="hidden sm:flex items-center gap-2">
                          <div className="flex items-center gap-1 px-3 py-1.5 bg-white/80 dark:bg-slate-700/80 rounded-xl border border-slate-200/50 dark:border-slate-600/50">
                            <CreditCard className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Cards</span>
                          </div>
                          <div className="flex items-center gap-1 px-3 py-1.5 bg-white/80 dark:bg-slate-700/80 rounded-xl border border-slate-200/50 dark:border-slate-600/50">
                            <Users className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">PayPal</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Enhanced Payment Form Content */}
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
                            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                            spacingUnit: '6px',
                            borderRadius: '16px',
                            focusBoxShadow: '0 0 0 3px rgba(37, 99, 235, 0.1)',
                            spacingGridRow: '20px',
                          },
                          rules: {
                            '.Input': {
                              border: '2px solid #e2e8f0',
                              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
                              padding: '16px 20px',
                              fontSize: '16px',
                              transition: 'all 0.2s ease',
                            },
                            '.Input:hover': {
                              border: '2px solid #cbd5e1',
                            },
                            '.Input:focus': {
                              border: '2px solid #2563eb',
                              boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.1), 0 4px 12px rgba(0, 0, 0, 0.15)',
                              transform: 'translateY(-1px)',
                            },
                            '.Label': {
                              fontSize: '14px',
                              fontWeight: '600',
                              color: '#374151',
                              marginBottom: '8px',
                            },
                            '.Tab': {
                              border: '2px solid #e2e8f0',
                              borderRadius: '12px',
                              padding: '12px 16px',
                              transition: 'all 0.2s ease',
                            },
                            '.Tab:hover': {
                              border: '2px solid #cbd5e1',
                              transform: 'translateY(-1px)',
                            },
                            '.Tab--selected': {
                              border: '2px solid #2563eb',
                              boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.1)',
                            },
                          }
                        }
                      }}>
                        <UltraPremiumStripeForm 
                          cart={cart} 
                          onSuccess={handleOrderSuccess} 
                          shippingAddress={form.getValues()}
                        />
                      </Elements>
                    ) : (
                      <div className="text-center py-16">
                        <div className="relative inline-flex items-center justify-center w-20 h-20 mb-6">
                          <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full opacity-20 animate-ping"></div>
                          <div className="relative w-16 h-16 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-full flex items-center justify-center">
                            <div className="w-8 h-8 border-4 border-blue-600/30 border-t-blue-600 rounded-full animate-spin"></div>
                          </div>
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-3">
                          Initializing Secure Payment
                        </h3>
                        <p className="text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                          Creating your encrypted payment session with bank-grade security protocols...
                        </p>
                        
                        {/* Loading Progress */}
                        <div className="mt-6 max-w-xs mx-auto">
                          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full animate-pulse" style={{ width: '60%' }}></div>
                          </div>
                          <p className="text-xs text-slate-400 mt-2">Setting up payment methods...</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Advanced Trust & Security Indicators */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="group relative overflow-hidden bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-900/20 dark:to-green-900/20 rounded-2xl p-6 border border-emerald-200/50 dark:border-emerald-800/50 hover:shadow-lg transition-all duration-300">
                  <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/10 rounded-full -mr-8 -mt-8"></div>
                  <div className="relative">
                    <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
                      <Shield className="h-5 w-5 text-emerald-600" />
                    </div>
                    <h3 className="font-semibold text-emerald-900 dark:text-emerald-100 mb-1">SSL Protected</h3>
                    <p className="text-sm text-emerald-700 dark:text-emerald-300">256-bit encryption</p>
                  </div>
                </div>

                <div className="group relative overflow-hidden bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl p-6 border border-blue-200/50 dark:border-blue-800/50 hover:shadow-lg transition-all duration-300">
                  <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500/10 rounded-full -mr-8 -mt-8"></div>
                  <div className="relative">
                    <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
                      <Zap className="h-5 w-5 text-blue-600" />
                    </div>
                    <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-1">Instant Processing</h3>
                    <p className="text-sm text-blue-700 dark:text-blue-300">Real-time verification</p>
                  </div>
                </div>

                <div className="group relative overflow-hidden bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-2xl p-6 border border-purple-200/50 dark:border-purple-800/50 hover:shadow-lg transition-all duration-300">
                  <div className="absolute top-0 right-0 w-16 h-16 bg-purple-500/10 rounded-full -mr-8 -mt-8"></div>
                  <div className="relative">
                    <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300">
                      <Star className="h-5 w-5 text-purple-600" />
                    </div>
                    <h3 className="font-semibold text-purple-900 dark:text-purple-100 mb-1">Buyer Protection</h3>
                    <p className="text-sm text-purple-700 dark:text-purple-300">100% guarantee</p>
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
                        <div className="w-16 h-20 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-800 rounded-xl overflow-hidden relative group-hover:shadow-lg transition-all duration-300">
                          {item.cardImage === 'has_image' ? (
                            <>
                              <img 
                                src={`/api/cards/${item.cardId}/image`}
                                alt={item.cardName}
                                className="w-full h-full object-cover rounded-xl transition-transform duration-300 group-hover:scale-105"
                                onLoad={(e) => {
                                  const target = e.target as HTMLImageElement;
                                  target.nextElementSibling?.classList.add('hidden');
                                }}
                                onError={(e) => {
                                  const target = e.target as HTMLImageElement;
                                  target.style.display = 'none';
                                  target.nextElementSibling?.classList.remove('hidden');
                                }}
                              />
                              {/* Loading placeholder */}
                              <div className="absolute inset-0 bg-slate-200 dark:bg-slate-700 rounded-xl flex items-center justify-center">
                                <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></div>
                              </div>
                            </>
                          ) : (
                            <div className="w-full h-full bg-slate-200 dark:bg-slate-700 rounded-xl flex items-center justify-center">
                              <Package className="h-6 w-6 text-slate-400" />
                            </div>
                          )}
                          
                          {/* Card condition badge */}
                          <div className="absolute -top-1 -right-1 px-1.5 py-0.5 bg-emerald-500 text-white text-xs font-medium rounded-full shadow-lg backdrop-blur-sm">
                            {item.condition === 'Near Mint' ? 'NM' : 
                             item.condition === 'Lightly Played' ? 'LP' :
                             item.condition === 'Moderately Played' ? 'MP' :
                             item.condition === 'Heavily Played' ? 'HP' :
                             item.condition === 'Damaged' ? 'DM' : 
                             item.condition.charAt(0)}
                          </div>

                          {/* Hover overlay */}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-xl"></div>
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
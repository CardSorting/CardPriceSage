import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { OrderTracking } from "@/components/order-tracking";
import { 
  CheckCircle2, 
  Package, 
  Truck, 
  Clock, 
  Star,
  Download,
  Share2,
  MessageSquare,
  ArrowRight,
  Gift,
  Award,
  Sparkles,
  Heart,
  ShoppingCart,
  Home,
  Search,
  TrendingUp,
  Users,
  Zap,
  Shield
} from "lucide-react";

interface OrderSuccessPageProps {
  orderIds?: string;
}

export default function OrderSuccessPage() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [confettiVisible, setConfettiVisible] = useState(false);
  const [animationStage, setAnimationStage] = useState(0);

  // Get order IDs from URL params
  const urlParams = new URLSearchParams(window.location.search);
  const orderIds = urlParams.get('orders');

  useEffect(() => {
    if (!isAuthenticated) {
      setLocation("/api/login");
      return;
    }

    // Trigger success animations
    setConfettiVisible(true);
    const animationTimer = setInterval(() => {
      setAnimationStage(prev => prev + 1);
    }, 800);

    const confettiTimer = setTimeout(() => {
      setConfettiVisible(false);
    }, 3000);

    return () => {
      clearInterval(animationTimer);
      clearTimeout(confettiTimer);
    };
  }, [isAuthenticated, setLocation]);

  const { data: orders = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/buyer/orders", { recent: true }],
    enabled: isAuthenticated,
  });

  // Get the most recent orders (assuming they're the ones just created)
  const recentOrders = orders.slice(0, 2);

  const formatPrice = (price: number) => {
    return `$${(price / 100).toFixed(2)}`;
  };

  const totalAmount = recentOrders.reduce((sum: number, order: any) => sum + order.purchasePrice, 0);

  if (!isAuthenticated || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-blue-50 to-indigo-50 dark:from-emerald-900 dark:via-slate-800 dark:to-slate-900">
        <div className="text-center">
          <div className="animate-spin w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full mx-auto mb-4" />
          <p className="text-slate-600 dark:text-slate-400">Loading order details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-blue-50 to-indigo-50 dark:from-emerald-900 dark:via-slate-800 dark:to-slate-900 relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-emerald-400/10 rounded-full blur-3xl animate-float" />
        <div className="absolute top-40 right-20 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }} />
        <div className="absolute bottom-20 left-1/3 w-80 h-80 bg-indigo-400/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }} />
      </div>

      {/* Confetti Effect */}
      {confettiVisible && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {[...Array(50)].map((_, i) => (
            <div
              key={i}
              className="absolute w-2 h-2 bg-gradient-to-r from-emerald-400 to-blue-500 rounded-full animate-bounce"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                animationDelay: `${Math.random() * 3}s`,
                animationDuration: `${2 + Math.random() * 2}s`
              }}
            />
          ))}
        </div>
      )}

      <div className="container mx-auto px-4 py-8 max-w-6xl relative z-10">
        {/* Success Header */}
        <div className="text-center mb-12">
          <div className={`inline-flex items-center justify-center w-24 h-24 bg-gradient-to-br from-emerald-500 to-green-600 rounded-full shadow-2xl mb-6 transform transition-all duration-1000 ${animationStage >= 0 ? 'scale-100 rotate-0' : 'scale-0 rotate-180'}`}>
            <CheckCircle2 className="w-12 h-12 text-white" />
            <div className="absolute inset-0 bg-emerald-400 rounded-full animate-ping opacity-30" />
          </div>
          
          <div className={`space-y-4 transform transition-all duration-1000 delay-300 ${animationStage >= 1 ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
            <h1 className="text-4xl lg:text-5xl font-bold bg-gradient-to-r from-emerald-600 via-blue-600 to-indigo-600 bg-clip-text text-transparent">
              Order Successful!
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">
              Thank you for your purchase! Your order has been confirmed and is being processed.
            </p>
            <div className="flex items-center justify-center gap-6 text-sm text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-600" />
                <span>Secure Transaction</span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-blue-600" />
                <span>Instant Processing</span>
              </div>
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-pink-600" />
                <span>Protected Purchase</span>
              </div>
            </div>
          </div>
        </div>

        {/* Order Summary Cards */}
        <div className={`grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12 transform transition-all duration-1000 delay-600 ${animationStage >= 2 ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
          {/* Order Details */}
          <Card className="border-0 shadow-2xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-xl overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-emerald-500 via-blue-500 to-indigo-500" />
            <CardHeader className="bg-gradient-to-r from-slate-50/80 to-blue-50/80 dark:from-slate-700/50 dark:to-slate-600/50 border-b border-slate-200/50 dark:border-slate-700/50">
              <CardTitle className="text-2xl font-bold flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-green-600 rounded-xl flex items-center justify-center">
                  <Package className="w-5 h-5 text-white" />
                </div>
                Order Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="p-8">
              <div className="space-y-6">
                {recentOrders.map((order: any, index: number) => (
                  <div key={order.id} className="flex items-center justify-between p-4 bg-slate-50/50 dark:bg-slate-700/30 rounded-xl">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-900 dark:to-indigo-900 rounded-xl flex items-center justify-center">
                        <span className="text-lg font-bold text-blue-600 dark:text-blue-400">#{order.id}</span>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          Order #{order.id}
                        </p>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          Card ID: #{order.cardId} • Qty: {order.quantity}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-slate-900 dark:text-white">
                        {formatPrice(order.purchasePrice)}
                      </p>
                      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-800/50 dark:text-emerald-400">
                        Confirmed
                      </Badge>
                    </div>
                  </div>
                ))}
                
                <Separator />
                
                <div className="flex items-center justify-between text-xl font-bold">
                  <span className="text-slate-900 dark:text-white">Total Amount</span>
                  <span className="text-emerald-600">{formatPrice(totalAmount)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Next Steps */}
          <Card className="border-0 shadow-2xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-xl overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500" />
            <CardHeader className="bg-gradient-to-r from-slate-50/80 to-indigo-50/80 dark:from-slate-700/50 dark:to-slate-600/50 border-b border-slate-200/50 dark:border-slate-700/50">
              <CardTitle className="text-2xl font-bold flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
                  <Truck className="w-5 h-5 text-white" />
                </div>
                What's Next?
              </CardTitle>
            </CardHeader>
            <CardContent className="p-8">
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-2">Order Processing</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Your order is being processed by the seller. You'll receive an email confirmation shortly.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Truck className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-2">Shipping Updates</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Track your order in real-time once it ships. We'll send you tracking information.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Star className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-2">Rate Your Experience</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Once delivered, you can rate and review your purchase to help other buyers.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Action Buttons */}
        <div className={`flex flex-wrap gap-4 justify-center mb-12 transform transition-all duration-1000 delay-900 ${animationStage >= 3 ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
          <Button 
            size="lg" 
            className="bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white shadow-xl px-8"
            onClick={() => setLocation("/orders")}
          >
            <Package className="w-5 h-5 mr-2" />
            Track Your Orders
          </Button>
          
          <Button 
            variant="outline" 
            size="lg" 
            className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border-slate-200 dark:border-slate-700 px-8"
            onClick={() => setLocation("/")}
          >
            <Home className="w-5 h-5 mr-2" />
            Continue Shopping
          </Button>
          
          <Button 
            variant="outline" 
            size="lg" 
            className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm border-slate-200 dark:border-slate-700 px-8"
          >
            <Download className="w-5 h-5 mr-2" />
            Download Receipt
          </Button>
        </div>

        {/* Recommendations */}
        <div className={`transform transition-all duration-1000 delay-1200 ${animationStage >= 4 ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
          <Card className="border-0 shadow-2xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-xl overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />
            <CardHeader className="bg-gradient-to-r from-slate-50/80 to-purple-50/80 dark:from-slate-700/50 dark:to-slate-600/50 border-b border-slate-200/50 dark:border-slate-700/50">
              <CardTitle className="text-2xl font-bold flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                You Might Also Like
              </CardTitle>
            </CardHeader>
            <CardContent className="p-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { title: "Premium Card Sleeves", price: "$12.99", icon: Shield, color: "from-blue-500 to-indigo-600" },
                  { title: "Trading Card Binder", price: "$24.99", icon: Package, color: "from-green-500 to-emerald-600" },
                  { title: "Card Grading Service", price: "$15.00", icon: Award, color: "from-purple-500 to-pink-600" }
                ].map((item, index) => (
                  <div key={index} className="group bg-slate-50/50 dark:bg-slate-700/30 rounded-2xl p-6 hover:shadow-lg transition-all duration-300 cursor-pointer">
                    <div className={`w-12 h-12 bg-gradient-to-br ${item.color} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                      <item.icon className="w-6 h-6 text-white" />
                    </div>
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-2">{item.title}</h4>
                    <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{item.price}</p>
                    <Button variant="outline" size="sm" className="w-full mt-4 bg-white/50 dark:bg-slate-800/50">
                      Add to Cart
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Support Section */}
        <div className={`mt-12 text-center transform transition-all duration-1000 delay-1500 ${animationStage >= 5 ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
          <div className="bg-gradient-to-r from-slate-50/80 to-blue-50/80 dark:from-slate-800/50 dark:to-slate-700/50 rounded-2xl p-8 border border-slate-200/50 dark:border-slate-700/50">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-4">Need Help?</h3>
            <p className="text-slate-600 dark:text-slate-400 mb-6">
              Our support team is here to help with any questions about your order.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Button variant="outline" className="bg-white/50 dark:bg-slate-800/50">
                <MessageSquare className="w-4 h-4 mr-2" />
                Live Chat
              </Button>
              <Button variant="outline" className="bg-white/50 dark:bg-slate-800/50">
                <Users className="w-4 h-4 mr-2" />
                Contact Support
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
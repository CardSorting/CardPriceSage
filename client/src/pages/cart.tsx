import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft, Heart, Shield, Truck, CreditCard, Star, Clock, Info, ChevronDown, X, Package, Users, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface CartItem {
  id: number;
  cardId: number;
  cardName: string;
  setName: string;
  game: string;
  condition: string;
  price: number;
  quantity: number;
  availableQuantity: number;
  cardImage?: string;
  sellerId: string;
  sellerName: string;
}

interface CartSummary {
  items: CartItem[];
  subtotal: number;
  shipping: number;
  total: number;
  itemCount: number;
  sellerGroups: any[];
  shippingDetails: {
    freeShippingThreshold: number;
    remainingForFreeShipping: number;
    isFreeShipping: boolean;
    sellerCount: number;
    hasConsolidatedDiscount: boolean;
    hasVolumeDiscount: boolean;
    shippingPolicy: string;
    explanation: string;
  };
}

export default function Cart() {
  const { toast } = useToast();
  const [isCheckingOut, setIsCheckingOut] = useState(false);



  const { data: cart, isLoading } = useQuery<CartSummary>({
    queryKey: ["/api/cart"],
  });

  const updateQuantityMutation = useMutation({
    mutationFn: async ({ itemId, quantity }: { itemId: number; quantity: number }) => {
      return apiRequest("PATCH", `/api/cart/items/${itemId}`, { quantity });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart"] });
    },
    onError: (error: any) => {
      const errorMessage = error.message || "Failed to update item quantity";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: async (itemId: number) => {
      return apiRequest("DELETE", `/api/cart/items/${itemId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart"] });
      toast({
        title: "Item Removed",
        description: "Item has been removed from your cart",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to remove item from cart",
        variant: "destructive",
      });
    },
  });

  const clearCartMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", "/api/cart");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart"] });
      toast({
        title: "Cart Cleared",
        description: "All items have been removed from your cart",
      });
    },
  });

  const handleUpdateQuantity = (itemId: number, newQuantity: number) => {
    if (newQuantity < 1) {
      removeItemMutation.mutate(itemId);
    } else {
      updateQuantityMutation.mutate({ itemId, quantity: newQuantity });
    }
  };



  const handleCheckout = () => {
    setIsCheckingOut(true);
    // Redirect to checkout flow
    window.location.href = '/checkout';
  };

  const subtotal = cart?.subtotal || 0;
  const shipping = cart?.shipping || 0;
  const tax = (subtotal + shipping) * 0.08;
  const finalTotal = subtotal + shipping + tax;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
        {/* Premium Loading Header */}
        <div className="sticky top-0 bg-white/95 backdrop-blur-xl border-b border-slate-200/50 px-6 py-4 flex items-center gap-4 z-50 shadow-sm">
          <Link href="/" className="p-2.5 -ml-2 rounded-xl hover:bg-slate-100 transition-all duration-200 hover:scale-105">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Shopping Cart</h1>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
              <span className="text-sm text-slate-500">Loading your items...</span>
            </div>
          </div>
        </div>
        
        {/* Enhanced Loading States */}
        <div className="max-w-6xl mx-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-6">
              {/* Loading Banner */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-6 animate-pulse">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-200 rounded-full"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-blue-200 rounded w-48"></div>
                    <div className="h-3 bg-blue-200 rounded w-64"></div>
                  </div>
                </div>
              </div>

              {/* Loading Cart Items */}
              {[...Array(3)].map((_, i) => (
                <div key={i} className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 shadow-sm animate-pulse border border-slate-200/50">
                  <div className="flex gap-6">
                    <div className="w-20 h-28 bg-gradient-to-br from-slate-200 to-slate-300 rounded-xl"></div>
                    <div className="flex-1 space-y-3">
                      <div className="h-5 bg-slate-200 rounded w-3/4"></div>
                      <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                      <div className="h-4 bg-slate-200 rounded w-1/3"></div>
                      <div className="flex justify-between items-center pt-4">
                        <div className="h-8 bg-slate-200 rounded-lg w-24"></div>
                        <div className="h-6 bg-slate-200 rounded w-16"></div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Loading Summary */}
            <div className="lg:col-span-4">
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-6 shadow-sm animate-pulse border border-slate-200/50">
                <div className="space-y-4">
                  <div className="h-6 bg-slate-200 rounded w-32"></div>
                  <div className="space-y-3">
                    <div className="h-4 bg-slate-200 rounded"></div>
                    <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                    <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                  </div>
                  <div className="h-12 bg-slate-200 rounded-xl mt-6"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
        {/* Premium Empty State Header */}
        <div className="sticky top-0 bg-white/95 backdrop-blur-xl border-b border-slate-200/50 px-6 py-4 flex items-center gap-4 z-50 shadow-sm">
          <Link href="/" className="p-2.5 -ml-2 rounded-xl hover:bg-slate-100 transition-all duration-200 hover:scale-105">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Shopping Cart</h1>
            <p className="text-sm text-slate-500">Ready to discover amazing cards</p>
          </div>
        </div>

        {/* Ultra-Premium Empty State */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
          {/* Animated Cart Icon */}
          <div className="relative mb-8">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 to-indigo-600/20 rounded-full blur-xl animate-pulse"></div>
            <div className="relative w-32 h-32 bg-gradient-to-br from-slate-100 to-slate-200 rounded-full flex items-center justify-center shadow-2xl shadow-slate-900/10 border border-slate-200/50">
              <ShoppingBag className="w-16 h-16 text-slate-400" />
              <div className="absolute inset-0 bg-gradient-to-t from-white/20 to-transparent rounded-full"></div>
            </div>
            {/* Floating particles */}
            <div className="absolute -top-2 -right-2 w-4 h-4 bg-blue-500 rounded-full animate-bounce"></div>
            <div className="absolute -bottom-2 -left-2 w-3 h-3 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0.5s' }}></div>
          </div>

          {/* Enhanced Messaging */}
          <div className="max-w-md mx-auto mb-10">
            <h2 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent mb-4">
              Your cart is waiting
            </h2>
            <p className="text-lg text-slate-600 leading-relaxed">
              Discover rare cards, build your collection, and connect with sellers worldwide. Your trading journey starts here.
            </p>
          </div>
          
          {/* Premium CTA Button */}
          <div className="relative group mb-12">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl blur opacity-25 group-hover:opacity-40 transition-opacity duration-300"></div>
            <Link 
              href="/marketplace" 
              className="relative flex items-center gap-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-8 py-4 rounded-2xl font-bold text-lg shadow-xl transition-all duration-300 hover:scale-105 hover:shadow-2xl"
            >
              <ShoppingBag className="w-6 h-6" />
              <span>Explore Marketplace</span>
              <div className="w-2 h-2 bg-white/30 rounded-full animate-pulse"></div>
            </Link>
          </div>
          
          {/* Enhanced Quick Action Cards */}
          <div className="w-full max-w-2xl grid grid-cols-1 md:grid-cols-2 gap-6">
            <Link href="/marketplace" className="group relative overflow-hidden bg-white/80 backdrop-blur-sm border border-slate-200/50 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
              <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 to-indigo-50/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div className="relative">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                  <ShoppingBag className="w-6 h-6 text-blue-600" />
                </div>
                <h3 className="font-bold text-slate-900 mb-2 group-hover:text-blue-600 transition-colors">Browse Cards</h3>
                <p className="text-slate-600 text-sm leading-relaxed">Discover thousands of trading cards from Pokemon, Magic, Yu-Gi-Oh! and more</p>
                <div className="flex items-center gap-2 mt-4 text-blue-600 font-medium">
                  <span className="text-sm">Start exploring</span>
                  <ArrowLeft className="w-4 h-4 rotate-180 group-hover:translate-x-1 transition-transform duration-200" />
                </div>
              </div>
            </Link>
            
            <Link href="/scanner" className="group relative overflow-hidden bg-white/80 backdrop-blur-sm border border-slate-200/50 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105">
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/50 to-green-50/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div className="relative">
                <div className="w-12 h-12 bg-gradient-to-br from-emerald-100 to-green-100 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                  <CreditCard className="w-6 h-6 text-emerald-600" />
                </div>
                <h3 className="font-bold text-slate-900 mb-2 group-hover:text-emerald-600 transition-colors">Sell Your Cards</h3>
                <p className="text-slate-600 text-sm leading-relaxed">Turn your collection into cash. Scan, list, and sell to collectors worldwide</p>
                <div className="flex items-center gap-2 mt-4 text-emerald-600 font-medium">
                  <span className="text-sm">Start selling</span>
                  <ArrowLeft className="w-4 h-4 rotate-180 group-hover:translate-x-1 transition-transform duration-200" />
                </div>
              </div>
            </Link>
          </div>

          {/* Trust Indicators */}
          <div className="mt-12 grid grid-cols-3 gap-6 max-w-md mx-auto">
            <div className="text-center">
              <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <Shield className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-xs font-medium text-slate-600">Buyer Protection</p>
            </div>
            <div className="text-center">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <Truck className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-xs font-medium text-slate-600">Fast Shipping</p>
            </div>
            <div className="text-center">
              <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <Star className="w-4 h-4 text-purple-600" />
              </div>
              <p className="text-xs font-medium text-slate-600">Verified Sellers</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
      {/* Ultra-Premium Header */}
      <div className="sticky top-0 bg-white/95 backdrop-blur-xl border-b border-slate-200/50 px-6 py-4 z-50 shadow-xl shadow-slate-900/5">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Link href="/" className="p-2.5 -ml-2 rounded-xl hover:bg-slate-100 transition-all duration-200 hover:scale-105 group">
            <ArrowLeft className="w-5 h-5 text-slate-600 group-hover:text-slate-900 transition-colors" />
          </Link>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
                Shopping Cart
              </h1>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                <span className="text-sm font-medium text-emerald-600">Live cart</span>
              </div>
            </div>
            <div className="flex items-center gap-4 mt-1">
              <p className="text-slate-500">
                {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'}
              </p>
              <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
              <div className="flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-blue-600" />
                <span className="text-sm text-blue-600 font-medium">
                  {finalTotal >= 50 ? 'Free shipping included' : `$${(50 - finalTotal).toFixed(2)} for free shipping`}
                </span>
              </div>
            </div>
          </div>
          
          {/* Premium Security Badge */}
          <div className="hidden sm:flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200/50 rounded-xl">
            <Shield className="w-4 h-4 text-emerald-600" />
            <span className="text-sm font-medium text-emerald-900">Bank-grade security</span>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Cart Items Section - Left Column */}
          <div className="lg:col-span-8 space-y-6">
            {/* Advanced Trust Banner */}
            <div className="relative group overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-600/10 via-blue-600/5 to-indigo-600/10 rounded-2xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity duration-500"></div>
              <div className="relative bg-white/90 backdrop-blur-xl border border-slate-200/50 rounded-2xl p-6 shadow-lg">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-600 via-blue-600 to-indigo-600 rounded-t-2xl"></div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-emerald-100 to-green-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <Shield className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-slate-900 mb-1">Protected Purchase Guarantee</h3>
                    <p className="text-slate-600 text-sm">Full buyer protection • Secure checkout • Verified authentic sellers</p>
                  </div>
                  <div className="hidden md:flex items-center gap-6">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-blue-600" />
                      <span className="text-sm font-medium text-blue-900">2-3 day shipping</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Star className="w-4 h-4 text-yellow-500 fill-current" />
                      <span className="text-sm font-medium text-slate-900">4.9/5 rating</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Smart Seller Breakdown */}
            {cart.sellerGroups && cart.sellerGroups.length > 1 && (
              <div className="relative group overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-purple-600/10 rounded-2xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity duration-500"></div>
                <div className="relative bg-white/90 backdrop-blur-xl border border-slate-200/50 rounded-2xl p-6 shadow-lg">
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-t-2xl"></div>
                  
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-xl flex items-center justify-center">
                      <Users className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">Multi-Seller Order</h3>
                      <p className="text-sm text-slate-600">Items from {cart.sellerGroups.length} verified sellers with consolidated shipping</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {cart.sellerGroups.map((group: any, index: number) => (
                      <div key={group.sellerId} className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/50">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-8 h-8 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full flex items-center justify-center">
                            <span className="text-sm font-bold text-purple-700">{group.sellerName.charAt(0)}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-900 truncate">{group.sellerName}</p>
                            <p className="text-xs text-slate-500">{group.items.length} {group.items.length === 1 ? 'item' : 'items'}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-slate-900">${group.subtotal.toFixed(2)}</p>
                            <p className="text-xs text-blue-600">
                              {index === 0 ? 'Base shipping' : 'Consolidated +$2.99'}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 p-3 bg-gradient-to-r from-emerald-50 to-green-50 rounded-xl border border-emerald-200/30">
                    <div className="flex items-center gap-2 mb-1">
                      <Zap className="w-4 h-4 text-emerald-600" />
                      <span className="text-sm font-medium text-emerald-900">Smart Consolidation Savings</span>
                    </div>
                    <p className="text-xs text-emerald-700">
                      Saved ${((cart.sellerGroups.length - 1) * 2.00).toFixed(2)} vs separate shipping from each seller
                    </p>
                  </div>
                </div>
              </div>
            )}



            {/* Seller-Grouped Cart Items */}
            <div className="space-y-8">
              {cart.sellerGroups && cart.sellerGroups.map((sellerGroup: any, groupIndex: number) => (
                <div key={sellerGroup.sellerId} className="relative">
                  {/* Seller Header */}
                  <div className="relative group overflow-hidden mb-4">
                    <div className="absolute inset-0 bg-gradient-to-r from-purple-600/10 via-indigo-600/5 to-blue-600/10 rounded-2xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity duration-500"></div>
                    <div className="relative bg-white/95 backdrop-blur-xl border border-slate-200/50 rounded-2xl p-5 shadow-lg">
                      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 rounded-t-2xl"></div>
                      
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-gradient-to-br from-purple-100 to-pink-100 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
                            <span className="text-lg font-bold text-purple-700">{sellerGroup.sellerName.charAt(0)}</span>
                          </div>
                          <div>
                            <h3 className="text-lg font-bold text-slate-900 mb-1">{sellerGroup.sellerName}</h3>
                            <div className="flex items-center gap-3">
                              <div className="flex items-center gap-1.5">
                                <Star className="w-4 h-4 text-yellow-500 fill-current" />
                                <span className="text-sm font-medium text-slate-600">Verified seller</span>
                              </div>
                              <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
                              <span className="text-sm text-slate-500">
                                {sellerGroup.items.length} {sellerGroup.items.length === 1 ? 'item' : 'items'}
                              </span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <div className="text-lg font-bold text-slate-900">${sellerGroup.subtotal.toFixed(2)}</div>
                          <div className="text-sm text-blue-600 font-medium">
                            {groupIndex === 0 ? 'Base shipping $4.99' : 'Consolidated +$2.99'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Items from this seller */}
                  <div className="space-y-4 ml-6 border-l-2 border-slate-200/50 pl-6">
                    {sellerGroup.items.map((item: any) => (
                      <div key={item.id} className="group relative">
                        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/3 via-indigo-600/2 to-purple-600/3 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                        <div className="relative bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg shadow-slate-900/5 border border-slate-200/50 overflow-hidden group-hover:shadow-xl group-hover:shadow-slate-900/10 transition-all duration-300">
                          <div className="p-6">
                            <div className="flex gap-5">
                              {/* Premium Card Image */}
                              <div className="relative group/image">
                                <div className="w-20 h-28 bg-gradient-to-br from-slate-100 to-slate-200 rounded-xl overflow-hidden border border-slate-200/50 group-hover/image:border-blue-300/50 transition-all duration-300">
                                  {item.cardImage === 'has_image' ? (
                                    <>
                                      <img
                                        src={`/api/cards/${item.cardId}/image`}
                                        alt={item.cardName}
                                        className="w-full h-full object-cover transition-transform duration-300 group-hover/image:scale-105"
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
                                      <div className="absolute inset-0 bg-slate-200 flex items-center justify-center">
                                        <div className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></div>
                                      </div>
                                    </>
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                      <Package className="w-6 h-6 text-slate-400" />
                                    </div>
                                  )}
                                </div>
                                
                                {/* Condition Badge */}
                                <div className="absolute -bottom-1 -left-1 px-2 py-0.5 bg-emerald-500 text-white text-xs font-medium rounded-full shadow-lg">
                                  {item.condition === 'Near Mint' ? 'NM' : 
                                   item.condition === 'Lightly Played' ? 'LP' :
                                   item.condition === 'Moderately Played' ? 'MP' :
                                   item.condition === 'Heavily Played' ? 'HP' :
                                   item.condition === 'Damaged' ? 'DM' : 
                                   item.condition.charAt(0)}
                                </div>
                              </div>

                              {/* Card Details */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between mb-3">
                                  <div className="flex-1 mr-4">
                                    <h4 className="text-lg font-bold text-slate-900 leading-tight mb-2 group-hover:text-blue-600 transition-colors duration-200">
                                      {item.cardName}
                                    </h4>
                                    
                                    <div className="flex items-center gap-3 mb-2">
                                      <div className="px-2 py-1 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/50 rounded-lg">
                                        <span className="text-xs font-medium text-blue-900">{item.game}</span>
                                      </div>
                                      <span className="text-sm text-slate-600">{item.setName}</span>
                                    </div>
                                    
                                    <div className="px-2 py-1 bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200/50 rounded-lg inline-block">
                                      <span className="text-xs font-medium text-emerald-900">{item.condition}</span>
                                    </div>
                                  </div>

                                  {/* Price */}
                                  <div className="text-right">
                                    <div className="p-3 bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl border border-slate-200/50">
                                      <p className="text-lg font-bold text-slate-900">${item.price.toFixed(2)}</p>
                                      {item.quantity > 1 && (
                                        <p className="text-xs text-slate-500">
                                          ${(item.price * item.quantity).toFixed(2)} total
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Quantity Controls & Actions */}
                                <div className="flex items-center justify-between pt-4 border-t border-slate-200/50">
                                  <div className="flex items-center gap-3">
                                    {/* Quantity Selector */}
                                    <div className="flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleUpdateQuantity(item.id, Math.max(1, item.quantity - 1))}
                                        disabled={updateQuantityMutation.isPending || item.quantity <= 1}
                                        className="h-8 w-8 p-0 rounded-none hover:bg-blue-50 hover:text-blue-600 transition-all duration-200 disabled:opacity-50"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </Button>
                                      <div className="w-12 h-8 flex items-center justify-center bg-slate-50 text-sm font-bold text-slate-900 border-x border-slate-200">
                                        {item.quantity}
                                      </div>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                                        disabled={updateQuantityMutation.isPending || item.quantity >= item.availableQuantity}
                                        className="h-8 w-8 p-0 rounded-none hover:bg-blue-50 hover:text-blue-600 transition-all duration-200 disabled:opacity-50"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </Button>
                                    </div>
                                    
                                    {/* Availability */}
                                    <span className="text-xs text-slate-500">
                                      {item.availableQuantity > item.quantity ? 
                                        `${item.availableQuantity - item.quantity} more available` : 
                                        'Last one in stock'}
                                    </span>
                                  </div>

                                  {/* Action Buttons */}
                                  <div className="flex items-center gap-2">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-slate-600 hover:text-blue-600 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-blue-50 transition-all duration-200"
                                    >
                                      <Heart className="w-3 h-3" />
                                      <span className="text-xs font-medium">Save</span>
                                    </Button>
                                    
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => removeItemMutation.mutate(item.id)}
                                      disabled={removeItemMutation.isPending}
                                      className="text-slate-600 hover:text-red-600 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-red-50 transition-all duration-200 disabled:opacity-50"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span className="text-xs font-medium">Remove</span>
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>


          </div>

          {/* Ultra-Premium Order Summary - Right Column */}
          <div className="lg:col-span-4">
            <div className="sticky top-32 space-y-6">
              {/* World-Class Order Summary */}
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-purple-600/10 rounded-3xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity duration-500"></div>
                <div className="relative bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl shadow-slate-900/10 border border-slate-200/50 overflow-hidden">
                  {/* Premium Header */}
                  <div className="relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-slate-50 via-blue-50/30 to-indigo-50/20"></div>
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600"></div>
                    <div className="relative p-6">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center">
                          <ShoppingBag className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h3 className="text-xl font-bold text-slate-900">Order Summary</h3>
                          <p className="text-sm text-slate-600">{cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} ready for checkout</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Enhanced Summary Details */}
                  <div className="p-6 space-y-4">
                    <div className="space-y-4">
                      {/* Subtotal */}
                      <div className="flex justify-between items-center p-3 bg-slate-50/50 rounded-xl">
                        <span className="text-slate-600 font-medium">Subtotal ({cart.itemCount} items)</span>
                        <span className="text-lg font-bold text-slate-900">${subtotal.toFixed(2)}</span>
                      </div>
                      
                      {/* Intelligent Shipping */}
                      <div className="space-y-3">
                        <div className="flex justify-between items-center p-3 bg-emerald-50/50 rounded-xl border border-emerald-200/30">
                          <div className="flex items-center gap-2">
                            <Truck className="w-4 h-4 text-emerald-600" />
                            <span className="text-slate-600 font-medium">Shipping</span>
                          </div>
                          <div className="text-right">
                            <span className="text-emerald-700 font-bold">
                              {cart.shippingDetails?.isFreeShipping ? 'FREE' : `$${shipping.toFixed(2)}`}
                            </span>
                            {!cart.shippingDetails?.isFreeShipping && cart.shippingDetails?.remainingForFreeShipping > 0 && (
                              <p className="text-xs text-slate-500">
                                ${cart.shippingDetails.remainingForFreeShipping.toFixed(2)} more for free shipping
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Smart Shipping Breakdown */}
                        {cart.shippingDetails && !cart.shippingDetails.isFreeShipping && (
                          <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200/30">
                            <div className="flex items-center gap-2 mb-2">
                              <Users className="w-4 h-4 text-blue-600" />
                              <span className="text-sm font-medium text-blue-900">Smart Consolidation</span>
                            </div>
                            <p className="text-xs text-blue-700 mb-2">{cart.shippingDetails.explanation}</p>
                            
                            {cart.shippingDetails.sellerCount > 1 && (
                              <div className="space-y-1 text-xs text-blue-600">
                                <div className="flex justify-between">
                                  <span>Base shipping (1st seller):</span>
                                  <span>$4.99</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Additional sellers ({cart.shippingDetails.sellerCount - 1}):</span>
                                  <span>${((cart.shippingDetails.sellerCount - 1) * 2.99).toFixed(2)}</span>
                                </div>
                                {cart.shippingDetails.hasVolumeDiscount && (
                                  <div className="flex justify-between text-emerald-600">
                                    <span>Volume discount (5+ items):</span>
                                    <span>-15%</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      
                      {/* Tax */}
                      <div className="flex justify-between items-center p-3 bg-slate-50/50 rounded-xl">
                        <span className="text-slate-600 font-medium">Estimated tax (8%)</span>
                        <span className="text-lg font-bold text-slate-900">${tax.toFixed(2)}</span>
                      </div>
                      
                      {/* Total */}
                      <div className="relative overflow-hidden p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl border-2 border-blue-200/50">
                        <div className="flex justify-between items-center">
                          <span className="text-xl font-bold text-slate-900">Total</span>
                          <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                            ${finalTotal.toFixed(2)}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 mt-1">Including all taxes and fees</p>
                        <div className="absolute top-0 right-0 w-20 h-20 bg-blue-500/10 rounded-full -mr-10 -mt-10"></div>
                      </div>
                    </div>
                  </div>

                  {/* Premium Checkout Actions */}
                  <div className="p-6 space-y-6 border-t border-slate-200/50">
                    {/* Main Checkout Button */}
                    <div className="relative group/button">
                      <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl blur opacity-25 group-hover/button:opacity-40 transition-opacity duration-300"></div>
                      <Button
                        onClick={handleCheckout}
                        disabled={isCheckingOut}
                        className="relative w-full h-14 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 text-white text-lg font-bold rounded-2xl shadow-xl transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                      >
                        {isCheckingOut ? (
                          <div className="flex items-center justify-center gap-3">
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                            <span>Processing...</span>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-3">
                            <Shield className="w-6 h-6" />
                            <span>Secure Checkout</span>
                            <div className="w-2 h-2 bg-white/30 rounded-full animate-pulse"></div>
                          </div>
                        )}
                      </Button>
                    </div>

                    {/* Continue Shopping Link */}
                    <div className="text-center">
                      <Link 
                        href="/marketplace" 
                        className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium transition-colors duration-200 group"
                      >
                        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform duration-200" />
                        <span>Continue shopping</span>
                      </Link>
                    </div>

                    {/* Enhanced Trust Indicators */}
                    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-200/50">
                      <div className="text-center group">
                        <div className="w-10 h-10 bg-gradient-to-br from-emerald-100 to-green-100 rounded-xl flex items-center justify-center mx-auto mb-2 group-hover:scale-110 transition-transform duration-200">
                          <Shield className="w-5 h-5 text-emerald-600" />
                        </div>
                        <p className="text-xs font-medium text-slate-700">Secure Payment</p>
                      </div>
                      <div className="text-center group">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-xl flex items-center justify-center mx-auto mb-2 group-hover:scale-110 transition-transform duration-200">
                          <Truck className="w-5 h-5 text-blue-600" />
                        </div>
                        <p className="text-xs font-medium text-slate-700">Fast Delivery</p>
                      </div>
                      <div className="text-center group">
                        <div className="w-10 h-10 bg-gradient-to-br from-purple-100 to-pink-100 rounded-xl flex items-center justify-center mx-auto mb-2 group-hover:scale-110 transition-transform duration-200">
                          <Star className="w-5 h-5 text-purple-600" />
                        </div>
                        <p className="text-xs font-medium text-slate-700">Top Rated</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Additional Promotional Card */}
              <div className="bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200/50 rounded-2xl p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-8 h-8 bg-emerald-600 rounded-full flex items-center justify-center">
                    <Star className="w-4 h-4 text-white fill-current" />
                  </div>
                  <h4 className="font-bold text-emerald-900">Buyer Protection</h4>
                </div>
                <p className="text-sm text-emerald-800 mb-3">
                  Every purchase is protected by our comprehensive buyer guarantee program.
                </p>
                <ul className="space-y-1 text-xs text-emerald-700">
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 bg-emerald-600 rounded-full"></div>
                    <span>Money-back guarantee</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 bg-emerald-600 rounded-full"></div>
                    <span>Verified authentic items</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 bg-emerald-600 rounded-full"></div>
                    <span>Secure dispute resolution</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
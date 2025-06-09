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

  const handleUpdateQuantity = (itemId: number, newQuantity: number) => {
    if (newQuantity < 1) return;
    updateQuantityMutation.mutate({ itemId, quantity: newQuantity });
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
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-center min-h-[400px]">
              <div className="text-center">
                <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-lg text-slate-600">Loading your cart...</p>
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
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-4">
                <Link href="/marketplace">
                  <Button variant="ghost" size="sm" className="gap-2 text-slate-600 hover:text-blue-600">
                    <ArrowLeft className="w-4 h-4" />
                    Continue Shopping
                  </Button>
                </Link>
                <div>
                  <h1 className="text-3xl font-bold text-slate-900">Shopping Cart</h1>
                  <p className="text-slate-600">Your cart is empty</p>
                </div>
              </div>
            </div>

            {/* Empty State */}
            <div className="bg-white rounded-3xl shadow-xl shadow-slate-900/5 border border-slate-200/50 p-12 text-center">
              <ShoppingBag className="w-24 h-24 text-slate-300 mx-auto mb-6" />
              <h2 className="text-2xl font-bold text-slate-900 mb-4">Your cart is empty</h2>
              <p className="text-slate-600 mb-8 max-w-md mx-auto">
                Looks like you haven't added any trading cards to your cart yet. 
                Browse our marketplace to find amazing deals!
              </p>
              <Link href="/marketplace">
                <Button size="lg" className="gap-2">
                  <ShoppingBag className="w-5 h-5" />
                  Browse Marketplace
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/20">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          {/* Enhanced Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 lg:mb-12 gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
              <Link href="/marketplace">
                <Button variant="ghost" size="sm" className="gap-2 sm:gap-3 text-slate-600 hover:text-blue-600 p-2 sm:p-4 rounded-xl sm:rounded-2xl hover:bg-blue-50 transition-all duration-300 self-start">
                  <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-sm sm:text-base">Continue Shopping</span>
                </Button>
              </Link>
              <div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 mb-1 sm:mb-2">Shopping Cart</h1>
                <p className="text-sm sm:text-base lg:text-lg text-slate-600">{cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} ready for checkout</p>
              </div>
            </div>
          </div>

          {/* Main Cart Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Cart Items Section - Left Column */}
            <div className="lg:col-span-8 space-y-6">
              {/* Advanced Trust Banner */}
              <div className="relative group overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-emerald-600/10 via-blue-600/5 to-indigo-600/10 rounded-xl sm:rounded-2xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity duration-500"></div>
                <div className="relative bg-white/90 backdrop-blur-xl border border-slate-200/50 rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-lg">
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-600 via-blue-600 to-indigo-600 rounded-t-xl sm:rounded-t-2xl"></div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-emerald-100 to-green-100 rounded-lg sm:rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shrink-0">
                      <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-slate-900 mb-1 text-sm sm:text-base">Protected Purchase Guarantee</h3>
                      <p className="text-slate-600 text-xs sm:text-sm">Full buyer protection • Secure checkout • Verified authentic sellers</p>
                    </div>
                    <div className="flex sm:hidden items-center gap-4 mt-2">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-blue-600" />
                        <span className="text-xs font-medium text-blue-900">2-3 day shipping</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Star className="w-3 h-3 text-yellow-500 fill-current" />
                        <span className="text-xs font-medium text-slate-900">4.9/5 rating</span>
                      </div>
                    </div>
                    <div className="hidden sm:flex items-center gap-6">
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
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-purple-600/10 rounded-xl sm:rounded-2xl blur-xl opacity-50 group-hover:opacity-75 transition-opacity duration-500"></div>
                  <div className="relative bg-white/90 backdrop-blur-xl border border-slate-200/50 rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-lg">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-t-xl sm:rounded-t-2xl"></div>
                    
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
                      <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm sm:text-base">Multi-Seller Order</h3>
                        <p className="text-xs sm:text-sm text-slate-600">Items from {cart.sellerGroups.length} verified sellers with consolidated shipping</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {cart.sellerGroups.map((group: any, index: number) => (
                        <div key={group.sellerId} className="p-3 bg-slate-50/80 rounded-lg sm:rounded-xl border border-slate-200/50">
                          <div className="flex items-center gap-2 sm:gap-3">
                            <div className="w-6 h-6 sm:w-8 sm:h-8 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full flex items-center justify-center shrink-0">
                              <span className="text-xs sm:text-sm font-bold text-purple-700">{group.sellerName.charAt(0)}</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-slate-900 truncate text-xs sm:text-sm">{group.sellerName}</p>
                              <p className="text-xs text-slate-500">{group.items.length} {group.items.length === 1 ? 'item' : 'items'}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs sm:text-sm font-bold text-slate-900">${group.subtotal.toFixed(2)}</p>
                              <p className="text-xs text-blue-600">
                                {index === 0 ? 'Base shipping' : 'Consolidated +$2.99'}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 p-3 bg-gradient-to-r from-emerald-50 to-green-50 rounded-lg sm:rounded-xl border border-emerald-200/30">
                      <div className="flex items-center gap-2 mb-1">
                        <Zap className="w-3 h-3 sm:w-4 sm:h-4 text-emerald-600" />
                        <span className="text-xs sm:text-sm font-medium text-emerald-900">Smart Consolidation Savings</span>
                      </div>
                      <p className="text-xs text-emerald-700">
                        Saved ${((cart.sellerGroups.length - 1) * 2.00).toFixed(2)} vs separate shipping from each seller
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Enhanced Seller-Grouped Cart Items */}
              <div className="space-y-6 sm:space-y-8 lg:space-y-10">
                {cart.sellerGroups && cart.sellerGroups.map((sellerGroup: any, groupIndex: number) => (
                  <div key={sellerGroup.sellerId} className="relative group/seller">
                    {/* Enhanced Background Effects */}
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-600/5 via-indigo-600/3 to-purple-600/5 rounded-2xl sm:rounded-3xl blur-2xl opacity-60 group-hover/seller:opacity-80 transition-all duration-700"></div>
                    
                    {/* Seller Container */}
                    <div className="relative bg-white/95 backdrop-blur-xl border border-slate-200/60 sm:border-2 rounded-2xl sm:rounded-3xl shadow-xl sm:shadow-2xl shadow-slate-900/5 overflow-hidden group-hover/seller:shadow-2xl sm:group-hover/seller:shadow-3xl group-hover/seller:shadow-slate-900/10 transition-all duration-500">
                      {/* Dynamic Top Border */}
                      <div className="absolute top-0 left-0 w-full h-1 sm:h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 transform scale-x-100 group-hover/seller:scale-x-105 transition-transform duration-500 origin-left"></div>
                      
                      {/* Seller Header */}
                      <div className="relative p-4 sm:p-6 lg:p-8 bg-gradient-to-r from-slate-50/80 via-white/90 to-slate-50/80 border-b border-slate-200/50">
                        {/* Seller Info */}
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4 sm:mb-6">
                          <div className="flex items-center gap-3 sm:gap-5">
                            {/* Enhanced Avatar */}
                            <div className="relative shrink-0">
                              <div className="w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16 bg-gradient-to-br from-blue-100 via-indigo-100 to-purple-100 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-lg sm:shadow-xl shadow-blue-900/20 group-hover/seller:scale-110 group-hover/seller:shadow-2xl group-hover/seller:shadow-blue-900/30 transition-all duration-500">
                                <span className="text-lg sm:text-xl lg:text-2xl font-bold text-blue-700">{sellerGroup.sellerName.charAt(0)}</span>
                              </div>
                              {/* Online Status Indicator */}
                              <div className="absolute -bottom-0.5 -right-0.5 sm:-bottom-1 sm:-right-1 w-4 h-4 sm:w-5 sm:h-5 bg-emerald-500 border-2 border-white rounded-full shadow-lg flex items-center justify-center">
                                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-white rounded-full animate-pulse"></div>
                              </div>
                            </div>
                            
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-1 sm:mb-2">
                                <h3 className="text-lg sm:text-xl lg:text-2xl font-bold text-slate-900 group-hover/seller:text-blue-600 transition-colors duration-300 truncate">{sellerGroup.sellerName}</h3>
                                <div className="px-2 sm:px-3 py-0.5 sm:py-1 bg-gradient-to-r from-emerald-100 to-green-100 border border-emerald-300/50 rounded-full self-start">
                                  <span className="text-xs font-bold text-emerald-700 uppercase tracking-wide">Verified</span>
                                </div>
                              </div>
                              
                              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-xs sm:text-sm">
                                <div className="flex items-center gap-1 sm:gap-2">
                                  <Star className="w-3 h-3 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-yellow-500 fill-current" />
                                  <span className="font-semibold text-slate-700">4.9 rating</span>
                                  <span className="text-slate-500 hidden sm:inline">(2,847 reviews)</span>
                                </div>
                                <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 bg-slate-300 rounded-full hidden sm:block"></div>
                                <span className="font-medium text-slate-600">
                                  {sellerGroup.items.length} {sellerGroup.items.length === 1 ? 'item' : 'items'} in cart
                                </span>
                              </div>
                            </div>
                          </div>
                          
                          {/* Enhanced Pricing Summary */}
                          <div className="text-left sm:text-right">
                            <div className="p-3 sm:p-4 bg-gradient-to-br from-slate-50 to-white border border-slate-200/50 rounded-xl sm:rounded-2xl shadow-lg">
                              <div className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">${sellerGroup.subtotal.toFixed(2)}</div>
                              <div className="flex items-center gap-1 sm:gap-2 sm:justify-end mb-1 sm:mb-2">
                                <Truck className="w-3 h-3 sm:w-4 sm:h-4 text-blue-600" />
                                <span className="text-xs sm:text-sm font-semibold text-blue-600">
                                  {groupIndex === 0 ? 'Base shipping $4.99' : 'Consolidated +$2.99'}
                                </span>
                              </div>
                              {groupIndex > 0 && (
                                <div className="text-xs text-emerald-600 font-medium">
                                  Saved $2.00 vs separate shipping
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Seller Stats Bar */}
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 p-3 sm:p-4 bg-gradient-to-r from-blue-50/80 via-indigo-50/60 to-purple-50/80 rounded-xl sm:rounded-2xl border border-blue-200/30">
                          <div className="flex flex-wrap items-center gap-3 sm:gap-6">
                            <div className="flex items-center gap-1 sm:gap-2">
                              <Clock className="w-3 h-3 sm:w-4 sm:h-4 text-blue-600" />
                              <span className="text-xs sm:text-sm font-medium text-blue-900">Ships in 1-2 days</span>
                            </div>
                            <div className="flex items-center gap-1 sm:gap-2">
                              <Shield className="w-3 h-3 sm:w-4 sm:h-4 text-emerald-600" />
                              <span className="text-xs sm:text-sm font-medium text-emerald-900">Buyer protection</span>
                            </div>
                            <div className="flex items-center gap-1 sm:gap-2">
                              <Package className="w-3 h-3 sm:w-4 sm:h-4 text-indigo-600" />
                              <span className="text-xs sm:text-sm font-medium text-indigo-900">Secure packaging</span>
                            </div>
                          </div>
                          
                          <div className="px-2 sm:px-3 py-1 sm:py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold rounded-full shadow-lg self-start sm:self-auto">
                            {groupIndex === 0 ? 'PRIMARY SELLER' : `SELLER ${groupIndex + 1}`}
                          </div>
                        </div>
                      </div>

                      {/* Items Container */}
                      <div className="relative p-3 sm:p-4 lg:p-6">
                        {/* Connection Line */}
                        <div className="absolute left-6 sm:left-8 lg:left-12 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-300 via-indigo-300 to-purple-300 opacity-30 hidden sm:block"></div>
                        
                        {/* Items Grid */}
                        <div className="space-y-4 sm:space-y-6">
                          {sellerGroup.items.map((item: any, itemIndex: number) => (
                            <div key={item.id} className="group/item relative">
                              {/* Connection Node */}
                              <div className="absolute left-4 sm:left-6 lg:left-8 top-6 sm:top-8 w-3 h-3 sm:w-4 sm:h-4 bg-gradient-to-r from-blue-400 to-indigo-400 rounded-full shadow-lg border-2 border-white z-10 group-hover/item:scale-125 group-hover/item:shadow-xl transition-all duration-300 hidden sm:block">
                                <div className="absolute inset-1 bg-white rounded-full animate-pulse"></div>
                              </div>
                              
                              {/* Enhanced Item Card */}
                              <div className="relative sm:ml-12 lg:ml-16">
                                <div className="absolute inset-0 bg-gradient-to-br from-blue-600/4 via-indigo-600/3 to-purple-600/4 rounded-xl sm:rounded-2xl blur-xl opacity-0 group-hover/item:opacity-100 transition-all duration-500 transform group-hover/item:scale-105"></div>
                                <div className="relative bg-white/95 backdrop-blur-xl rounded-xl sm:rounded-2xl shadow-lg sm:shadow-xl shadow-slate-900/8 border border-slate-200/60 overflow-hidden group-hover/item:shadow-xl sm:group-hover/item:shadow-2xl group-hover/item:shadow-slate-900/15 group-hover/item:border-blue-300/50 transition-all duration-500">
                                  {/* Item Priority Badge */}
                                  <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                                    <div className="px-2 py-0.5 sm:py-1 bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-xs font-bold rounded-full shadow-lg">
                                      #{itemIndex + 1}
                                    </div>
                                  </div>

                                  <div className="p-4 sm:p-5 lg:p-7">
                                    <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
                                      {/* Enhanced Card Image */}
                                      <div className="relative group/image shrink-0 self-start sm:self-auto">
                                        <div className="w-20 h-28 sm:w-24 sm:h-32 bg-gradient-to-br from-slate-100 to-slate-200 rounded-lg sm:rounded-xl overflow-hidden border border-slate-200/50 sm:border-2 group-hover/image:border-blue-300/60 group-hover/item:border-indigo-400/60 transition-all duration-500 shadow-md sm:shadow-lg group-hover/image:shadow-xl">
                                          {item.cardImage === 'has_image' ? (
                                            <>
                                              <img
                                                src={`/api/cards/${item.cardId}/image`}
                                                alt={item.cardName}
                                                className="w-full h-full object-cover transition-transform duration-500 group-hover/image:scale-110"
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
                                                <div className="w-4 h-4 sm:w-5 sm:h-5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin"></div>
                                              </div>
                                            </>
                                          ) : (
                                            <div className="w-full h-full flex items-center justify-center">
                                              <Package className="w-6 h-6 sm:w-8 sm:h-8 text-slate-400" />
                                            </div>
                                          )}
                                        </div>
                                        
                                        {/* Enhanced Condition Badge */}
                                        <div className="absolute -bottom-1 -left-1 sm:-bottom-2 sm:-left-2 px-2 py-0.5 sm:px-3 sm:py-1 bg-gradient-to-r from-emerald-500 to-green-500 text-white text-xs font-bold rounded-full shadow-lg sm:shadow-xl border border-white sm:border-2">
                                          {item.condition === 'Near Mint' ? 'NM' : 
                                           item.condition === 'Lightly Played' ? 'LP' :
                                           item.condition === 'Moderately Played' ? 'MP' :
                                           item.condition === 'Heavily Played' ? 'HP' :
                                           item.condition === 'Damaged' ? 'DM' : 
                                           item.condition.charAt(0)}
                                        </div>

                                        {/* Quantity Badge */}
                                        {item.quantity > 1 && (
                                          <div className="absolute -top-1 -right-1 sm:-top-2 sm:-right-2 w-6 h-6 sm:w-7 sm:h-7 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold rounded-full flex items-center justify-center shadow-lg sm:shadow-xl border border-white sm:border-2">
                                            {item.quantity}
                                          </div>
                                        )}
                                      </div>

                                      {/* Enhanced Card Details */}
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between mb-4">
                                          <div className="flex-1 mr-6">
                                            <h4 className="text-xl font-bold text-slate-900 leading-tight mb-3 group-hover/item:text-blue-600 transition-colors duration-300">
                                              {item.cardName}
                                            </h4>
                                            
                                            <div className="flex items-center gap-3 mb-3">
                                              <div className="px-3 py-1.5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/50 rounded-xl shadow-sm">
                                                <span className="text-sm font-semibold text-blue-900">{item.game}</span>
                                              </div>
                                              <div className="flex items-center gap-2">
                                                <div className="w-2 h-2 bg-slate-300 rounded-full"></div>
                                                <span className="text-sm text-slate-600 font-medium">{item.setName}</span>
                                              </div>
                                            </div>
                                            
                                            <div className="px-3 py-1.5 bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200/50 rounded-xl inline-block shadow-sm mb-4">
                                              <span className="text-sm font-semibold text-emerald-900">{item.condition}</span>
                                            </div>

                                            {/* Item Status Indicators */}
                                            <div className="flex items-center gap-4">
                                              <div className="flex items-center gap-2">
                                                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                                                <span className="text-xs text-slate-600 font-medium">
                                                  {item.availableQuantity > item.quantity ? 
                                                    `${item.availableQuantity - item.quantity} more available` : 
                                                    'Last one in stock'}
                                                </span>
                                              </div>
                                            </div>
                                          </div>

                                          {/* Enhanced Price Display */}
                                          <div className="text-right">
                                            <div className="p-4 bg-gradient-to-br from-slate-50 to-white border-2 border-slate-200/50 rounded-xl shadow-lg group-hover/item:shadow-xl transition-all duration-300">
                                              <p className="text-xl font-bold text-slate-900 mb-1">${item.price.toFixed(2)}</p>
                                              {item.quantity > 1 && (
                                                <p className="text-sm text-slate-500 font-medium">
                                                  ${(item.price * item.quantity).toFixed(2)} total
                                                </p>
                                              )}
                                            </div>
                                          </div>
                                        </div>

                                        {/* Enhanced Controls */}
                                        <div className="flex items-center justify-between pt-6 border-t border-slate-200/50">
                                          <div className="flex items-center gap-4">
                                            {/* Enhanced Quantity Selector */}
                                            <div className="flex items-center bg-white border-2 border-slate-200/60 rounded-xl overflow-hidden shadow-lg group-hover/item:border-blue-300/60 transition-all duration-300">
                                              <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleUpdateQuantity(item.id, Math.max(1, item.quantity - 1))}
                                                disabled={updateQuantityMutation.isPending || item.quantity <= 1}
                                                className="h-10 w-10 p-0 rounded-none hover:bg-blue-50 hover:text-blue-600 transition-all duration-200 disabled:opacity-50"
                                              >
                                                <Minus className="w-4 h-4" />
                                              </Button>
                                              <div className="w-16 h-10 flex items-center justify-center bg-slate-50 text-sm font-bold text-slate-900 border-x-2 border-slate-200/60">
                                                {item.quantity}
                                              </div>
                                              <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                                                disabled={updateQuantityMutation.isPending || item.quantity >= item.availableQuantity}
                                                className="h-10 w-10 p-0 rounded-none hover:bg-blue-50 hover:text-blue-600 transition-all duration-200 disabled:opacity-50"
                                              >
                                                <Plus className="w-4 h-4" />
                                              </Button>
                                            </div>
                                          </div>

                                          {/* Enhanced Action Buttons */}
                                          <div className="flex items-center gap-3">
                                            <Button
                                              variant="ghost"
                                              size="sm"
                                              className="text-slate-600 hover:text-blue-600 flex items-center gap-2 px-4 py-2 rounded-xl hover:bg-blue-50 transition-all duration-300 border border-transparent hover:border-blue-200"
                                            >
                                              <Heart className="w-4 h-4" />
                                              <span className="text-sm font-medium">Save</span>
                                            </Button>
                                            
                                            <Button
                                              variant="ghost"
                                              size="sm"
                                              onClick={() => removeItemMutation.mutate(item.id)}
                                              disabled={removeItemMutation.isPending}
                                              className="text-slate-600 hover:text-red-600 flex items-center gap-2 px-4 py-2 rounded-xl hover:bg-red-50 transition-all duration-300 disabled:opacity-50 border border-transparent hover:border-red-200"
                                            >
                                              <Trash2 className="w-4 h-4" />
                                              <span className="text-sm font-medium">Remove</span>
                                            </Button>
                                          </div>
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
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Order Summary - Right Column */}
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-6">
                <div className="relative group overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-600/10 via-indigo-600/5 to-purple-600/10 rounded-2xl sm:rounded-3xl blur-xl opacity-60 group-hover:opacity-80 transition-opacity duration-500"></div>
                  <div className="relative bg-white/95 backdrop-blur-xl border border-slate-200/50 sm:border-2 rounded-2xl sm:rounded-3xl shadow-xl sm:shadow-2xl shadow-slate-900/10 overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 sm:h-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600"></div>
                    
                    <div className="p-4 sm:p-6 lg:p-8">
                      {/* Header */}
                      <div className="flex items-center gap-3 mb-8">
                        <div className="w-12 h-12 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-xl flex items-center justify-center shadow-lg">
                          <CreditCard className="w-6 h-6 text-blue-600" />
                        </div>
                        <div>
                          <h3 className="text-2xl font-bold text-slate-900">Order Summary</h3>
                          <p className="text-sm text-slate-600">{cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} ready for checkout</p>
                        </div>
                      </div>

                      {/* Summary Items */}
                      <div className="space-y-4 mb-8">
                        {/* Subtotal */}
                        <div className="flex justify-between items-center py-3 border-b border-slate-200/50">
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
                          <span className="text-slate-900 font-semibold">${tax.toFixed(2)}</span>
                        </div>
                      </div>

                      {/* Total */}
                      <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl border border-blue-200/30 mb-8">
                        <div className="flex justify-between items-center">
                          <span className="text-lg font-semibold text-slate-900">Total</span>
                          <div className="text-right">
                            <div className="text-2xl font-bold text-slate-900">
                              ${finalTotal.toFixed(2)}
                            </div>
                            <div className="text-xs text-slate-500">USD</div>
                          </div>
                        </div>
                      </div>

                      {/* Enhanced Checkout Button */}
                      <Button 
                        size="lg" 
                        className="w-full h-14 text-lg font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-xl shadow-blue-600/25 hover:shadow-2xl hover:shadow-blue-600/40 transform hover:scale-[1.02] transition-all duration-300 gap-3"
                        onClick={handleCheckout}
                        disabled={isCheckingOut}
                      >
                        {isCheckingOut ? (
                          <>
                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            Processing...
                          </>
                        ) : (
                          <>
                            <CreditCard className="w-5 h-5" />
                            Proceed to Checkout
                          </>
                        )}
                      </Button>

                      {/* Trust Indicators */}
                      <div className="mt-6 flex items-center justify-center gap-4 text-xs text-slate-500">
                        <div className="flex items-center gap-1">
                          <Shield className="w-3 h-3" />
                          <span>Secure</span>
                        </div>
                        <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
                        <div className="flex items-center gap-1">
                          <Star className="w-3 h-3 fill-current text-yellow-500" />
                          <span>Trusted</span>
                        </div>
                        <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>Fast shipping</span>
                        </div>
                      </div>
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
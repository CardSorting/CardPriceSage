import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft, Heart, Shield, Truck, CreditCard, Star, Clock, Info, ChevronDown, X } from "lucide-react";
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
  total: number;
  itemCount: number;
}

export default function Cart() {
  const { toast } = useToast();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [showOrderSummary, setShowOrderSummary] = useState(false);
  const [savedItems, setSavedItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('savedForLater');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const { data: cart, isLoading } = useQuery<CartSummary>({
    queryKey: ["/api/cart"],
  });

  // Persist saved items to localStorage
  useEffect(() => {
    localStorage.setItem('savedForLater', JSON.stringify(savedItems));
  }, [savedItems]);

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

  const handleSaveForLater = (item: CartItem) => {
    // Move item from cart to saved items
    setSavedItems(prev => [...prev, item]);
    removeItemMutation.mutate(item.id);
    toast({
      title: "Saved for later",
      description: "Item moved to saved for later section",
    });
  };

  const moveToCartMutation = useMutation({
    mutationFn: async ({ cardId, quantity }: { cardId: number; quantity: number }) => {
      return apiRequest("POST", "/api/cart", { cardId, quantity });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart"] });
      toast({
        title: "Moved to cart",
        description: "Item moved back to your cart",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to move item to cart",
        variant: "destructive",
      });
    }
  });

  const handleMoveToCart = (savedItem: CartItem) => {
    // Move item from saved back to cart
    setSavedItems(prev => prev.filter(item => item.id !== savedItem.id));
    moveToCartMutation.mutate({ cardId: savedItem.cardId, quantity: savedItem.quantity });
  };

  const handleRemoveSavedItem = (savedItemId: number) => {
    setSavedItems(prev => prev.filter(item => item.id !== savedItemId));
    toast({
      title: "Item removed",
      description: "Item removed from saved for later",
    });
  };

  const handleCheckout = () => {
    setIsCheckingOut(true);
    // Redirect to checkout flow
    window.location.href = '/checkout';
  };

  const subtotal = cart?.total || 0;
  const tax = subtotal * 0.08;
  const finalTotal = subtotal + tax;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Mobile Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 z-10">
          <Link href="/" className="p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-lg font-semibold">Cart</h1>
        </div>
        
        <div className="p-4 space-y-4">
          <div className="animate-pulse space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl p-4 shadow-sm">
                <div className="flex gap-3">
                  <div className="w-16 h-20 bg-gray-200 rounded-lg"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!cart || (cart.items.length === 0 && savedItems.length === 0)) {
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Mobile Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 z-10">
          <Link href="/" className="p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-lg font-semibold">Cart</h1>
        </div>

        {/* Empty State */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-6">
            <ShoppingBag className="w-12 h-12 text-gray-400" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Your cart is empty</h2>
          <p className="text-gray-500 mb-8 max-w-sm">Browse our collection of trading cards and add your favorites to get started.</p>
          
          <Link 
            href="/" 
            className="w-full max-w-sm bg-black text-white text-center py-4 px-6 rounded-xl font-medium hover:bg-gray-900 transition-colors"
          >
            Start Shopping
          </Link>
          
          {/* Quick Links */}
          <div className="mt-8 w-full max-w-sm space-y-3">
            <Link href="/games" className="block w-full p-4 bg-white rounded-xl border border-gray-200 hover:border-gray-300 transition-colors">
              <div className="flex items-center justify-between">
                <span className="font-medium text-gray-900">Browse by Game</span>
                <ArrowLeft className="w-4 h-4 text-gray-400 rotate-180" />
              </div>
              <p className="text-sm text-gray-500 mt-1">Pokémon, Magic, Yu-Gi-Oh! & more</p>
            </Link>
            
            <Link href="/scanner" className="block w-full p-4 bg-white rounded-xl border border-gray-200 hover:border-gray-300 transition-colors">
              <div className="flex items-center justify-between">
                <span className="font-medium text-gray-900">Sell Your Cards</span>
                <ArrowLeft className="w-4 h-4 text-gray-400 rotate-180" />
              </div>
              <p className="text-sm text-gray-500 mt-1">Scan & list cards for sale</p>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Enhanced Mobile Header */}
      <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 z-50 shadow-sm">
        <Link href="/" className="p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-lg font-semibold text-gray-900">Shopping Cart</h1>
          <p className="text-sm text-gray-500">
            {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} in cart
            {savedItems.length > 0 && ` • ${savedItems.length} saved for later`} • Free shipping over $50
          </p>
        </div>
        <Badge variant="secondary" className="bg-green-100 text-green-800 border-green-200">
          <Shield className="w-3 h-3 mr-1" />
          Secure
        </Badge>
      </div>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto lg:px-8">
        <div className="lg:grid lg:grid-cols-12 lg:gap-8 lg:pt-8">
          
          {/* Cart Items Section - Left Column */}
          <div className="lg:col-span-8">
            {/* Trust Banner */}
            <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-xl mx-4 lg:mx-0 mt-4 lg:mt-0 mb-6 p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                  <Shield className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">Protected Purchase</h3>
                  <p className="text-sm text-gray-600">Buyer protection • Secure checkout • Verified sellers</p>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-600">Ships in 2-3 days</span>
                </div>
              </div>
            </div>



            {/* Cart Items */}
            <div className="space-y-4 px-4 lg:px-0">
              {cart.items.length === 0 ? (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <ShoppingBag className="w-8 h-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Your cart is empty</h3>
                  <p className="text-gray-500 mb-4">Add items to your cart to continue shopping</p>
                  <Link 
                    href="/" 
                    className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors"
                  >
                    Continue Shopping
                  </Link>
                </div>
              ) : (
                cart.items.map((item) => (
                <div key={item.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
                  <div className="p-6">
                    <div className="flex gap-4">
                      {/* Enhanced Card Image */}
                      <div className="relative">
                        <div className="w-20 h-28 bg-gradient-to-br from-blue-50 to-indigo-100 rounded-xl flex-shrink-0 flex items-center justify-center border-2 border-gray-200 overflow-hidden">
                          {item.cardImage ? (
                            <img
                              src={`/api/cards/${item.cardId}/image`}
                              alt={item.cardName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-3xl">🃏</span>
                          )}
                        </div>
                        {item.quantity > 1 && (
                          <Badge className="absolute -top-2 -right-2 bg-blue-600 text-white text-xs px-2 py-1">
                            {item.quantity}
                          </Badge>
                        )}
                      </div>

                      {/* Enhanced Card Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1 mr-4">
                            <h3 className="font-semibold text-gray-900 text-base leading-tight mb-2">{item.cardName}</h3>
                            <div className="flex items-center gap-2 mb-2">
                              <Badge variant="outline" className="text-xs">{item.game}</Badge>
                              <span className="text-sm text-gray-500">{item.setName}</span>
                            </div>
                            <div className="flex items-center gap-2 mb-3">
                              <Badge variant="secondary" className="text-xs">{item.condition}</Badge>
                              <div className="flex items-center gap-1">
                                <Star className="w-3 h-3 text-yellow-400 fill-current" />
                                <span className="text-xs text-gray-500">Verified seller</span>
                              </div>
                            </div>
                            <p className="text-sm text-gray-600 flex items-center gap-1">
                              <span>Sold by</span>
                              <span className="font-medium text-gray-900">{item.sellerName}</span>
                            </p>
                          </div>

                          {/* Price & Remove */}
                          <div className="text-right">
                            <div className="mb-2">
                              <p className="text-xl font-bold text-gray-900">${item.price.toFixed(2)}</p>
                              {item.quantity > 1 && (
                                <p className="text-sm text-gray-500">${(item.price * item.quantity).toFixed(2)} total</p>
                              )}
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeItemMutation.mutate(item.id)}
                              disabled={removeItemMutation.isPending}
                              className="text-gray-400 hover:text-red-500 p-2"
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>

                        {/* Enhanced Quantity Controls & Actions */}
                        <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                          <div className="flex items-center gap-3">
                            <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleUpdateQuantity(item.id, Math.max(1, item.quantity - 1))}
                                disabled={updateQuantityMutation.isPending || item.quantity <= 1}
                                className="h-8 w-8 p-0 rounded-none hover:bg-gray-100"
                              >
                                <Minus className="w-3 h-3" />
                              </Button>
                              <div className="w-12 h-8 flex items-center justify-center bg-gray-50 text-sm font-medium">
                                {item.quantity}
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                                disabled={updateQuantityMutation.isPending || item.quantity >= item.availableQuantity}
                                className="h-8 w-8 p-0 rounded-none hover:bg-gray-100"
                              >
                                <Plus className="w-3 h-3" />
                              </Button>
                            </div>
                            <span className="text-sm text-gray-500">
                              Qty ({item.availableQuantity} available)
                            </span>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSaveForLater(item)}
                              className="text-gray-600 hover:text-red-500 flex items-center gap-1"
                            >
                              <Heart className="w-4 h-4" />
                              <span className="text-sm">Save for later</span>
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                ))
              )}
            </div>

            {/* Saved for Later Section */}
            {savedItems.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 mt-8">
                <h3 className="text-lg font-bold text-gray-900 mb-4 pb-2 border-b border-gray-200">
                  Saved for later ({savedItems.length} item{savedItems.length > 1 ? 's' : ''})
                </h3>
                <div className="space-y-4">
                  {savedItems.map((item) => (
                    <div key={`saved-${item.id}`} className="flex items-center gap-4 p-4 border border-gray-100 rounded-xl">
                      {/* Card Image */}
                      <div className="w-16 h-20 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <div className="text-gray-400 text-xs text-center">
                          {item.cardImage ? "IMG" : "No Image"}
                        </div>
                      </div>

                      {/* Item Details */}
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-900 truncate">{item.cardName}</h4>
                        <p className="text-sm text-gray-600">{item.setName} • {item.game}</p>
                        <p className="text-sm text-gray-500">Condition: {item.condition}</p>
                        <p className="text-sm text-gray-600">Sold by {item.sellerName}</p>
                        <p className="font-bold text-lg text-gray-900">${item.price.toFixed(2)}</p>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-col gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleMoveToCart(item)}
                          disabled={moveToCartMutation.isPending}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
                        >
                          Move to cart
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveSavedItem(item.id)}
                          className="text-gray-600 hover:text-red-500 px-4 py-2"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

          {/* Order Summary - Right Column */}
          <div className="lg:col-span-4 mt-8 lg:mt-0">
            <div className="sticky top-24 space-y-6">
              {/* Mobile Order Summary Toggle */}
              <div className="lg:hidden px-4">
                <Button
                  variant="outline"
                  onClick={() => setShowOrderSummary(!showOrderSummary)}
                  className="w-full flex items-center justify-between p-4 h-auto"
                >
                  <span className="font-medium">Order Summary</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">${finalTotal.toFixed(2)}</span>
                    <ChevronDown className={`w-4 h-4 transition-transform ${showOrderSummary ? 'rotate-180' : ''}`} />
                  </div>
                </Button>
              </div>

              {/* Order Summary Content */}
              <div className={`lg:block ${showOrderSummary ? 'block' : 'hidden'} px-4 lg:px-0`}>
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="p-6 border-b border-gray-100">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h3>
                    
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Subtotal ({cart.itemCount} items)</span>
                        <span className="font-medium">${subtotal.toFixed(2)}</span>
                      </div>
                      
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Shipping</span>
                        <span className="text-green-600 font-medium">Free</span>
                      </div>
                      
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Estimated tax</span>
                        <span className="font-medium">${tax.toFixed(2)}</span>
                      </div>
                      
                      <div className="pt-3 border-t border-gray-200">
                        <div className="flex justify-between">
                          <span className="text-lg font-semibold text-gray-900">Total</span>
                          <span className="text-lg font-bold text-gray-900">${finalTotal.toFixed(2)}</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">Including tax and shipping</p>
                      </div>
                    </div>
                  </div>

                  {/* Checkout Actions */}
                  <div className="p-6 space-y-4">
                    <Button
                      onClick={handleCheckout}
                      disabled={isCheckingOut}
                      className="w-full bg-black hover:bg-gray-900 text-white py-3 text-base font-medium rounded-lg transition-colors"
                      size="lg"
                    >
                      {isCheckingOut ? (
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          Processing...
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <CreditCard className="w-5 h-5" />
                          Secure Checkout
                        </div>
                      )}
                    </Button>

                    <div className="text-center">
                      <Link href="/" className="text-sm text-blue-600 hover:text-blue-700 font-medium">
                        Continue shopping
                      </Link>
                    </div>

                    {/* Trust Badges */}
                    <div className="grid grid-cols-3 gap-4 pt-4 border-t border-gray-100">
                      <div className="text-center">
                        <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-2">
                          <Shield className="w-4 h-4 text-green-600" />
                        </div>
                        <p className="text-xs text-gray-600">Secure Payment</p>
                      </div>
                      <div className="text-center">
                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2">
                          <Truck className="w-4 h-4 text-blue-600" />
                        </div>
                        <p className="text-xs text-gray-600">Free Shipping</p>
                      </div>
                      <div className="text-center">
                        <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-2">
                          <Heart className="w-4 h-4 text-purple-600" />
                        </div>
                        <p className="text-xs text-gray-600">Protected</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Additional Info */}
                <div className="bg-blue-50 rounded-xl border border-blue-200 p-4 mt-4">
                  <div className="flex items-start gap-3">
                    <Info className="w-5 h-5 text-blue-600 mt-0.5" />
                    <div>
                      <h4 className="font-medium text-blue-900 mb-1">Need help?</h4>
                      <p className="text-sm text-blue-700">Our support team is available 24/7 to assist with your purchase.</p>
                      <Button variant="link" className="text-blue-600 hover:text-blue-700 p-0 h-auto mt-2 text-sm">
                        Contact support →
                      </Button>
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
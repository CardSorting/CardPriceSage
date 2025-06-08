import { useQuery, useMutation } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft, Heart, Shield, Truck, CreditCard } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface CartItem {
  id: number;
  cardId: number;
  cardName: string;
  setName: string;
  game: string;
  condition: string;
  price: number;
  quantity: number;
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
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update item quantity",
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

  if (!cart || cart.items.length === 0) {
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
      {/* Mobile Header */}
      <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 z-10">
        <Link href="/" className="p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="text-lg font-semibold">Cart</h1>
        <span className="text-sm text-gray-500 ml-auto">({cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'})</span>
      </div>

      {/* Main Content */}
      <div className="pb-32">
        {/* Trust Signals */}
        <div className="bg-green-50 border-b border-green-100 px-4 py-3">
          <div className="flex items-center gap-2 text-green-700">
            <Shield className="w-4 h-4" />
            <span className="text-sm font-medium">Secure checkout • Buyer protection included</span>
          </div>
        </div>

        {/* Cart Items */}
        <div className="p-4 space-y-3">
          {cart.items.map((item) => (
            <div key={item.id} className="bg-white rounded-xl shadow-sm border border-gray-100">
              <div className="p-4">
                <div className="flex gap-3">
                  {/* Card Image */}
                  <div className="w-16 h-20 bg-gradient-to-br from-blue-50 to-indigo-100 rounded-lg flex-shrink-0 flex items-center justify-center border border-gray-200">
                    {item.cardImage ? (
                      <img
                        src={`/api/cards/${item.cardId}/image`}
                        alt={item.cardName}
                        className="w-full h-full object-cover rounded-lg"
                      />
                    ) : (
                      <span className="text-2xl">🃏</span>
                    )}
                  </div>

                  {/* Card Details */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 text-sm leading-tight mb-1">{item.cardName}</h3>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs text-gray-500">{item.setName}</span>
                      <span className="w-1 h-1 bg-gray-300 rounded-full"></span>
                      <span className="text-xs text-gray-500">{item.game}</span>
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full">{item.condition}</span>
                    </div>
                    <p className="text-xs text-gray-500">by {item.sellerName}</p>
                  </div>

                  {/* Price & Remove */}
                  <div className="text-right flex flex-col justify-between">
                    <div>
                      <p className="font-semibold text-gray-900">${item.price.toFixed(2)}</p>
                      {item.quantity > 1 && (
                        <p className="text-xs text-gray-500">${(item.price * item.quantity).toFixed(2)} total</p>
                      )}
                    </div>
                    <button
                      onClick={() => removeItemMutation.mutate(item.id)}
                      disabled={removeItemMutation.isPending}
                      className="text-gray-400 hover:text-red-500 p-1 disabled:opacity-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Quantity Controls */}
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center gap-0 bg-gray-50 rounded-lg p-1">
                    <button
                      onClick={() => handleUpdateQuantity(item.id, Math.max(1, item.quantity - 1))}
                      disabled={updateQuantityMutation.isPending}
                      className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-white disabled:opacity-50 transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-12 text-center font-medium text-sm">{item.quantity}</span>
                    <button
                      onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                      disabled={updateQuantityMutation.isPending}
                      className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-white disabled:opacity-50 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Add to Wishlist */}
                  <button className="flex items-center gap-2 text-gray-500 hover:text-red-500 transition-colors">
                    <Heart className="w-4 h-4" />
                    <span className="text-sm">Save for later</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Recommended Items */}
        <div className="px-4 mt-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">You might also like</h3>
          <div className="flex gap-3 overflow-x-auto pb-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex-shrink-0 w-32">
                <div className="bg-white rounded-lg border border-gray-200 p-3">
                  <div className="w-full h-20 bg-gradient-to-br from-purple-50 to-pink-100 rounded-lg mb-2 flex items-center justify-center">
                    <span className="text-lg">🃏</span>
                  </div>
                  <p className="text-xs font-medium text-gray-900 mb-1">Similar Card</p>
                  <p className="text-xs text-gray-500 mb-1">Magic Set</p>
                  <p className="text-sm font-semibold text-gray-900">$12.99</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Clear Cart Option */}
        <div className="px-4 mt-6 text-center">
          <button
            onClick={() => clearCartMutation.mutate()}
            className="text-gray-500 hover:text-red-500 text-sm underline transition-colors"
            disabled={clearCartMutation.isPending}
          >
            Remove all items
          </button>
        </div>
      </div>

      {/* Sticky Bottom Checkout */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 z-20">
        <div className="space-y-3">
          {/* Order Summary */}
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Subtotal</span>
              <span>${cart.total.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Shipping</span>
              <span className="text-green-600 font-medium">Free</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Tax</span>
              <span>${(cart.total * 0.08).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold pt-2 border-t border-gray-200">
              <span>Total</span>
              <span>${(cart.total * 1.08).toFixed(2)}</span>
            </div>
          </div>

          {/* Checkout Button */}
          <button
            onClick={handleCheckout}
            disabled={isCheckingOut}
            className="w-full bg-black text-white py-4 px-6 rounded-xl font-medium hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            {isCheckingOut ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <>
                <CreditCard className="w-5 h-5" />
                <span>Checkout</span>
              </>
            )}
          </button>

          {/* Trust Signals */}
          <div className="flex items-center justify-center gap-6 text-xs text-gray-500 pt-2">
            <div className="flex items-center gap-1">
              <Shield className="w-3 h-3" />
              <span>Secure</span>
            </div>
            <div className="flex items-center gap-1">
              <Truck className="w-3 h-3" />
              <span>Free shipping</span>
            </div>
            <div className="flex items-center gap-1">
              <Heart className="w-3 h-3" />
              <span>Protected</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
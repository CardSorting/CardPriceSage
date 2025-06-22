import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { createProductSlug } from '@/../../shared/utils';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

// UI Components
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// Icons
import { 
  Search, 
  Filter,
  DollarSign, 
  ShoppingCart, 
  User,
  Camera,
  Package
} from 'lucide-react';

interface MarketplaceItem {
  id: number;
  cardName: string;
  setName: string;
  game: string;
  condition: string;
  quantity: number;
  salePrice: number;
  estimatedValue: number;
  cardImage: string;
  sellerName: string;
  sellerId: string;
  createdAt: string;
}

export default function Home() {
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGame, setSelectedGame] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Add to cart mutation
  const addToCartMutation = useMutation({
    mutationFn: async ({ cardId, quantity }: { cardId: number; quantity: number }) => {
      return apiRequest('POST', '/api/cart', { cardId, quantity });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cart'] });
      toast({
        title: "Added to cart",
        description: "Item successfully added to your cart",
      });
    },
    onError: (error: any) => {
      // Handle specific error cases with helpful messages
      if (error.message?.includes('Cannot add your own card to cart')) {
        toast({
          title: "Cannot add to cart",
          description: "You cannot purchase your own listing. Try browsing other sellers' items.",
          variant: "destructive",
        });
      } else if (error.message?.includes('not available for purchase')) {
        toast({
          title: "Item unavailable",
          description: "This item is no longer available for purchase.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: "Failed to add item to cart. Please try again.",
          variant: "destructive",
        });
      }
    },
  });

  const { data: marketplaceItems = [], isLoading } = useQuery<MarketplaceItem[]>({
    queryKey: ['/api/marketplace', selectedGame],
    queryFn: async () => {
      const includeAccessories = selectedGame === 'Accessories' || selectedGame === 'all';
      const url = `/api/marketplace${includeAccessories ? '?includeAccessories=true' : ''}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch marketplace items');
      return response.json();
    },
  });

  // Fetch cart data to show item count
  const { data: cartData } = useQuery({
    queryKey: ['/api/cart'],
    enabled: isAuthenticated,
  });

  const cartItemCount = (cartData as any)?.itemCount || 0;

  const filteredItems = marketplaceItems.filter(item => {
    // Ensure item has required properties to prevent runtime errors
    if (!item || !item.cardName || !item.game) return false;
    
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = searchQuery === '' || 
                         item.cardName.toLowerCase().includes(searchLower) ||
                         (item.setName && item.setName.toLowerCase().includes(searchLower)) ||
                         item.game.toLowerCase().includes(searchLower);
    const matchesGame = selectedGame === 'all' || item.game === selectedGame;
    return matchesSearch && matchesGame;
  });

  const sortedItems = [...filteredItems].sort((a, b) => {
    switch (sortBy) {
      case 'price-low':
        return (a.salePrice || 0) - (b.salePrice || 0);
      case 'price-high':
        return (b.salePrice || 0) - (a.salePrice || 0);
      case 'newest':
      default:
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
  });

  const formatPrice = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`;
  };

  const handleProductClick = (item: MarketplaceItem) => {
    const slug = createProductSlug(item.cardName, item.setName, item.game, item.id);
    setLocation(`/product/${slug}`);
  };

  const getConditionColor = (condition: string) => {
    switch (condition.toLowerCase()) {
      case 'mint': return 'bg-green-100 text-green-800';
      case 'near mint': return 'bg-blue-100 text-blue-800';
      case 'excellent': return 'bg-yellow-100 text-yellow-800';
      case 'good': return 'bg-orange-100 text-orange-800';
      case 'played': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation Header */}
      <nav className="bg-white sticky top-0 z-50 border-b border-gray-100">
        {/* Mobile Navigation */}
        <div className="lg:hidden px-4 py-2">
          <div className="flex items-center justify-between h-12">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                <Package className="text-white" size={16} />
              </div>
              <span className="text-xl font-bold text-gray-900">PlayMoreTCG</span>
            </div>
            <div className="flex items-center space-x-1">
              {isAuthenticated ? (
                <>
                  <Link href="/orders">
                    <Button variant="ghost" size="sm" className="p-2 rounded-full" title="My Orders">
                      <ShoppingCart className="h-5 w-5" />
                    </Button>
                  </Link>
                  <Link href="/manage">
                    <Button variant="ghost" size="sm" className="p-2 rounded-full" title="My Store">
                      <Package className="h-5 w-5" />
                    </Button>
                  </Link>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="p-2 rounded-full"
                    onClick={() => window.location.href = "/api/logout"}
                    title="Sign Out"
                  >
                    <User className="h-5 w-5" />
                  </Button>
                </>
              ) : (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="p-2 rounded-full"
                  onClick={() => window.location.href = "/api/login"}
                  title="Sign In"
                >
                  <User className="h-5 w-5" />
                </Button>
              )}
            </div>
          </div>
          <div className="mt-3 mb-2">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <Input
                placeholder="Search for cards, sets, or games..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 pr-4 py-3 w-full bg-gray-100 border-0 rounded-2xl text-lg placeholder:text-gray-500 focus:bg-white focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Desktop Navigation - Amazon-style */}
        <div className="hidden lg:block">
          {/* Main Header */}
          <div className="bg-gray-900 text-white">
            <div className="max-w-7xl mx-auto px-4">
              <div className="flex items-center h-16 space-x-4">
                {/* Logo */}
                <div className="flex items-center space-x-2 flex-shrink-0 mr-2">
                  <div className="w-8 h-8 bg-gradient-to-r from-orange-500 to-orange-600 rounded-lg flex items-center justify-center">
                    <Package className="text-white" size={16} />
                  </div>
                  <span className="text-lg font-bold text-white">PlayMoreTCG</span>
                </div>

                {/* Delivery Location */}
                <div className="flex items-center text-sm hover:bg-gray-800 px-2 py-1 rounded cursor-pointer">
                  <div className="mr-2">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <div className="text-xs text-gray-300">Deliver to</div>
                    <div className="text-sm font-bold">United States</div>
                  </div>
                </div>

                {/* Search Bar */}
                <div className="flex-1 max-w-2xl flex">
                  <select 
                    value={selectedGame}
                    onChange={(e) => setSelectedGame(e.target.value)}
                    className="bg-gray-100 text-gray-900 px-3 py-2 rounded-l-md border-0 text-sm font-medium focus:outline-none min-w-[140px]"
                  >
                    <option value="all">All Categories</option>
                    <option value="Pokemon">Pokémon</option>
                    <option value="Magic: The Gathering">Magic</option>
                    <option value="Yu-Gi-Oh!">Yu-Gi-Oh</option>
                    <option value="Accessories">Accessories</option>
                  </select>
                  <div className="flex-1 relative">
                    <Input
                      placeholder="Search PlayMoreTCG"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full py-2 px-4 border-0 text-gray-900 focus:outline-none rounded-none"
                    />
                    <Button 
                      className="absolute right-0 top-0 h-full px-4 bg-orange-400 hover:bg-orange-500 rounded-l-none rounded-r-md border-0"
                      onClick={() => {/* Handle search */}}
                    >
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* User Actions */}
                <div className="flex items-center space-x-4 flex-shrink-0">
                  {/* Sign In/Out */}
                  {isAuthenticated ? (
                    <Button 
                      variant="ghost" 
                      className="text-white hover:bg-gray-800 px-2 py-1 text-sm"
                      onClick={() => window.location.href = "/api/logout"}
                    >
                      Sign Out
                    </Button>
                  ) : (
                    <Button 
                      variant="ghost" 
                      className="text-white hover:bg-gray-800 px-2 py-1 text-sm"
                      onClick={() => window.location.href = "/api/login"}
                    >
                      Sign In
                    </Button>
                  )}

                  {/* Orders - Only show for authenticated users */}
                  {isAuthenticated && (
                    <Link href="/orders">
                      <Button variant="ghost" className="text-white hover:bg-gray-800 px-2 py-1 text-sm">
                        Orders
                      </Button>
                    </Link>
                  )}

                  {/* Cart - Only show for authenticated users */}
                  {isAuthenticated && (
                    <Link href="/cart">
                      <Button variant="ghost" className="text-white hover:bg-gray-800 px-3 py-2 text-sm flex items-center">
                        <div className="relative">
                          <ShoppingCart className="h-6 w-6" />
                          {cartItemCount > 0 && (
                            <span className="absolute -top-1 -right-1 bg-orange-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center">
                              {cartItemCount}
                            </span>
                          )}
                        </div>
                        <div className="text-left ml-1">
                          <div className="font-bold">Cart</div>
                        </div>
                      </Button>
                    </Link>
                  )}

                  {/* Store - Only show for authenticated users */}
                  {isAuthenticated && (
                    <Link href="/manage">
                      <Button variant="ghost" className="text-white hover:bg-gray-800 px-2 py-2 text-sm">
                        <div className="text-center">
                          <Package className="h-5 w-5 mx-auto" />
                          <div className="text-xs font-bold">Store</div>
                        </div>
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Navigation */}
          <div className="bg-gray-800 text-white">
            <div className="max-w-7xl mx-auto px-4">
              <div className="flex items-center h-10 space-x-6 text-sm">
                <div className="flex items-center space-x-1 hover:bg-gray-700 px-2 py-1 rounded cursor-pointer">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                  <span 
                    className="font-bold cursor-pointer"
                    onClick={() => setSelectedGame('all')}
                  >
                    All Games
                  </span>
                </div>
                
                <span 
                  className="hover:bg-gray-700 px-2 py-1 rounded cursor-pointer"
                  onClick={() => setSelectedGame('Pokemon')}
                >
                  Pokémon
                </span>
                <span 
                  className="hover:bg-gray-700 px-2 py-1 rounded cursor-pointer"
                  onClick={() => setSelectedGame('Magic: The Gathering')}
                >
                  Magic: The Gathering
                </span>
                <span 
                  className="hover:bg-gray-700 px-2 py-1 rounded cursor-pointer"
                  onClick={() => setSelectedGame('Yu-Gi-Oh!')}
                >
                  Yu-Gi-Oh!
                </span>
                <span 
                  className="hover:bg-gray-700 px-2 py-1 rounded cursor-pointer"
                  onClick={() => setSelectedGame('Flesh and Blood')}
                >
                  Flesh and Blood
                </span>
                <span 
                  className="hover:bg-gray-700 px-2 py-1 rounded cursor-pointer"
                  onClick={() => setSelectedGame('Disney Lorcana')}
                >
                  Disney Lorcana
                </span>
                <span 
                  className="hover:bg-gray-700 px-2 py-1 rounded cursor-pointer"
                  onClick={() => setSelectedGame('One Piece')}
                >
                  One Piece
                </span>
                <span 
                  className="hover:bg-gray-700 px-2 py-1 rounded cursor-pointer"
                  onClick={() => setSelectedGame('Accessories')}
                >
                  Accessories
                </span>
                
                <div className="ml-auto">
                  <Link href="/scanner" className="hover:bg-gray-700 px-2 py-1 rounded">Sell Cards</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Minimalistic Hero Section */}
      <div className="bg-white border-b border-gray-100">
        {/* Mobile Hero */}
        <div className="lg:hidden px-4 py-12">
          <div className="text-center space-y-6">
            <h1 className="text-3xl font-bold text-gray-900">
              Trade Cards with Confidence
            </h1>
            <p className="text-gray-600 text-lg leading-relaxed">
              AI-verified pricing meets trusted marketplace.<br />
              Buy and sell with complete confidence.
            </p>
            
            <div className="flex flex-col gap-3 pt-4 max-w-sm mx-auto">
              <Link href="/scanner" className="w-full">
                <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 text-lg font-medium rounded-lg">
                  Start Selling
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Desktop Hero */}
        <div className="hidden lg:block py-20">
          <div className="max-w-4xl mx-auto px-8 text-center">
            <h1 className="text-6xl font-bold text-gray-900 mb-6">
              Trade Cards with Confidence
            </h1>
            <p className="text-xl text-gray-600 mb-12 max-w-2xl mx-auto leading-relaxed">
              AI-verified pricing meets trusted marketplace. Buy and sell with complete confidence.
            </p>
            <div className="flex gap-4 justify-center">
              <Link href="/scanner">
                <Button size="lg" className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 text-lg font-medium rounded-lg">
                  Start Selling
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content - Mobile First Design */}
      <div id="marketplace" className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8 py-6 lg:py-8">
        {/* Mobile Category Filters - Amazon Style */}
        <div className="lg:hidden mb-4">
          <div className="flex overflow-x-auto pb-3 gap-2 scrollbar-hide px-4 -mx-4">
            {[
              { key: 'all', label: 'All' },
              { key: 'Pokemon', label: 'Pokémon' },
              { key: 'Magic: The Gathering', label: 'Magic' },
              { key: 'Yu-Gi-Oh!', label: 'Yu-Gi-Oh' },
              { key: 'Flesh and Blood', label: 'FAB' },
              { key: 'Disney Lorcana', label: 'Lorcana' },
              { key: 'One Piece', label: 'One Piece' },
              { key: 'Accessories', label: 'Accessories' }
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setSelectedGame(key)}
                className={`flex-shrink-0 px-6 py-3 text-sm font-medium rounded-full transition-all duration-200 touch-target ${
                  selectedGame === key
                    ? 'bg-orange-500 text-white shadow-md'
                    : 'bg-white text-gray-700 border border-gray-200 hover:border-gray-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          
          {/* Mobile Results Count */}
          <div className="flex items-center justify-between px-4 py-2 bg-gray-50 rounded-lg mx-4">
            <span className="text-sm text-gray-600">
              {sortedItems.length} results
            </span>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-auto border-0 bg-transparent text-sm">
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex gap-6 lg:gap-8">
          {/* Desktop Sidebar Filters */}
          <div className="hidden lg:block w-64 flex-shrink-0">
            <div className="bg-white rounded-2xl border border-gray-100 p-6 sticky top-24 shadow-sm">
              <h3 className="text-lg font-semibold text-gray-900 mb-6">Filters</h3>
              
              {/* Game Filter */}
              <div className="mb-8">
                <h4 className="text-sm font-medium text-gray-900 mb-4">Game</h4>
                <div className="space-y-3">
                  {[
                    { key: 'all', label: 'All Games' },
                    { key: 'Pokemon', label: 'Pokémon' },
                    { key: 'Magic: The Gathering', label: 'Magic: The Gathering' },
                    { key: 'Yu-Gi-Oh!', label: 'Yu-Gi-Oh!' },
                    { key: 'Flesh and Blood', label: 'Flesh and Blood' },
                    { key: 'Disney Lorcana', label: 'Disney Lorcana' },
                    { key: 'One Piece', label: 'One Piece' },
                    { key: 'Accessories', label: 'Accessories' }
                  ].map(({ key, label }) => (
                    <label key={key} className="flex items-center group cursor-pointer">
                      <input
                        type="radio"
                        name="game"
                        value={key}
                        checked={selectedGame === key}
                        onChange={(e) => setSelectedGame(e.target.value)}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                      />
                      <span className="ml-3 text-sm text-gray-700 group-hover:text-gray-900 transition-colors">
                        {label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Sort Options */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-gray-900 mb-4">Sort By</h4>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="rounded-xl border-gray-200">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Newest First</SelectItem>
                    <SelectItem value="price-low">Price: Low to High</SelectItem>
                    <SelectItem value="price-high">Price: High to Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Results Count */}
              <div className="text-sm text-gray-500 pt-4 border-t border-gray-100">
                {sortedItems.length} of {marketplaceItems.length} items
              </div>
            </div>
          </div>

          {/* Product Grid */}
          <div className="flex-1 min-w-0">
            {/* Mobile Sort */}
            <div className="lg:hidden mb-4">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-full rounded-xl border-gray-200 bg-gray-50">
                  <SelectValue placeholder="Sort by..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="price-low">Price: Low to High</SelectItem>
                  <SelectItem value="price-high">Price: High to Low</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Loading State */}
            {isLoading && (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-gray-600 mt-4">Loading marketplace items...</p>
              </div>
            )}

            {/* Empty State */}
            {!isLoading && sortedItems.length === 0 && (
              <div className="text-center py-12">
                <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No items found</h3>
                <p className="text-gray-600 mb-6">
                  {marketplaceItems.length === 0 
                    ? "No items are currently listed for sale." 
                    : "Try adjusting your search or filters."}
                </p>
                <Link href="/scanner">
                  <Button>
                    <Camera className="h-4 w-4 mr-2" />
                    List Your First Item
                  </Button>
                </Link>
              </div>
            )}

            {/* Product Grid - Amazon Mobile Style */}
            {!isLoading && sortedItems.length > 0 && (
              <div className="space-y-4 lg:grid lg:grid-cols-3 xl:grid-cols-4 lg:gap-6 lg:space-y-0 lg:items-stretch">
                {sortedItems.map((item) => (
                  <div key={item.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow duration-200 h-full flex flex-col">
                    {/* Mobile Card Layout - Amazon Style */}
                    <div className="lg:hidden">
                      <div 
                        className="flex p-4 space-x-3 active:bg-gray-50 transition-colors duration-150 cursor-pointer touch-target group"
                        onClick={() => handleProductClick(item)}
                      >
                        {/* Product Image */}
                        <div className="w-20 h-28 bg-gray-100 rounded-lg flex-shrink-0 relative overflow-hidden shadow-sm">
                          {item.cardImage ? (
                            <img
                              src={`/api/cards/${item.id}/image`}
                              alt={item.cardName}
                              className="w-full h-full object-cover group-active:scale-95 transition-transform duration-150"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                e.currentTarget.nextElementSibling?.classList.remove('hidden');
                              }}
                            />
                          ) : null}
                          <div className={`w-full h-full flex items-center justify-center ${item.cardImage ? 'hidden' : ''}`}>
                            <Package className="h-6 w-6 text-gray-300" />
                          </div>
                          
                          {/* Condition Badge */}
                          {item.condition !== 'Near Mint' && (
                            <div className="absolute top-1 left-1">
                              <div className={`px-1.5 py-0.5 rounded-md text-xs font-medium ${getConditionColor(item.condition)}`}>
                                {item.condition.slice(0, 2)}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Product Info */}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          {/* Card Name */}
                          <h3 className="font-medium text-gray-900 leading-tight line-clamp-2 text-base">
                            {item.cardName}
                          </h3>
                          
                          {/* Game & Set */}
                          <div className="flex items-center space-x-2">
                            <span className="text-xs text-orange-600 font-medium bg-orange-50 px-2 py-0.5 rounded">
                              {item.game}
                            </span>
                            {item.setName !== 'Unknown' && (
                              <span className="text-xs text-gray-500 truncate">
                                {item.setName}
                              </span>
                            )}
                          </div>

                          {/* Price */}
                          <div className="space-y-0.5">
                            <div className="text-xl font-bold text-gray-900">
                              {formatPrice(item.salePrice || item.estimatedValue)}
                            </div>
                            {item.salePrice && item.estimatedValue && item.salePrice !== item.estimatedValue && (
                              <div className="text-sm text-gray-500 line-through">
                                {formatPrice(item.estimatedValue)}
                              </div>
                            )}
                          </div>

                          {/* Seller & Stock */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center text-xs text-gray-500">
                              <User className="h-3 w-3 mr-1" />
                              <span className="truncate">{item.sellerName}</span>
                            </div>
                            {item.quantity > 1 && (
                              <span className="text-xs text-green-600 font-medium">
                                {item.quantity} available
                              </span>
                            )}
                          </div>

                          {/* Mobile Add to Cart Button */}
                          <div className="mt-3">
                            <Button 
                              className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-lg py-2 text-sm font-medium"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isAuthenticated) {
                                  addToCartMutation.mutate({ cardId: item.id, quantity: 1 });
                                } else {
                                  window.location.href = "/api/login";
                                }
                              }}
                              disabled={addToCartMutation.isPending}
                            >
                              {addToCartMutation.isPending ? (
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
                              ) : (
                                <ShoppingCart className="h-4 w-4 mr-2" />
                              )}
                              {addToCartMutation.isPending ? "Adding..." : "Add to Cart"}
                            </Button>
                          </div>
                        </div>

                        {/* Chevron Indicator */}
                        <div className="flex items-center">
                          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </div>
                      </div>
                    </div>

                    {/* Desktop Card Layout */}
                    <div 
                      className="hidden lg:block cursor-pointer"
                      onClick={() => handleProductClick(item)}
                    >
                      {/* Product Image */}
                      <div className="h-48 bg-gray-100 relative overflow-hidden">
                        {item.cardImage ? (
                          <img
                            src={`/api/cards/${item.id}/image`}
                            alt={item.cardName}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                              e.currentTarget.nextElementSibling?.classList.remove('hidden');
                            }}
                          />
                        ) : null}
                        <div className={`w-full h-full flex items-center justify-center ${item.cardImage ? 'hidden' : ''}`}>
                          <Package className="h-16 w-16 text-gray-300" />
                        </div>
                        
                        {/* Desktop Badges */}
                        <div className="absolute top-3 left-3">
                          <div className={`px-2 py-1 rounded-lg text-xs font-medium ${getConditionColor(item.condition)}`}>
                            {item.condition}
                          </div>
                        </div>
                        
                        {item.quantity > 1 && (
                          <div className="absolute top-3 right-3">
                            <div className="bg-black/70 text-white px-2 py-1 rounded-lg text-xs font-medium">
                              {item.quantity} available
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Desktop Product Info */}
                      <div className="p-4 space-y-3 flex-1 flex flex-col">
                        <div className="bg-orange-100 text-orange-800 px-2 py-1 rounded text-xs font-medium inline-block w-fit">
                          {item.game}
                        </div>

                        <div className="flex-1 flex flex-col">
                          <h3 className="font-semibold text-gray-900 leading-tight mb-2 h-12 flex items-start">
                            <span className="line-clamp-2">{item.cardName}</span>
                          </h3>
                          
                          <p className="text-sm text-gray-600 mb-4 h-5 truncate">
                            {item.setName !== 'Unknown' ? item.setName : 'Unknown Set'}
                          </p>
                        </div>

                        <div className="space-y-3">
                          <div className="text-xl font-bold text-gray-900">
                            {formatPrice(item.salePrice || item.estimatedValue)}
                          </div>

                          <div className="flex items-center text-sm text-gray-500">
                            <User className="h-3 w-3 mr-1" />
                            <span className="truncate">{item.sellerName}</span>
                          </div>

                          <Button 
                            className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-lg py-3 font-medium"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isAuthenticated) {
                                addToCartMutation.mutate({ cardId: item.id, quantity: 1 });
                              } else {
                                window.location.href = "/api/login";
                              }
                            }}
                            disabled={addToCartMutation.isPending}
                          >
                            {addToCartMutation.isPending ? (
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
                            ) : (
                              <ShoppingCart className="h-4 w-4 mr-2" />
                            )}
                            {addToCartMutation.isPending ? "Adding..." : "Add to Cart"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Mobile Load More */}
            {sortedItems.length > 0 && (
              <div className="mt-8 lg:mt-12">
                <div className="text-center space-y-4">
                  <p className="text-gray-600 text-sm lg:text-base">
                    Showing {sortedItems.length} of {marketplaceItems.length} items
                  </p>
                  <Button 
                    variant="outline" 
                    className="lg:hidden w-full bg-white border-gray-300 text-gray-700 rounded-xl py-4 font-medium touch-target"
                  >
                    Load More Items
                  </Button>
                  <Button 
                    variant="outline" 
                    size="lg" 
                    className="hidden lg:inline-flex px-8 rounded-full"
                  >
                    Load More Items
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-900 text-white mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {/* Company Info */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                  <Package className="text-white" size={16} />
                </div>
                <span className="text-xl font-bold">PlayMoreTCG</span>
              </div>
              <p className="text-gray-300 text-sm">
                The trusted marketplace for trading card collectors. Buy and sell with confidence using AI-verified pricing.
              </p>
              <div className="flex space-x-4">
                <Button variant="ghost" size="sm" className="text-gray-300 hover:text-white p-2">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M20 10c0-5.523-4.477-10-10-10S0 4.477 0 10c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V10h2.54V7.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V10h2.773l-.443 2.89h-2.33v6.988C16.343 19.128 20 14.991 20 10z" clipRule="evenodd" />
                  </svg>
                </Button>
                <Button variant="ghost" size="sm" className="text-gray-300 hover:text-white p-2">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M6.29 18.251c7.547 0 11.675-6.253 11.675-11.675 0-.178 0-.355-.012-.53A8.348 8.348 0 0020 3.92a8.19 8.19 0 01-2.357.646 4.118 4.118 0 001.804-2.27 8.224 8.224 0 01-2.605.996 4.107 4.107 0 00-6.993 3.743 11.65 11.65 0 01-8.457-4.287 4.106 4.106 0 001.27 5.477A4.073 4.073 0 01.8 7.713v.052a4.105 4.105 0 003.292 4.022 4.095 4.095 0 01-1.853.07 4.108 4.108 0 003.834 2.85A8.233 8.233 0 010 16.407a11.616 11.616 0 006.29 1.84" />
                  </svg>
                </Button>
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h3 className="text-lg font-semibold mb-4">Marketplace</h3>
              <ul className="space-y-2 text-sm text-gray-300">
                <li><Link href="#" className="hover:text-white transition-colors">Browse Cards</Link></li>
                <li><Link href="/scanner" className="hover:text-white transition-colors">Sell Your Cards</Link></li>
                <li><Link href="/manage" className="hover:text-white transition-colors">Seller Dashboard</Link></li>
                <li><Link href="#" className="hover:text-white transition-colors">Price Guide</Link></li>
              </ul>
            </div>

            {/* Support */}
            <div>
              <h3 className="text-lg font-semibold mb-4">Support</h3>
              <ul className="space-y-2 text-sm text-gray-300">
                <li><Link href="#" className="hover:text-white transition-colors">Help Center</Link></li>
                <li><Link href="#" className="hover:text-white transition-colors">Contact Us</Link></li>
                <li><Link href="#" className="hover:text-white transition-colors">Shipping Info</Link></li>
                <li><Link href="#" className="hover:text-white transition-colors">Returns</Link></li>
              </ul>
            </div>

            {/* Trust & Security */}
            <div>
              <h3 className="text-lg font-semibold mb-4">Trust & Security</h3>
              <ul className="space-y-2 text-sm text-gray-300">
                <li><Link href="#" className="hover:text-white transition-colors">Buyer Protection</Link></li>
                <li><Link href="#" className="hover:text-white transition-colors">Privacy Policy</Link></li>
                <li><Link href="#" className="hover:text-white transition-colors">Terms of Service</Link></li>
                <li><Link href="#" className="hover:text-white transition-colors">AI Verification</Link></li>
              </ul>
            </div>
          </div>

          {/* Bottom Section */}
          <div className="border-t border-gray-800 mt-8 pt-8 flex flex-col sm:flex-row justify-between items-center">
            <p className="text-sm text-gray-400">
              © 2025 PlayMoreTCG. All rights reserved.
            </p>
            <div className="flex items-center space-x-6 mt-4 sm:mt-0">
              <div className="flex items-center space-x-2 text-sm text-gray-400">
                <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                AI-Verified Pricing
              </div>
              <div className="flex items-center space-x-2 text-sm text-gray-400">
                <svg className="w-4 h-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Secure Transactions
              </div>
            </div>
          </div>
        </div>
      </footer>

    </div>
  );
}
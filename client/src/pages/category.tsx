import { useState, useEffect } from 'react';
import { Link, useParams, useLocation } from 'wouter';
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
  Package,
  ArrowLeft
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

const categoryDisplayNames: Record<string, string> = {
  'pokemon': 'Pokémon',
  'magic-the-gathering': 'Magic: The Gathering',
  'yu-gi-oh': 'Yu-Gi-Oh!',
  'flesh-and-blood': 'Flesh and Blood',
  'disney-lorcana': 'Disney Lorcana',
  'one-piece': 'One Piece',
  'accessories': 'Accessories'
};

const categoryToGame: Record<string, string> = {
  'pokemon': 'Pokemon',
  'magic-the-gathering': 'Magic: The Gathering',
  'yu-gi-oh': 'Yu-Gi-Oh!',
  'flesh-and-blood': 'Flesh and Blood',
  'disney-lorcana': 'Disney Lorcana',
  'one-piece': 'One Piece',
  'accessories': 'Accessories'
};

export default function Category() {
  const { category } = useParams<{ category: string }>();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const gameFilter = categoryToGame[category || ''] || '';
  const displayName = categoryDisplayNames[category || ''] || 'Category';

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
    queryKey: ['/api/marketplace', category],
    queryFn: async () => {
      const includeAccessories = category === 'accessories';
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
    if (!item || !item.cardName || !item.game) return false;
    
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = searchQuery === '' || 
                         item.cardName.toLowerCase().includes(searchLower) ||
                         (item.setName && item.setName.toLowerCase().includes(searchLower)) ||
                         item.game.toLowerCase().includes(searchLower);
    const matchesGame = !gameFilter || item.game === gameFilter;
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
              <Link href="/">
                <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                  <Package className="text-white" size={16} />
                </div>
              </Link>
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
                placeholder={`Search ${displayName.toLowerCase()}...`}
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
                <Link href="/" className="flex items-center space-x-2 flex-shrink-0 mr-2">
                  <div className="w-8 h-8 bg-gradient-to-r from-orange-500 to-orange-600 rounded-lg flex items-center justify-center">
                    <Package className="text-white" size={16} />
                  </div>
                  <span className="text-lg font-bold text-white">PlayMoreTCG</span>
                </Link>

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
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        window.location.href = e.target.value;
                      }
                    }}
                    className="bg-gray-100 text-gray-900 px-3 py-2 rounded-l-md border-0 text-sm font-medium focus:outline-none min-w-[140px]"
                  >
                    <option value="">All Categories</option>
                    <option value="/category/pokemon">Pokémon</option>
                    <option value="/category/magic-the-gathering">Magic</option>
                    <option value="/category/yu-gi-oh">Yu-Gi-Oh</option>
                    <option value="/category/accessories">Accessories</option>
                  </select>
                  <div className="flex-1 relative">
                    <Input
                      placeholder={`Search ${displayName}`}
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
                <Link href="/" className="flex items-center space-x-1 hover:bg-gray-700 px-2 py-1 rounded cursor-pointer">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                  <span className="font-bold">All Games</span>
                </Link>
                
                <Link href="/category/pokemon" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Pokémon
                </Link>
                <Link href="/category/magic-the-gathering" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Magic: The Gathering
                </Link>
                <Link href="/category/yu-gi-oh" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Yu-Gi-Oh!
                </Link>
                <Link href="/category/flesh-and-blood" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Flesh and Blood
                </Link>
                <Link href="/category/disney-lorcana" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Disney Lorcana
                </Link>
                <Link href="/category/one-piece" className="hover:bg-gray-700 px-2 py-1 rounded">
                  One Piece
                </Link>
                <Link href="/category/accessories" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Accessories
                </Link>
                
                <div className="ml-auto">
                  <Link href="/scanner" className="hover:bg-gray-700 px-2 py-1 rounded">Sell Cards</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Category Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <h1 className="text-2xl font-bold text-gray-900">{displayName}</h1>
              <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                {sortedItems.length} items available
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Search - Only show on mobile */}
      <div className="lg:hidden px-4 py-3 bg-gray-50 border-b border-gray-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder={`Search ${displayName.toLowerCase()}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-white"
          />
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white px-4 sm:px-6 lg:px-8 py-4 border-b border-gray-200">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">
                {sortedItems.length} results
              </span>
            </div>
            <div className="flex gap-2">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Sort by..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="price-low">Price: Low to High</SelectItem>
                  <SelectItem value="price-high">Price: High to Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Loading State */}
        {isLoading && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="text-gray-600 mt-4">Loading {displayName.toLowerCase()}...</p>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && sortedItems.length === 0 && (
          <div className="text-center py-12">
            <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No {displayName.toLowerCase()} found</h3>
            <p className="text-gray-600 mb-6">
              {marketplaceItems.length === 0 
                ? `No ${displayName.toLowerCase()} are currently listed for sale.` 
                : "Try adjusting your search."}
            </p>
            <Link href="/scanner">
              <Button>
                <Camera className="h-4 w-4 mr-2" />
                List Your Items
              </Button>
            </Link>
          </div>
        )}

        {/* Product Grid */}
        {!isLoading && sortedItems.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {sortedItems.map((item) => (
              <Card 
                key={item.id} 
                className="overflow-hidden hover:shadow-lg transition-shadow duration-200 cursor-pointer group"
                onClick={() => handleProductClick(item)}
              >
                <div className="aspect-[3/4] bg-gray-100 relative">
                  {item.cardImage ? (
                    <img
                      src={`/api/cards/${item.id}/image`}
                      alt={item.cardName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        e.currentTarget.nextElementSibling?.classList.remove('hidden');
                      }}
                    />
                  ) : null}
                  <div className="hidden absolute inset-0 flex items-center justify-center bg-gray-100">
                    <Package className="h-8 w-8 text-gray-400" />
                  </div>
                </div>
                
                <CardContent className="p-4">
                  <h3 className="font-semibold text-gray-900 mb-1 line-clamp-2">{item.cardName}</h3>
                  {item.setName && (
                    <p className="text-sm text-gray-600 mb-2">{item.setName}</p>
                  )}
                  
                  <div className="flex items-center justify-between mb-3">
                    <Badge variant="secondary" className={getConditionColor(item.condition)}>
                      {item.condition}
                    </Badge>
                    <span className="text-xs text-gray-500">Qty: {item.quantity}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-lg font-bold text-gray-900">
                        {formatPrice(item.salePrice || 0)}
                      </p>
                      {item.estimatedValue && item.estimatedValue !== item.salePrice && (
                        <p className="text-xs text-gray-500 line-through">
                          {formatPrice(item.estimatedValue)}
                        </p>
                      )}
                    </div>

                    {isAuthenticated && (
                      <Button
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          addToCartMutation.mutate({ cardId: item.id, quantity: 1 });
                        }}
                        disabled={addToCartMutation.isPending}
                      >
                        <ShoppingCart className="h-3 w-3 mr-1" />
                        Add
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Pagination placeholder for future */}
        {sortedItems.length > 0 && (
          <div className="mt-12 text-center">
            <p className="text-gray-600">
              Showing {sortedItems.length} of {marketplaceItems.length} items
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
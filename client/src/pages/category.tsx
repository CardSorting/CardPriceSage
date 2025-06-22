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
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <Button variant="ghost" size="sm" className="p-2">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Home
                </Button>
              </Link>
              <h1 className="text-2xl font-bold text-gray-900">{displayName}</h1>
              <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                {sortedItems.length} items available
              </Badge>
            </div>
            <div className="flex items-center space-x-4">
              {isAuthenticated && (
                <>
                  <Link href="/cart">
                    <Button variant="outline" size="sm">
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      Cart {cartItemCount > 0 && `(${cartItemCount})`}
                    </Button>
                  </Link>
                  <Link href="/manage">
                    <Button variant="outline" size="sm">
                      <Package className="h-4 w-4 mr-2" />
                      My Store
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-gray-50 border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder={`Search ${displayName.toLowerCase()}...`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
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
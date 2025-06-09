import { useState } from 'react';
import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';

// UI Components
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// Icons
import { 
  Search, 
  DollarSign, 
  ShoppingCart, 
  Filter,
  Grid3X3,
  Star,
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

export default function Marketplace() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGame, setSelectedGame] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  const { data: marketplaceItems = [], isLoading } = useQuery<MarketplaceItem[]>({
    queryKey: ['/api/marketplace'],
  });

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
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <h1 className="text-2xl font-bold text-gray-900">PlayMoreTCG Marketplace</h1>
              <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                {marketplaceItems.length} items available
              </Badge>
            </div>
            <div className="flex items-center space-x-4">
              <Link href="/scanner">
                <Button variant="outline" size="sm">
                  <Camera className="h-4 w-4 mr-2" />
                  Sell Your Cards
                </Button>
              </Link>
              <Link href="/manage">
                <Button variant="outline" size="sm">
                  <Package className="h-4 w-4 mr-2" />
                  Seller Dashboard
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search and Filters */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search cards, sets, or games..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div>
              <Select value={selectedGame} onValueChange={setSelectedGame}>
                <SelectTrigger>
                  <SelectValue placeholder="All Games" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Games</SelectItem>
                  <SelectItem value="Pokemon">Pokemon</SelectItem>
                  <SelectItem value="Magic: The Gathering">Magic: The Gathering</SelectItem>
                  <SelectItem value="Yu-Gi-Oh!">Yu-Gi-Oh!</SelectItem>
                  <SelectItem value="Flesh and Blood">Flesh and Blood</SelectItem>
                  <SelectItem value="Disney Lorcana">Disney Lorcana</SelectItem>
                  <SelectItem value="One Piece">One Piece</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger>
                  <SelectValue placeholder="Sort by" />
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

        {/* Marketplace Grid */}
        {!isLoading && sortedItems.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {sortedItems.map((item) => (
              <Card key={item.id} className="overflow-hidden hover:shadow-lg transition-all duration-300">
                <div className="aspect-square bg-gray-100 relative">
                  {item.cardImage ? (
                    <img
                      src={item.cardImage}
                      alt={item.cardName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="h-12 w-12 text-gray-400" />
                    </div>
                  )}
                  <div className="absolute top-2 right-2">
                    <Badge className={getConditionColor(item.condition)}>
                      {item.condition}
                    </Badge>
                  </div>
                  {item.quantity > 1 && (
                    <div className="absolute top-2 left-2">
                      <Badge variant="secondary">
                        {item.quantity} available
                      </Badge>
                    </div>
                  )}
                </div>
                
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg leading-tight">{item.cardName}</CardTitle>
                  <CardDescription className="text-sm">
                    {item.setName} • {item.game}
                  </CardDescription>
                </CardHeader>
                
                <CardContent className="pt-0">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="text-2xl font-bold text-green-600">
                        {formatPrice(item.salePrice || item.estimatedValue)}
                      </div>
                      {item.salePrice && item.estimatedValue && item.salePrice !== item.estimatedValue && (
                        <div className="text-sm text-gray-500 line-through">
                          {formatPrice(item.estimatedValue)}
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="flex items-center text-sm text-gray-600">
                        <User className="h-3 w-3 mr-1" />
                        {item.sellerName}
                      </div>
                    </div>
                  </div>
                  
                  <Button className="w-full" size="sm">
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Contact Seller
                  </Button>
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
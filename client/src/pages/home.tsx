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
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGame, setSelectedGame] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  const { data: marketplaceItems = [], isLoading } = useQuery<MarketplaceItem[]>({
    queryKey: ['/api/marketplace'],
  });

  const filteredItems = marketplaceItems.filter(item => {
    const matchesSearch = item.cardName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.setName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.game.toLowerCase().includes(searchQuery.toLowerCase());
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
    <div className="min-h-screen bg-white">
      {/* Navigation Header */}
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-8">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                  <Package className="text-white" size={16} />
                </div>
                <span className="text-xl font-bold text-gray-900">CardSync</span>
              </div>
              
              {/* Category Navigation */}
              <div className="hidden md:flex items-center space-x-6">
                <button 
                  onClick={() => setSelectedGame('Pokemon')}
                  className={`text-sm font-medium transition-colors ${selectedGame === 'Pokemon' ? 'text-blue-600' : 'text-gray-700 hover:text-gray-900'}`}
                >
                  Pokemon
                </button>
                <button 
                  onClick={() => setSelectedGame('Magic: The Gathering')}
                  className={`text-sm font-medium transition-colors ${selectedGame === 'Magic: The Gathering' ? 'text-blue-600' : 'text-gray-700 hover:text-gray-900'}`}
                >
                  Magic
                </button>
                <button 
                  onClick={() => setSelectedGame('Yu-Gi-Oh!')}
                  className={`text-sm font-medium transition-colors ${selectedGame === 'Yu-Gi-Oh!' ? 'text-blue-600' : 'text-gray-700 hover:text-gray-900'}`}
                >
                  Yu-Gi-Oh
                </button>
                <button 
                  onClick={() => setSelectedGame('all')}
                  className={`text-sm font-medium transition-colors ${selectedGame === 'all' ? 'text-blue-600' : 'text-gray-700 hover:text-gray-900'}`}
                >
                  All Cards
                </button>
              </div>
            </div>

            {/* Search Bar */}
            <div className="flex-1 max-w-lg mx-8">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search for cards..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 w-full"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center space-x-4">
              <Link href="/scanner">
                <Button variant="outline" size="sm">
                  <Camera className="h-4 w-4 mr-2" />
                  Sell Cards
                </Button>
              </Link>
              <Link href="/manage">
                <Button size="sm">
                  Dashboard
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              Trade Your Cards with Confidence
            </h1>
            <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
              Discover authentic trading cards with AI-verified pricing. Buy and sell with confidence in our trusted marketplace.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/scanner">
                <Button size="lg" variant="secondary" className="px-8">
                  <Camera className="mr-2" size={20} />
                  Start Selling
                </Button>
              </Link>
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-blue-600 px-8">
                Browse Collection
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex gap-8">
          {/* Sidebar Filters */}
          <div className="hidden lg:block w-64 flex-shrink-0">
            <div className="bg-white rounded-lg border border-gray-200 p-6 sticky top-24">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Filters</h3>
              
              {/* Game Filter */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Game</h4>
                <div className="space-y-2">
                  {['all', 'Pokemon', 'Magic: The Gathering', 'Yu-Gi-Oh!', 'Flesh and Blood', 'Disney Lorcana', 'One Piece'].map(game => (
                    <label key={game} className="flex items-center">
                      <input
                        type="radio"
                        name="game"
                        value={game}
                        checked={selectedGame === game}
                        onChange={(e) => setSelectedGame(e.target.value)}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                      />
                      <span className="ml-2 text-sm text-gray-700">
                        {game === 'all' ? 'All Games' : game}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Sort Options */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Sort By</h4>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger>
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
              <div className="text-sm text-gray-600">
                {sortedItems.length} of {marketplaceItems.length} items
              </div>
            </div>
          </div>

          {/* Product Grid */}
          <div className="flex-1">
            {/* Mobile Filters */}
            <div className="lg:hidden mb-6">
              <div className="flex gap-4">
                <Select value={selectedGame} onValueChange={setSelectedGame}>
                  <SelectTrigger className="flex-1">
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
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Newest First</SelectItem>
                    <SelectItem value="price-low">Price: Low to High</SelectItem>
                    <SelectItem value="price-high">Price: High to Low</SelectItem>
                  </SelectContent>
                </Select>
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

            {/* Product Grid */}
            {!isLoading && sortedItems.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {sortedItems.map((item) => (
                  <div key={item.id} className="group bg-white rounded-xl border border-gray-200 hover:border-gray-300 hover:shadow-lg transition-all duration-300 overflow-hidden">
                    {/* Product Image */}
                    <div className="aspect-[3/4] bg-gray-50 relative overflow-hidden">
                      {item.cardImage ? (
                        <img
                          src={item.cardImage}
                          alt={item.cardName}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Package className="h-16 w-16 text-gray-300" />
                        </div>
                      )}
                      
                      {/* Overlay Badges */}
                      <div className="absolute top-3 left-3">
                        <Badge className={getConditionColor(item.condition)} variant="secondary">
                          {item.condition}
                        </Badge>
                      </div>
                      
                      {item.quantity > 1 && (
                        <div className="absolute top-3 right-3">
                          <Badge variant="default" className="bg-black/80 text-white">
                            {item.quantity} in stock
                          </Badge>
                        </div>
                      )}

                      {/* Quick Action Overlay */}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 flex items-center justify-center opacity-0 group-hover:opacity-100">
                        <Button variant="secondary" size="sm" className="shadow-lg">
                          Quick View
                        </Button>
                      </div>
                    </div>

                    {/* Product Info */}
                    <div className="p-4">
                      {/* Game Badge */}
                      <div className="mb-2">
                        <Badge variant="outline" className="text-xs">
                          {item.game}
                        </Badge>
                      </div>

                      {/* Card Name */}
                      <h3 className="font-semibold text-gray-900 mb-1 leading-tight">
                        {item.cardName}
                      </h3>
                      
                      {/* Set Name */}
                      <p className="text-sm text-gray-600 mb-3">
                        {item.setName !== 'Unknown' ? item.setName : 'Unknown Set'}
                      </p>

                      {/* Price and Actions */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex flex-col">
                          <span className="text-2xl font-bold text-gray-900">
                            {formatPrice(item.salePrice || item.estimatedValue)}
                          </span>
                          {item.salePrice && item.estimatedValue && item.salePrice !== item.estimatedValue && (
                            <span className="text-sm text-gray-500 line-through">
                              {formatPrice(item.estimatedValue)}
                            </span>
                          )}
                        </div>
                        
                        <div className="text-right">
                          <div className="flex items-center text-xs text-gray-500 mb-1">
                            <User className="h-3 w-3 mr-1" />
                            Seller
                          </div>
                          <div className="text-sm font-medium text-gray-700">
                            {item.sellerName}
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="space-y-2">
                        <Button className="w-full bg-blue-600 hover:bg-blue-700" size="sm">
                          <ShoppingCart className="h-4 w-4 mr-2" />
                          Add to Cart
                        </Button>
                        <Button variant="outline" className="w-full" size="sm">
                          Contact Seller
                        </Button>
                      </div>
                    </div>
                  </div>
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
      </div>
    </div>
  );
}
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
      {/* Navigation Header - Mobile First */}
      <nav className="bg-white/95 backdrop-blur-md border-b border-gray-100 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8">
          {/* Mobile Header */}
          <div className="flex items-center justify-between h-14 md:h-16">
            {/* Logo */}
            <div className="flex items-center space-x-2">
              <div className="w-7 h-7 md:w-8 md:h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-sm">
                <Package className="text-white" size={14} />
              </div>
              <span className="text-lg md:text-xl font-semibold text-gray-900">CardSync</span>
            </div>

            {/* Mobile Actions */}
            <div className="flex items-center space-x-2 md:hidden">
              <Button variant="ghost" size="sm" className="p-2">
                <Search className="h-5 w-5" />
              </Button>
              <Button variant="ghost" size="sm" className="p-2">
                <Filter className="h-5 w-5" />
              </Button>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center space-x-8 flex-1 justify-center">
              {/* Category Pills */}
              <div className="flex items-center space-x-2 bg-gray-50 rounded-full p-1">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'Pokemon', label: 'Pokémon' },
                  { key: 'Magic: The Gathering', label: 'Magic' },
                  { key: 'Yu-Gi-Oh!', label: 'Yu-Gi-Oh' }
                ].map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => setSelectedGame(key)}
                    className={`px-4 py-2 text-sm font-medium rounded-full transition-all duration-200 ${
                      selectedGame === key
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Desktop Search & Actions */}
            <div className="hidden md:flex items-center space-x-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search cards..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 w-64 bg-gray-50 border-0 focus:bg-white focus:shadow-sm transition-all"
                />
              </div>
              <Link href="/scanner">
                <Button variant="outline" size="sm" className="rounded-full">
                  <Camera className="h-4 w-4 mr-2" />
                  Sell
                </Button>
              </Link>
              <Link href="/manage">
                <Button size="sm" className="rounded-full bg-blue-600 hover:bg-blue-700">
                  Dashboard
                </Button>
              </Link>
            </div>
          </div>

          {/* Mobile Search Bar */}
          <div className="md:hidden pb-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search for any card..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 w-full bg-gray-50 border-0 rounded-xl h-10"
              />
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section - Apple Style */}
      <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-purple-800 text-white relative overflow-hidden">
        {/* Background Pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,_rgba(255,255,255,0.1)_1px,_transparent_0)] bg-[length:20px_20px] opacity-30"></div>
        
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20">
          <div className="text-center space-y-6 md:space-y-8">
            <h1 className="text-3xl sm:text-4xl md:text-6xl font-system font-bold tracking-tight leading-tight">
              <span className="block">Trade cards.</span>
              <span className="block text-blue-200">With confidence.</span>
            </h1>
            
            <p className="text-lg md:text-xl text-blue-100 max-w-2xl mx-auto leading-relaxed font-light">
              AI-verified pricing meets trusted marketplace. 
              <span className="block mt-2">Discover, buy, and sell with complete confidence.</span>
            </p>

            {/* CTA Buttons - Apple Style */}
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center pt-4">
              <Link href="/scanner">
                <Button 
                  size="lg" 
                  className="w-full sm:w-auto px-8 py-3 bg-white text-blue-600 hover:bg-blue-50 rounded-full font-medium shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5"
                >
                  <Camera className="mr-2" size={18} />
                  Start Selling
                </Button>
              </Link>
              <Button 
                size="lg" 
                variant="outline" 
                className="w-full sm:w-auto px-8 py-3 border-2 border-white/30 text-white hover:bg-white/10 hover:border-white/50 rounded-full font-medium backdrop-blur-sm transition-all duration-300"
              >
                Browse Marketplace
              </Button>
            </div>

            {/* Trust Indicators */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-8 text-sm text-blue-200">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span>AI-Verified Pricing</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                <span>Secure Transactions</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-purple-400 rounded-full animate-pulse"></div>
                <span>Trusted Community</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content - Mobile First Design */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8 py-6 lg:py-8">
        {/* Mobile Category Filters */}
        <div className="lg:hidden mb-6">
          <div className="flex overflow-x-auto pb-2 gap-2 scrollbar-hide">
            {[
              { key: 'all', label: 'All' },
              { key: 'Pokemon', label: 'Pokémon' },
              { key: 'Magic: The Gathering', label: 'Magic' },
              { key: 'Yu-Gi-Oh!', label: 'Yu-Gi-Oh' },
              { key: 'Flesh and Blood', label: 'FAB' },
              { key: 'Disney Lorcana', label: 'Lorcana' },
              { key: 'One Piece', label: 'One Piece' }
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setSelectedGame(key)}
                className={`flex-shrink-0 px-4 py-2 text-sm font-medium rounded-full transition-all duration-200 ${
                  selectedGame === key
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {label}
              </button>
            ))}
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
                    { key: 'One Piece', label: 'One Piece' }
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

            {/* Product Grid - Apple Design */}
            {!isLoading && sortedItems.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
                {sortedItems.map((item) => (
                  <div key={item.id} className="group bg-white rounded-2xl border border-gray-100 hover:border-gray-200 hover:shadow-xl transition-all duration-500 overflow-hidden transform hover:-translate-y-1">
                    {/* Product Image */}
                    <div className="aspect-[4/5] bg-gradient-to-br from-gray-50 to-gray-100 relative overflow-hidden">
                      {item.cardImage ? (
                        <img
                          src={item.cardImage}
                          alt={item.cardName}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Package className="h-20 w-20 text-gray-300" />
                        </div>
                      )}
                      
                      {/* Floating Badges */}
                      <div className="absolute top-4 left-4">
                        <div className={`px-3 py-1.5 rounded-full text-xs font-medium backdrop-blur-md ${getConditionColor(item.condition)}`}>
                          {item.condition}
                        </div>
                      </div>
                      
                      {item.quantity > 1 && (
                        <div className="absolute top-4 right-4">
                          <div className="bg-black/70 backdrop-blur-md text-white px-3 py-1.5 rounded-full text-xs font-medium">
                            {item.quantity} available
                          </div>
                        </div>
                      )}

                      {/* Interactive Overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-all duration-300">
                        <div className="absolute bottom-4 left-4 right-4">
                          <Button 
                            variant="secondary" 
                            size="sm" 
                            className="w-full bg-white/90 backdrop-blur-md hover:bg-white text-gray-900 rounded-xl shadow-lg"
                          >
                            Quick View
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Product Info */}
                    <div className="p-5 space-y-4">
                      {/* Game & Metadata */}
                      <div className="flex items-center justify-between">
                        <div className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-lg text-xs font-medium">
                          {item.game}
                        </div>
                        <div className="flex items-center text-xs text-gray-500">
                          <User className="h-3 w-3 mr-1" />
                          {item.sellerName}
                        </div>
                      </div>

                      {/* Card Details */}
                      <div className="space-y-2">
                        <h3 className="font-semibold text-gray-900 text-lg leading-tight line-clamp-2">
                          {item.cardName}
                        </h3>
                        
                        <p className="text-sm text-gray-600">
                          {item.setName !== 'Unknown' ? item.setName : 'Unknown Set'}
                        </p>
                      </div>

                      {/* Pricing */}
                      <div className="space-y-1">
                        <div className="text-2xl font-bold text-gray-900">
                          {formatPrice(item.salePrice || item.estimatedValue)}
                        </div>
                        {item.salePrice && item.estimatedValue && item.salePrice !== item.estimatedValue && (
                          <div className="text-sm text-gray-500 line-through">
                            {formatPrice(item.estimatedValue)}
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="space-y-3 pt-2">
                        <Button 
                          className="w-full bg-blue-600 hover:bg-blue-700 rounded-xl h-11 font-medium shadow-sm hover:shadow-md transition-all duration-200" 
                          size="lg"
                        >
                          <ShoppingCart className="h-4 w-4 mr-2" />
                          Add to Cart
                        </Button>
                        <Button 
                          variant="outline" 
                          className="w-full rounded-xl h-11 font-medium border-gray-200 hover:bg-gray-50 transition-all duration-200" 
                          size="lg"
                        >
                          Contact Seller
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Results Summary and Load More */}
            {sortedItems.length > 0 && (
              <div className="mt-12 space-y-6">
                <div className="text-center">
                  <p className="text-gray-600 mb-6">
                    Showing {sortedItems.length} of {marketplaceItems.length} items
                  </p>
                  {/* Future: Load More Button */}
                  <Button variant="outline" size="lg" className="px-8">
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
                <span className="text-xl font-bold">CardSync</span>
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
              © 2025 CardSync. All rights reserved.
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
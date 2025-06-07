import { useState } from 'react';
import { useRoute, Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { 
  ArrowLeft, 
  Star, 
  Store, 
  Calendar, 
  Badge as BadgeIcon,
  Truck,
  Shield,
  Users,
  Package,
  Heart,
  Grid3X3,
  List,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Clock,
  Award,
  MessageCircle,
  Share2,
  MoreHorizontal,
  CheckCircle,
  ThumbsUp,
  ShoppingCart,
  User,
  LogOut
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface SellerData {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  profileImageUrl?: string;
  createdAt: string;
  totalCards: number;
  totalSales: number;
  rating: number;
  reviewCount: number;
}

interface SellerCard {
  id: number;
  cardName: string;
  setName: string;
  game: string;
  condition: string;
  estimatedValue: number;
  salePrice?: number;
  cardImage?: string;
  createdAt: string;
}

export default function SellerStore() {
  const [, params] = useRoute('/seller/:id');
  const sellerId = params?.id;
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [filterGame, setFilterGame] = useState('all');
  const [filterCondition, setFilterCondition] = useState('all');
  const [priceRange, setPriceRange] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isFollowing, setIsFollowing] = useState(false);

  const { data: user } = useQuery({ queryKey: ['/api/auth/user'] });

  const { data: seller, isLoading: sellerLoading } = useQuery<SellerData>({
    queryKey: [`/api/sellers/${sellerId}`],
    enabled: !!sellerId
  });

  const { data: sellerCards = [], isLoading: cardsLoading } = useQuery<SellerCard[]>({
    queryKey: [`/api/sellers/${sellerId}/cards`],
    enabled: !!sellerId
  });

  if (sellerLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Loading seller information...</p>
        </div>
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Store className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Seller Not Found</h2>
          <p className="text-gray-600 mb-6">The seller you're looking for doesn't exist.</p>
          <Link href="/">
            <Button>Return Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const memberSince = new Date(seller.createdAt).getFullYear();
  const positiveRating = seller.reviewCount > 0 ? ((seller.rating / 5) * 100).toFixed(1) : 0;

  // Enhanced filtering and sorting system
  const filteredCards = sellerCards.filter(card => {
    const matchesSearch = card.cardName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         card.setName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         card.game.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGame = filterGame === 'all' || card.game === filterGame;
    const matchesCondition = filterCondition === 'all' || card.condition === filterCondition;
    const matchesCategory = selectedCategory === 'all' || card.game === selectedCategory;
    
    let matchesPrice = true;
    if (priceRange !== 'all') {
      const price = card.salePrice || card.estimatedValue / 100;
      switch (priceRange) {
        case 'under-25': matchesPrice = price < 25; break;
        case '25-100': matchesPrice = price >= 25 && price <= 100; break;
        case '100-500': matchesPrice = price >= 100 && price <= 500; break;
        case 'over-500': matchesPrice = price > 500; break;
      }
    }
    
    return matchesSearch && matchesGame && matchesCondition && matchesCategory && matchesPrice;
  }).sort((a, b) => {
    switch (sortBy) {
      case 'price-low': return (a.salePrice || a.estimatedValue / 100) - (b.salePrice || b.estimatedValue / 100);
      case 'price-high': return (b.salePrice || b.estimatedValue / 100) - (a.salePrice || a.estimatedValue / 100);
      case 'name': return a.cardName.localeCompare(b.cardName);
      case 'oldest': return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      default: return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(); // newest
    }
  });

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilterGame('all');
    setFilterCondition('all');
    setPriceRange('all');
    setSelectedCategory('all');
  };

  const uniqueGames = Array.from(new Set(sellerCards.map(card => card.game)));
  const uniqueConditions = Array.from(new Set(sellerCards.map(card => card.condition)));

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Main Navigation Header */}
      <nav className="bg-white dark:bg-gray-900 sticky top-0 z-50 border-b border-gray-100 dark:border-gray-700">
        {/* Mobile Navigation */}
        <div className="lg:hidden px-4 py-2">
          <div className="flex items-center justify-between h-12">
            <div className="flex items-center space-x-2">
              <Link href="/">
                <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                  <Package className="text-white" size={16} />
                </div>
              </Link>
              <Link href="/">
                <span className="text-xl font-bold text-gray-900 dark:text-white">CardSync</span>
              </Link>
            </div>
            <div className="flex items-center space-x-1">
              <Button variant="ghost" size="sm" className="p-3 rounded-full">
                <ShoppingCart className="h-6 w-6" />
              </Button>
              {user ? (
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => window.location.href = "/api/logout"}
                  className="p-3 rounded-full"
                >
                  <LogOut className="h-6 w-6" />
                </Button>
              ) : (
                <Button variant="ghost" size="sm" className="p-3 rounded-full">
                  <User className="h-6 w-6" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Navigation */}
        <div className="hidden lg:block">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16">
              <div className="flex items-center space-x-8">
                <Link href="/" className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                    <Package className="text-white" size={16} />
                  </div>
                  <span className="text-xl font-bold text-gray-900 dark:text-white">CardSync</span>
                </Link>
                
                <nav className="flex space-x-8">
                  <Link href="/" className="text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 font-medium">
                    Marketplace
                  </Link>
                  <Link href="/collection" className="text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 font-medium">
                    My Collection
                  </Link>
                  <Link href="/manage" className="text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 font-medium">
                    Sell
                  </Link>
                </nav>
              </div>

              <div className="flex items-center space-x-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Search cards, sets, games..."
                    className="pl-10 w-64"
                  />
                </div>
                
                <Button variant="ghost" size="sm">
                  <ShoppingCart className="h-5 w-5" />
                </Button>
                
                {user ? (
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {(user as any).firstName || 'User'}
                    </span>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => window.location.href = "/api/logout"}
                    >
                      <LogOut className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <Button variant="outline">
                    Sign In
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Seller Store Mobile Header */}
      <div className="lg:hidden sticky top-16 z-40 bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl border-b border-gray-200 dark:border-gray-700">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-3">
              <Link href="/">
                <Button variant="ghost" size="sm" className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg font-bold text-gray-900 dark:text-white">{seller.firstName || 'User'}'s Store</h1>
                <div className="flex items-center space-x-2">
                  <p className="text-sm text-gray-500 dark:text-gray-400">{seller.totalCards || 0} items</p>
                  <span className="text-xs">•</span>
                  <div className="flex items-center space-x-1">
                    <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                    <span className="text-xs text-gray-600 dark:text-gray-400">{seller.rating > 0 ? seller.rating.toFixed(1) : 'New'}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-1">
              <Button variant="ghost" size="sm" onClick={() => setIsFollowing(!isFollowing)} className="relative">
                <Heart className={`h-5 w-5 transition-colors ${isFollowing ? 'fill-red-500 text-red-500' : 'text-gray-400'}`} />
                {isFollowing && <div className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full"></div>}
              </Button>
              <Button variant="ghost" size="sm">
                <Share2 className="h-5 w-5" />
              </Button>
              <Button variant="ghost" size="sm">
                <MoreHorizontal className="h-5 w-5" />
              </Button>
            </div>
          </div>
          
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search this store..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-12 py-3 bg-gray-100 dark:bg-gray-800 border-none rounded-2xl text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 lg:py-12">
        {/* Desktop Back Button */}
        <div className="hidden lg:block mb-6">
          <Link href="/">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Marketplace
            </Button>
          </Link>
        </div>

        {/* Premium Desktop Seller Profile */}
        <div className="hidden lg:block bg-white dark:bg-gray-800 rounded-3xl shadow-xl border border-gray-100 dark:border-gray-700 mb-8 overflow-hidden">
          <div className="h-48 bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent"></div>
            <div className="absolute inset-0 opacity-20 bg-white/10"></div>
            
            <div className="absolute top-6 right-6 flex space-x-3">
              <Button 
                variant="secondary" 
                size="sm" 
                onClick={() => setIsFollowing(!isFollowing)}
                className="bg-white/20 backdrop-blur-md border-white/30 text-white hover:bg-white/30 transition-all duration-300"
              >
                <Heart className={`h-4 w-4 mr-2 transition-colors ${isFollowing ? 'fill-red-400 text-red-400' : ''}`} />
                {isFollowing ? 'Following' : 'Follow'}
              </Button>
              <Button variant="secondary" size="sm" className="bg-white/20 backdrop-blur-md border-white/30 text-white hover:bg-white/30">
                <Share2 className="h-4 w-4 mr-2" />
                Share
              </Button>
            </div>

            <div className="absolute bottom-6 left-6 text-white">
              <div className="flex items-center space-x-4">
                <div className="text-center">
                  <div className="text-2xl font-bold">{seller.totalCards || 0}</div>
                  <div className="text-xs opacity-80">Items</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{seller.totalSales || 0}</div>
                  <div className="text-xs opacity-80">Sold</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{positiveRating}%</div>
                  <div className="text-xs opacity-80">Positive</div>
                </div>
              </div>
            </div>
          </div>

          <div className="p-8">
            <div className="flex items-start justify-between -mt-20 relative z-10 mb-8">
              <div className="flex items-end space-x-6">
                <Avatar className="w-32 h-32 border-4 border-white dark:border-gray-800 shadow-2xl">
                  <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-4xl font-bold">
                    {seller.firstName?.charAt(0) || 'U'}{seller.lastName?.charAt(0) || ''}
                  </AvatarFallback>
                </Avatar>
                
                <div className="pb-4">
                  <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
                    {seller.firstName || 'Unknown'} {seller.lastName || 'User'}
                  </h1>
                  <p className="text-gray-600 dark:text-gray-400 text-lg mb-3">Professional Card Dealer</p>
                  
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                      <div className="flex text-yellow-400">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className={`h-6 w-6 ${i < Math.floor(seller.rating || 0) ? 'fill-current' : 'text-gray-300'}`} />
                        ))}
                      </div>
                      <span className="text-gray-700 dark:text-gray-300 font-semibold text-lg">
                        {seller.rating > 0 ? seller.rating.toFixed(1) : 'New'} 
                      </span>
                      <span className="text-gray-500 dark:text-gray-400">
                        ({seller.reviewCount || 0} reviews)
                      </span>
                    </div>
                    
                    <Separator orientation="vertical" className="h-6" />
                    
                    <div className="flex items-center space-x-2 text-gray-600 dark:text-gray-400">
                      <Calendar className="h-5 w-5" />
                      <span>Joined {memberSince}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex space-x-3 pt-16">
                <Button className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-6">
                  <MessageCircle className="h-5 w-5 mr-2" />
                  Contact Seller
                </Button>
                <Button variant="outline" className="border-gray-300 dark:border-gray-600">
                  <Store className="h-5 w-5 mr-2" />
                  Store Info
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-6 mb-8 p-6 bg-gray-50 dark:bg-gray-700/50 rounded-2xl">
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600 mb-1">{positiveRating}%</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Positive Feedback</div>
                <div className="text-xs text-gray-500 dark:text-gray-500 mt-1">Last 12 months</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600 mb-1">{seller.totalSales || 0}</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Items Sold</div>
                <div className="text-xs text-gray-500 dark:text-gray-500 mt-1">All time</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-1">{seller.totalCards || 0}</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Active Listings</div>
                <div className="text-xs text-gray-500 dark:text-gray-500 mt-1">Available now</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-orange-600 mb-1">24h</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Avg Response</div>
                <div className="text-xs text-gray-500 dark:text-gray-500 mt-1">Typically replies</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-red-600 mb-1">99%</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Ship Rate</div>
                <div className="text-xs text-gray-500 dark:text-gray-500 mt-1">On time delivery</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Badge className="bg-gradient-to-r from-green-100 to-emerald-100 text-green-800 px-4 py-2 text-sm font-medium">
                <CheckCircle className="h-4 w-4 mr-2" />
                Verified Identity
              </Badge>
              <Badge className="bg-gradient-to-r from-blue-100 to-cyan-100 text-blue-800 px-4 py-2 text-sm font-medium">
                <Truck className="h-4 w-4 mr-2" />
                Fast & Free Shipping
              </Badge>
              <Badge className="bg-gradient-to-r from-purple-100 to-violet-100 text-purple-800 px-4 py-2 text-sm font-medium">
                <Shield className="h-4 w-4 mr-2" />
                Top Rated Seller
              </Badge>
              <Badge className="bg-gradient-to-r from-orange-100 to-amber-100 text-orange-800 px-4 py-2 text-sm font-medium">
                <Award className="h-4 w-4 mr-2" />
                Power Seller Plus
              </Badge>
              <Badge className="bg-gradient-to-r from-pink-100 to-rose-100 text-pink-800 px-4 py-2 text-sm font-medium">
                <ThumbsUp className="h-4 w-4 mr-2" />
                Customer Choice
              </Badge>
            </div>
          </div>
        </div>

        {/* Mobile Quick Stats */}
        <div className="lg:hidden mb-6">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 mb-4 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{seller.totalCards || 0}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Items</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">{positiveRating}%</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Positive</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">{seller.totalSales || 0}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Sold</div>
              </div>
            </div>
          </div>

          {/* Mobile Category Filters */}
          <div className="mb-4">
            <div className="flex overflow-x-auto pb-3 gap-2 scrollbar-hide px-4 -mx-4">
              {[
                { key: 'all', label: 'All Games' },
                { key: 'Pokemon', label: 'Pokémon' },
                { key: 'Magic: The Gathering', label: 'Magic' },
                { key: 'Yu-Gi-Oh!', label: 'Yu-Gi-Oh' },
                { key: 'Flesh and Blood', label: 'FAB' },
                { key: 'Disney Lorcana', label: 'Lorcana' },
                { key: 'One Piece', label: 'One Piece' },
                ...uniqueGames.filter(game => !['Pokemon', 'Magic: The Gathering', 'Yu-Gi-Oh!', 'Flesh and Blood', 'Disney Lorcana', 'One Piece'].includes(game))
                  .map(game => ({ key: game, label: game }))
              ].map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setSelectedCategory(key)}
                  className={`flex-shrink-0 px-6 py-3 text-sm font-medium rounded-full transition-all duration-200 touch-target ${
                    selectedCategory === key
                      ? 'bg-blue-600 text-white shadow-lg'
                      : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 hover:border-blue-300 dark:hover:border-blue-500'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          
          {/* Mobile Filter Bar */}
          <div className="flex items-center space-x-2 mb-4">
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="flex-1 h-12 rounded-xl border-gray-200 dark:border-gray-700">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">✨ Newest First</SelectItem>
                <SelectItem value="price-low">💰 Price: Low to High</SelectItem>
                <SelectItem value="price-high">💎 Price: High to Low</SelectItem>
                <SelectItem value="name">🔤 Name A-Z</SelectItem>
              </SelectContent>
            </Select>
            
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="lg" className="h-12 px-4 rounded-xl border-gray-200 dark:border-gray-700">
                  <SlidersHorizontal className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent className="w-full max-w-md">
                <SheetHeader>
                  <SheetTitle className="text-xl font-bold">Advanced Filters</SheetTitle>
                </SheetHeader>
                <div className="space-y-8 mt-8">
                  <div>
                    <label className="text-sm font-semibold mb-3 block text-gray-900 dark:text-white">Category</label>
                    <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                      <SelectTrigger className="h-12 rounded-xl">
                        <SelectValue placeholder="All Categories" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">🎮 All Games</SelectItem>
                        <SelectItem value="Pokemon">🎯 Pokémon</SelectItem>
                        <SelectItem value="Magic: The Gathering">🪄 Magic: The Gathering</SelectItem>
                        <SelectItem value="Yu-Gi-Oh!">⚔️ Yu-Gi-Oh!</SelectItem>
                        <SelectItem value="Flesh and Blood">🩸 Flesh and Blood</SelectItem>
                        <SelectItem value="Disney Lorcana">✨ Disney Lorcana</SelectItem>
                        <SelectItem value="One Piece">🏴‍☠️ One Piece</SelectItem>
                        {uniqueGames.filter(game => !['Pokemon', 'Magic: The Gathering', 'Yu-Gi-Oh!', 'Flesh and Blood', 'Disney Lorcana', 'One Piece'].includes(game))
                          .map(game => (
                            <SelectItem key={game} value={game}>{game}</SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-sm font-semibold mb-3 block text-gray-900 dark:text-white">Condition</label>
                    <Select value={filterCondition} onValueChange={setFilterCondition}>
                      <SelectTrigger className="h-12 rounded-xl">
                        <SelectValue placeholder="All Conditions" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">✨ All Conditions</SelectItem>
                        <SelectItem value="Near Mint">💎 Near Mint</SelectItem>
                        <SelectItem value="Lightly Played">⭐ Lightly Played</SelectItem>
                        <SelectItem value="Moderately Played">📋 Moderately Played</SelectItem>
                        <SelectItem value="Heavily Played">🔧 Heavily Played</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <label className="text-sm font-semibold mb-3 block text-gray-900 dark:text-white">Price Range</label>
                    <Select value={priceRange} onValueChange={setPriceRange}>
                      <SelectTrigger className="h-12 rounded-xl">
                        <SelectValue placeholder="All Prices" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">💸 All Prices</SelectItem>
                        <SelectItem value="under-25">💵 Under $25</SelectItem>
                        <SelectItem value="25-100">💰 $25 - $100</SelectItem>
                        <SelectItem value="100-500">💎 $100 - $500</SelectItem>
                        <SelectItem value="over-500">👑 Over $500</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {(selectedCategory !== 'all' || filterCondition !== 'all' || priceRange !== 'all' || searchQuery) && (
                    <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                      <Button 
                        variant="outline" 
                        onClick={clearAllFilters}
                        className="w-full h-12 rounded-xl"
                      >
                        🧹 Clear All Filters
                      </Button>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
            
            <Button
              variant={viewMode === 'grid' ? 'default' : 'outline'}
              size="lg"
              onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
              className="h-12 px-4 rounded-xl"
            >
              {viewMode === 'grid' ? <List className="h-5 w-5" /> : <Grid3X3 className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Desktop Layout with Sidebar */}
        <div className="hidden lg:flex gap-8">
          {/* Desktop Filter Sidebar */}
          <div className="w-80 flex-shrink-0">
            <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 shadow-sm sticky top-8">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Filters</h2>
                {(searchQuery || filterGame !== 'all' || filterCondition !== 'all' || priceRange !== 'all' || selectedCategory !== 'all') && (
                  <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                    Clear All
                  </Button>
                )}
              </div>

              <div className="space-y-6">
                <div>
                  <label className="text-sm font-medium text-gray-900 dark:text-white mb-3 block">Search</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search items..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-900 dark:text-white mb-3 block">Category</label>
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Games</SelectItem>
                      <SelectItem value="Pokemon">Pokémon</SelectItem>
                      <SelectItem value="Magic: The Gathering">Magic: The Gathering</SelectItem>
                      <SelectItem value="Yu-Gi-Oh!">Yu-Gi-Oh!</SelectItem>
                      <SelectItem value="Flesh and Blood">Flesh and Blood</SelectItem>
                      <SelectItem value="Disney Lorcana">Disney Lorcana</SelectItem>
                      <SelectItem value="One Piece">One Piece</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-900 dark:text-white mb-3 block">Condition</label>
                  <Select value={filterCondition} onValueChange={setFilterCondition}>
                    <SelectTrigger>
                      <SelectValue placeholder="All Conditions" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Conditions</SelectItem>
                      <SelectItem value="Near Mint">Near Mint</SelectItem>
                      <SelectItem value="Lightly Played">Lightly Played</SelectItem>
                      <SelectItem value="Moderately Played">Moderately Played</SelectItem>
                      <SelectItem value="Heavily Played">Heavily Played</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-900 dark:text-white mb-3 block">Price Range</label>
                  <Select value={priceRange} onValueChange={setPriceRange}>
                    <SelectTrigger>
                      <SelectValue placeholder="All Prices" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Prices</SelectItem>
                      <SelectItem value="under-25">Under $25</SelectItem>
                      <SelectItem value="25-100">$25 - $100</SelectItem>
                      <SelectItem value="100-500">$100 - $500</SelectItem>
                      <SelectItem value="over-500">Over $500</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-900 dark:text-white mb-3 block">Sort By</label>
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="newest">Newest First</SelectItem>
                      <SelectItem value="oldest">Oldest First</SelectItem>
                      <SelectItem value="price-low">Price: Low to High</SelectItem>
                      <SelectItem value="price-high">Price: High to Low</SelectItem>
                      <SelectItem value="name">Name A-Z</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-900 dark:text-white mb-3 block">View Mode</label>
                  <div className="flex items-center space-x-1 border rounded-lg p-1">
                    <Button
                      variant={viewMode === 'grid' ? 'default' : 'ghost'}
                      size="sm"
                      onClick={() => setViewMode('grid')}
                      className="flex-1"
                    >
                      <Grid3X3 className="h-4 w-4 mr-2" />
                      Grid
                    </Button>
                    <Button
                      variant={viewMode === 'list' ? 'default' : 'ghost'}
                      size="sm"
                      onClick={() => setViewMode('list')}
                      className="flex-1"
                    >
                      <List className="h-4 w-4 mr-2" />
                      List
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1">
            <Tabs defaultValue="items" className="space-y-6">
              <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 shadow-sm">
                <TabsList className="grid w-full max-w-md grid-cols-3 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl">
                  <TabsTrigger value="items" className="relative font-medium rounded-lg">
                    Items ({filteredCards.length})
                    {filteredCards.length !== sellerCards.length && (
                      <Badge className="ml-2 bg-blue-100 text-blue-800 text-xs">
                        Filtered
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="reviews" className="font-medium rounded-lg">Reviews ({seller.reviewCount})</TabsTrigger>
                  <TabsTrigger value="about" className="font-medium rounded-lg">About Store</TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="items">
                {cardsLoading ? (
                  <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-gray-600 mt-4">Loading cards...</p>
                  </div>
                ) : filteredCards.length > 0 ? (
                  <>
                    <div className="flex items-center justify-between mb-6 px-1">
                      <p className="text-sm text-gray-600">
                        Showing {filteredCards.length} of {sellerCards.length} items
                        {searchQuery && ` for "${searchQuery}"`}
                      </p>
                      {(searchQuery || filterGame !== 'all' || filterCondition !== 'all' || priceRange !== 'all' || selectedCategory !== 'all') && (
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={clearAllFilters}
                        >
                          Clear Filters
                        </Button>
                      )}
                    </div>

                    <div className={`grid gap-4 ${
                      viewMode === 'grid' 
                        ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3' 
                        : 'grid-cols-1'
                    }`}>
                      {filteredCards.map((card) => (
                        <Link key={card.id} href={`/product/${card.id}`}>
                          <Card className={`group hover:shadow-xl transition-all duration-300 hover:scale-[1.02] cursor-pointer border-0 shadow-md ${
                            viewMode === 'list' ? 'flex-row flex overflow-hidden' : ''
                          }`}>
                            <div className={`${viewMode === 'list' ? 'w-32 h-32 flex-shrink-0' : 'aspect-[3/4]'} bg-gray-100 rounded-lg overflow-hidden relative`}>
                              {card.cardImage ? (
                                <img
                                  src={card.cardImage}
                                  alt={card.cardName}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200">
                                  <Package className="h-8 w-8 text-gray-400" />
                                </div>
                              )}
                              
                              <div className="absolute top-2 left-2">
                                <Badge className="bg-green-500 text-white text-xs px-2 py-1">
                                  <TrendingUp className="h-3 w-3 mr-1" />
                                  New
                                </Badge>
                              </div>
                            </div>
                            
                            <CardContent className={`${viewMode === 'list' ? 'flex-1 p-4' : 'p-3'}`}>
                              <div className={`${viewMode === 'list' ? 'flex items-center justify-between h-full' : 'space-y-2'}`}>
                                <div className={`${viewMode === 'list' ? 'flex-1' : ''}`}>
                                  <h3 className={`font-semibold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-2 ${
                                    viewMode === 'list' ? 'text-lg mb-1' : 'text-sm mb-1'
                                  }`}>
                                    {card.cardName}
                                  </h3>
                                  
                                  <div className="flex items-center space-x-2 mb-2">
                                    <Badge variant="outline" className="text-xs">
                                      {card.game}
                                    </Badge>
                                    <span className="text-xs text-gray-500">•</span>
                                    <span className="text-xs text-gray-500">{card.setName}</span>
                                  </div>
                                  
                                  {viewMode === 'list' && (
                                    <p className="text-sm text-gray-600 mb-2">
                                      Condition: {card.condition}
                                    </p>
                                  )}
                                </div>
                                
                                <div className={`${viewMode === 'list' ? 'text-right ml-4' : 'flex items-center justify-between'}`}>
                                  <div className={`${viewMode === 'list' ? 'mb-2' : ''}`}>
                                    <span className={`font-bold text-gray-900 ${viewMode === 'list' ? 'text-xl' : 'text-lg'}`}>
                                      ${(card.salePrice || card.estimatedValue / 100).toFixed(2)}
                                    </span>
                                    {viewMode === 'list' && (
                                      <p className="text-sm text-gray-500">Free shipping</p>
                                    )}
                                  </div>
                                  
                                  {viewMode === 'grid' && (
                                    <Badge 
                                      variant="secondary" 
                                      className={`${
                                        card.condition === 'Near Mint' ? 'bg-green-100 text-green-800' :
                                        card.condition === 'Lightly Played' ? 'bg-yellow-100 text-yellow-800' :
                                        card.condition === 'Moderately Played' ? 'bg-orange-100 text-orange-800' :
                                        'bg-red-100 text-red-800'
                                      } text-xs`}
                                    >
                                      {card.condition}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                              
                              {viewMode === 'list' && (
                                <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                                  <div className="flex items-center space-x-4 text-xs text-gray-500">
                                    <div className="flex items-center space-x-1">
                                      <Clock className="h-3 w-3" />
                                      <span>Listed {new Date(card.createdAt).toLocaleDateString()}</span>
                                    </div>
                                    <div className="flex items-center space-x-1">
                                      <ThumbsUp className="h-3 w-3" />
                                      <span>99% positive</span>
                                    </div>
                                  </div>
                                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                                    Buy Now
                                  </Button>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        </Link>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="text-center py-16">
                    <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">No Items Listed</h3>
                    <p className="text-gray-600">This seller hasn't listed any cards yet.</p>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="reviews">
                <div className="text-center py-12">
                  <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">No Reviews Yet</h3>
                  <p className="text-gray-600">Be the first to review this seller.</p>
                </div>
              </TabsContent>

              <TabsContent value="about">
                <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                  <h3 className="text-xl font-bold text-gray-900 mb-4">About This Store</h3>
                  <div className="space-y-4 text-gray-600">
                    <p>Professional trading card dealer specializing in high-quality collectibles across multiple gaming franchises.</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-2">Shipping Policy</h4>
                        <p className="text-sm">Fast and secure shipping with tracking. Most orders ship within 24 hours.</p>
                      </div>
                      <div>
                        <h4 className="font-semibold text-gray-900 mb-2">Return Policy</h4>
                        <p className="text-sm">30-day return policy for items not as described. Customer satisfaction guaranteed.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* Mobile Content */}
        <Tabs defaultValue="items" className="lg:hidden space-y-6">
          <TabsContent value="items">
            {cardsLoading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-gray-600 mt-4">Loading cards...</p>
              </div>
            ) : filteredCards.length > 0 ? (
              <>
                <div className="flex items-center justify-between mb-6 px-1">
                  <p className="text-sm text-gray-600">
                    Showing {filteredCards.length} of {sellerCards.length} items
                    {searchQuery && ` for "${searchQuery}"`}
                  </p>
                  {(searchQuery || filterCondition !== 'all' || priceRange !== 'all' || selectedCategory !== 'all') && (
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={clearAllFilters}
                    >
                      Clear Filters
                    </Button>
                  )}
                </div>

                <div className={`grid gap-4 ${
                  viewMode === 'grid' 
                    ? 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3' 
                    : 'grid-cols-1'
                }`}>
                  {filteredCards.map((card) => (
                    <Link key={card.id} href={`/product/${card.id}`}>
                      <Card className={`group hover:shadow-xl transition-all duration-300 hover:scale-[1.02] cursor-pointer border-0 shadow-md ${
                        viewMode === 'list' ? 'flex-row flex overflow-hidden' : ''
                      }`}>
                        <div className={`${viewMode === 'list' ? 'w-32 h-32 flex-shrink-0' : 'aspect-[3/4]'} bg-gray-100 rounded-lg overflow-hidden relative`}>
                          {card.cardImage ? (
                            <img
                              src={card.cardImage}
                              alt={card.cardName}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200">
                              <Package className="h-8 w-8 text-gray-400" />
                            </div>
                          )}
                          
                          <div className="absolute top-2 left-2">
                            <Badge className="bg-green-500 text-white text-xs px-2 py-1">
                              <TrendingUp className="h-3 w-3 mr-1" />
                              New
                            </Badge>
                          </div>
                        </div>
                        
                        <CardContent className={`${viewMode === 'list' ? 'flex-1 p-4' : 'p-3'}`}>
                          <div className={`${viewMode === 'list' ? 'flex items-center justify-between h-full' : 'space-y-2'}`}>
                            <div className={`${viewMode === 'list' ? 'flex-1' : ''}`}>
                              <h3 className={`font-semibold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-2 ${
                                viewMode === 'list' ? 'text-lg mb-1' : 'text-sm mb-1'
                              }`}>
                                {card.cardName}
                              </h3>
                              
                              <div className="flex items-center space-x-2 mb-2">
                                <Badge variant="outline" className="text-xs">
                                  {card.game}
                                </Badge>
                                <span className="text-xs text-gray-500">•</span>
                                <span className="text-xs text-gray-500">{card.setName}</span>
                              </div>
                              
                              {viewMode === 'list' && (
                                <p className="text-sm text-gray-600 mb-2">
                                  Condition: {card.condition}
                                </p>
                              )}
                            </div>
                            
                            <div className={`${viewMode === 'list' ? 'text-right ml-4' : 'flex items-center justify-between'}`}>
                              <div className={`${viewMode === 'list' ? 'mb-2' : ''}`}>
                                <span className={`font-bold text-gray-900 ${viewMode === 'list' ? 'text-xl' : 'text-lg'}`}>
                                  ${(card.salePrice || card.estimatedValue / 100).toFixed(2)}
                                </span>
                                {viewMode === 'list' && (
                                  <p className="text-sm text-gray-500">Free shipping</p>
                                )}
                              </div>
                              
                              {viewMode === 'grid' && (
                                <Badge 
                                  variant="secondary" 
                                  className={`${
                                    card.condition === 'Near Mint' ? 'bg-green-100 text-green-800' :
                                    card.condition === 'Lightly Played' ? 'bg-yellow-100 text-yellow-800' :
                                    card.condition === 'Moderately Played' ? 'bg-orange-100 text-orange-800' :
                                    'bg-red-100 text-red-800'
                                  } text-xs`}
                                >
                                  {card.condition}
                                </Badge>
                              )}
                            </div>
                          </div>
                          
                          {viewMode === 'list' && (
                            <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                              <div className="flex items-center space-x-4 text-xs text-gray-500">
                                <div className="flex items-center space-x-1">
                                  <Clock className="h-3 w-3" />
                                  <span>Listed {new Date(card.createdAt).toLocaleDateString()}</span>
                                </div>
                                <div className="flex items-center space-x-1">
                                  <ThumbsUp className="h-3 w-3" />
                                  <span>99% positive</span>
                                </div>
                              </div>
                              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                                Buy Now
                              </Button>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-16">
                <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No Items Listed</h3>
                <p className="text-gray-600">This seller hasn't listed any cards yet.</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
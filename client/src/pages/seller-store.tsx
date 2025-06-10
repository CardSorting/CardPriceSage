import { useState } from 'react';
import { useRoute, Link } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { createProductSlug, parseSellerSlug } from '@/../../shared/utils';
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
  user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
    profileImageUrl?: string | null;
    createdAt: string;
    storeName?: string | null;
  };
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
  const [, sellerParams] = useRoute('/seller/:slug');
  const [, storeParams] = useRoute('/store/:storeName');
  
  // Determine if we're using seller ID or store name routing
  const isStoreRoute = !!storeParams?.storeName;
  const sellerId = (() => {
    if (sellerParams?.slug) {
      const parsed = parseSellerSlug(sellerParams.slug);
      return parsed?.id;
    }
    return null;
  })();
  const storeName = storeParams?.storeName;
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [filterGame, setFilterGame] = useState('all');

  const [priceRange, setPriceRange] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isFollowing, setIsFollowing] = useState(false);

  const { isAuthenticated } = useAuth();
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

  const { data: user } = useQuery({ queryKey: ['/api/auth/user'] });

  const { data: seller, isLoading: sellerLoading } = useQuery<SellerData>({
    queryKey: isStoreRoute ? [`/api/store/${storeName}`] : [`/api/sellers/${sellerId}`],
    enabled: !!(isStoreRoute ? storeName : sellerId)
  });

  const { data: sellerCards = [], isLoading: cardsLoading } = useQuery<SellerCard[]>({
    queryKey: isStoreRoute ? [`/api/store/${storeName}/cards`] : [`/api/sellers/${sellerId}/cards`],
    enabled: !!(isStoreRoute ? storeName : sellerId)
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

  const memberSince = new Date(seller.user.createdAt).getFullYear();
  const positiveRating = seller.reviewCount > 0 ? ((seller.rating / 5) * 100).toFixed(1) : 0;

  // Enhanced filtering and sorting system
  const filteredCards = sellerCards.filter(card => {
    const matchesSearch = card.cardName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         card.setName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         card.game.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGame = filterGame === 'all' || card.game === filterGame;
    const matchesCategory = selectedCategory === 'all' || card.game === selectedCategory;
    
    let matchesPrice = true;
    if (priceRange !== 'all') {
      const price = (card.salePrice || card.estimatedValue) / 100;
      switch (priceRange) {
        case 'under-25': matchesPrice = price < 25; break;
        case '25-100': matchesPrice = price >= 25 && price <= 100; break;
        case '100-500': matchesPrice = price >= 100 && price <= 500; break;
        case 'over-500': matchesPrice = price > 500; break;
      }
    }
    
    return matchesSearch && matchesGame && matchesCategory && matchesPrice;
  }).sort((a, b) => {
    switch (sortBy) {
      case 'price-low': return ((a.salePrice || a.estimatedValue) / 100) - ((b.salePrice || b.estimatedValue) / 100);
      case 'price-high': return ((b.salePrice || b.estimatedValue) / 100) - ((a.salePrice || a.estimatedValue) / 100);
      case 'name': return a.cardName.localeCompare(b.cardName);
      case 'oldest': return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      default: return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(); // newest
    }
  });

  const clearAllFilters = () => {
    setSearchQuery('');
    setFilterGame('all');
    setPriceRange('all');
    setSelectedCategory('all');
  };

  const uniqueGames = Array.from(new Set(sellerCards.map(card => card.game)));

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
                <span className="text-xl font-bold text-gray-900 dark:text-white">PlayMoreTCG</span>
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
                  <span className="text-xl font-bold text-gray-900 dark:text-white">PlayMoreTCG</span>
                </Link>
                
                <nav className="flex space-x-8">
                  <Link href="/" className="text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 font-medium">
                    Marketplace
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

      {/* Minimalist Mobile Header */}
      <div className="lg:hidden sticky top-16 z-40 bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800">
        <div className="px-4 py-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <Link href="/">
                <Button variant="ghost" size="sm" className="p-2">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg font-semibold text-gray-900 dark:text-white">{seller.user.firstName || 'User'}</h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">{seller.totalCards || 0} items • {seller.totalSales || 0} sold</p>
              </div>
            </div>
            <Button 
              variant={isFollowing ? "default" : "outline"} 
              size="sm" 
              onClick={() => setIsFollowing(!isFollowing)}
              className="rounded-lg"
            >
              {isFollowing ? 'Following' : 'Follow'}
            </Button>
          </div>
          
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search this store..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 rounded-xl"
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

        {/* Minimalist Desktop Seller Profile */}
        <div className="hidden lg:block bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 mb-8">
          <div className="px-8 py-12">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-6">
                <div className="w-20 h-20 bg-gray-100 dark:bg-gray-800 rounded-2xl flex items-center justify-center">
                  <span className="text-2xl font-medium text-gray-700 dark:text-gray-300">
                    {seller.user.firstName?.charAt(0) || 'U'}
                  </span>
                </div>
                
                <div>
                  <h1 className="text-3xl font-semibold text-gray-900 dark:text-white mb-2">
                    {seller.user.firstName || 'Unknown'} {seller.user.lastName || 'User'}
                  </h1>
                  <div className="flex items-center space-x-6 text-sm text-gray-500 dark:text-gray-400">
                    <span>{seller.totalCards || 0} items</span>
                    <span>{seller.totalSales || 0} sold</span>
                    <span>{seller.reviewCount > 0 ? `${positiveRating}% positive` : 'New seller'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <Button variant="outline" size="sm" className="rounded-lg border-gray-200 dark:border-gray-700">
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Contact
                </Button>
                <Button 
                  variant={isFollowing ? "default" : "outline"}
                  size="sm"
                  className="rounded-lg"
                  onClick={() => setIsFollowing(!isFollowing)}
                >
                  {isFollowing ? 'Following' : 'Follow'}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Category Filters */}
        <div className="lg:hidden mb-6">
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

                  {(selectedCategory !== 'all' || priceRange !== 'all' || searchQuery) && (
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
                {(searchQuery || filterGame !== 'all' || priceRange !== 'all' || selectedCategory !== 'all') && (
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
                      {(searchQuery || filterGame !== 'all' || priceRange !== 'all' || selectedCategory !== 'all') && (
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
                      {filteredCards.map((card) => {
                        const productSlug = createProductSlug(card.cardName, card.setName, card.game, card.id);
                        return (
                          <Link key={card.id} href={`/product/${productSlug}`}>
                            <Card className={`group hover:shadow-xl transition-all duration-300 hover:scale-[1.02] cursor-pointer border-0 shadow-md ${
                              viewMode === 'list' ? 'flex-row flex overflow-hidden' : 'h-full flex flex-col'
                            }`}>
                              <div className={`${viewMode === 'list' ? 'w-32 h-32 flex-shrink-0' : 'aspect-[3/4]'} bg-gray-100 rounded-lg overflow-hidden relative`}>
                              {card.cardImage ? (
                                <img
                                  src={`/api/images/card/${card.id}`}
                                  alt={card.cardName}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    e.currentTarget.nextElementSibling?.classList.remove('hidden');
                                  }}
                                />
                              ) : null}
                              <div className={`w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200 ${card.cardImage ? 'hidden' : ''}`}>
                                <Package className="h-8 w-8 text-gray-400" />
                              </div>
                              
                              <div className="absolute top-2 left-2">
                                <Badge className="bg-green-500 text-white text-xs px-2 py-1">
                                  <TrendingUp className="h-3 w-3 mr-1" />
                                  New
                                </Badge>
                              </div>
                            </div>
                            
                            <CardContent className={`${viewMode === 'list' ? 'flex-1 p-4' : 'p-3 flex-1 flex flex-col justify-between'}`}>
                              <div className={`${viewMode === 'list' ? 'flex items-center justify-between h-full' : 'flex-1'}`}>
                                <div className={`${viewMode === 'list' ? 'flex-1' : ''}`}>
                                  <h3 className={`font-semibold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-2 ${
                                    viewMode === 'list' ? 'text-lg mb-1' : 'text-sm mb-1 h-10'
                                  }`}>
                                    {card.cardName}
                                  </h3>
                                  
                                  <div className={`flex items-center space-x-2 ${viewMode === 'list' ? 'mb-2' : 'mb-3 h-6'}`}>
                                    <Badge variant="outline" className="text-xs">
                                      {card.game}
                                    </Badge>
                                    <span className="text-xs text-gray-500">•</span>
                                    <span className="text-xs text-gray-500 truncate">{card.setName || 'Unknown'}</span>
                                  </div>
                                  
                                  {viewMode === 'list' && (
                                    <p className="text-sm text-gray-600 mb-2">
                                      Condition: {card.condition}
                                    </p>
                                  )}
                                </div>
                                
                                <div className={`${viewMode === 'list' ? 'text-right ml-4' : 'flex items-center justify-between mt-auto'}`}>
                                  <div className={`${viewMode === 'list' ? 'mb-2' : ''}`}>
                                    <span className={`font-bold text-gray-900 ${viewMode === 'list' ? 'text-xl' : 'text-lg'}`}>
                                      ${((card.salePrice || card.estimatedValue) / 100).toFixed(2)}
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
                                  <Button 
                                    size="sm" 
                                    className="bg-blue-600 hover:bg-blue-700 text-white"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      if (isAuthenticated) {
                                        addToCartMutation.mutate({ cardId: card.id, quantity: 1 });
                                      } else {
                                        window.location.href = "/api/login";
                                      }
                                    }}
                                    disabled={addToCartMutation.isPending}
                                  >
                                    {addToCartMutation.isPending ? (
                                      <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin mr-1"></div>
                                    ) : (
                                      <ShoppingCart className="h-3 w-3 mr-1" />
                                    )}
                                    {addToCartMutation.isPending ? "Adding..." : "Add to Cart"}
                                  </Button>
                                </div>
                              )}
                            </CardContent>
                            </Card>
                          </Link>
                        );
                      })}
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
                  {(searchQuery || priceRange !== 'all' || selectedCategory !== 'all') && (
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
                        viewMode === 'list' ? 'flex-row flex overflow-hidden' : 'h-full flex flex-col'
                      }`}>
                        <div className={`${viewMode === 'list' ? 'w-32 h-32 flex-shrink-0' : 'aspect-[3/4]'} bg-gray-100 rounded-lg overflow-hidden relative`}>
                          {card.cardImage ? (
                            <img
                              src={`/api/images/card/${card.id}`}
                              alt={card.cardName}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                e.currentTarget.nextElementSibling?.classList.remove('hidden');
                              }}
                            />
                          ) : null}
                          <div className={`w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200 ${card.cardImage ? 'hidden' : ''}`}>
                            <Package className="h-8 w-8 text-gray-400" />
                          </div>
                          
                          <div className="absolute top-2 left-2">
                            <Badge className="bg-green-500 text-white text-xs px-2 py-1">
                              <TrendingUp className="h-3 w-3 mr-1" />
                              New
                            </Badge>
                          </div>
                        </div>
                        
                        <CardContent className={`${viewMode === 'list' ? 'flex-1 p-4' : 'p-3 flex-1 flex flex-col justify-between'}`}>
                          <div className={`${viewMode === 'list' ? 'flex items-center justify-between h-full' : 'flex-1'}`}>
                            <div className={`${viewMode === 'list' ? 'flex-1' : ''}`}>
                              <h3 className={`font-semibold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-2 ${
                                viewMode === 'list' ? 'text-lg mb-1' : 'text-sm mb-1 h-10'
                              }`}>
                                {card.cardName}
                              </h3>
                              
                              <div className={`flex items-center space-x-2 ${viewMode === 'list' ? 'mb-2' : 'mb-3 h-6'}`}>
                                <Badge variant="outline" className="text-xs">
                                  {card.game}
                                </Badge>
                                <span className="text-xs text-gray-500">•</span>
                                <span className="text-xs text-gray-500 truncate">{card.setName || 'Unknown'}</span>
                              </div>
                              
                              {viewMode === 'list' && (
                                <p className="text-sm text-gray-600 mb-2">
                                  Condition: {card.condition}
                                </p>
                              )}
                            </div>
                            
                            <div className={`${viewMode === 'list' ? 'text-right ml-4' : 'flex items-center justify-between mt-auto'}`}>
                              <div className={`${viewMode === 'list' ? 'mb-2' : ''}`}>
                                <span className={`font-bold text-gray-900 ${viewMode === 'list' ? 'text-xl' : 'text-lg'}`}>
                                  ${((card.salePrice || card.estimatedValue) / 100).toFixed(2)}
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
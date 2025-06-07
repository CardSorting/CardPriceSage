import { useState } from 'react';
import { useRoute, Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { 
  ArrowLeft, 
  Star, 
  Store, 
  MapPin, 
  Calendar, 
  Badge as BadgeIcon,
  Truck,
  Shield,
  Users,
  Package,
  Heart,
  Filter,
  Grid3X3,
  List,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Clock,
  Award,
  MessageCircle,
  ChevronDown,
  Share2,
  MoreHorizontal,
  Phone,
  Mail,
  Globe,
  CheckCircle,
  ThumbsUp,
  Eye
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
  const [showFilters, setShowFilters] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);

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
          <p className="text-gray-600 mt-4">Loading seller store...</p>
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
          <p className="text-gray-600 mb-4">The seller you're looking for doesn't exist.</p>
          <Link href="/">
            <Button>Back to Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const memberSince = new Date(seller.createdAt).getFullYear();
  const positiveRating = seller.reviewCount > 0 ? ((seller.rating / 5) * 100).toFixed(1) : 0;

  // Filter and sort cards
  const filteredCards = sellerCards.filter(card => {
    const matchesSearch = card.cardName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGame = filterGame === 'all' || card.game === filterGame;
    const matchesCondition = filterCondition === 'all' || card.condition === filterCondition;
    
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
    
    return matchesSearch && matchesGame && matchesCondition && matchesPrice;
  }).sort((a, b) => {
    switch (sortBy) {
      case 'price-low': return (a.salePrice || a.estimatedValue / 100) - (b.salePrice || b.estimatedValue / 100);
      case 'price-high': return (b.salePrice || b.estimatedValue / 100) - (a.salePrice || a.estimatedValue / 100);
      case 'name': return a.cardName.localeCompare(b.cardName);
      case 'oldest': return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      default: return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(); // newest
    }
  });

  const uniqueGames = Array.from(new Set(sellerCards.map(card => card.game)));
  const uniqueConditions = Array.from(new Set(sellerCards.map(card => card.condition)));

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Enhanced Mobile Header with Search */}
      <div className="lg:hidden bg-white border-b border-gray-200">
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Link href="/">
                <Button variant="ghost" size="sm" className="p-2">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-lg font-semibold text-gray-900">{seller.firstName || 'User'}'s Store</h1>
                <p className="text-sm text-gray-500">{seller.totalCards || 0} items</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button variant="ghost" size="sm" onClick={() => setIsFollowing(!isFollowing)}>
                <Heart className={`h-5 w-5 ${isFollowing ? 'fill-red-500 text-red-500' : 'text-gray-400'}`} />
              </Button>
              <Button variant="ghost" size="sm">
                <Share2 className="h-5 w-5" />
              </Button>
            </div>
          </div>
          
          {/* Mobile Search Bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 bg-gray-100 border-none rounded-full"
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 lg:py-12">
        {/* Desktop Back Button */}
        <div className="hidden lg:block mb-6">
          <Link href="/">
            <Button variant="ghost" className="hover:bg-gray-100">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Button>
          </Link>
        </div>

        {/* Enhanced Seller Header - Desktop Only */}
        <div className="hidden lg:block bg-white rounded-2xl shadow-sm border border-gray-100 mb-8 overflow-hidden">
          {/* Cover Photo Section */}
          <div className="h-32 bg-gradient-to-r from-blue-500 via-purple-600 to-indigo-600 relative">
            <div className="absolute inset-0 bg-black/20"></div>
            <div className="absolute top-4 right-4 flex space-x-2">
              <Button variant="secondary" size="sm" onClick={() => setIsFollowing(!isFollowing)}>
                <Heart className={`h-4 w-4 mr-2 ${isFollowing ? 'fill-red-500 text-red-500' : ''}`} />
                {isFollowing ? 'Following' : 'Follow'}
              </Button>
              <Button variant="secondary" size="sm">
                <Share2 className="h-4 w-4 mr-2" />
                Share
              </Button>
            </div>
          </div>

          <div className="p-8">
            {/* Seller Profile */}
            <div className="flex items-start space-x-6 -mt-16 relative z-10">
              <Avatar className="w-24 h-24 border-4 border-white shadow-lg">
                <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-2xl font-bold">
                  {seller.firstName?.charAt(0) || 'U'}{seller.lastName?.charAt(0) || ''}
                </AvatarFallback>
              </Avatar>
              
              <div className="flex-1 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-3xl font-bold text-gray-900">
                      {seller.firstName || 'Unknown'} {seller.lastName || 'User'}
                    </h1>
                    <p className="text-gray-600 mt-1">Professional Card Dealer</p>
                    
                    {/* Rating and Stats Row */}
                    <div className="flex items-center space-x-6 mt-3">
                      <div className="flex items-center space-x-2">
                        <div className="flex text-yellow-400">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`h-5 w-5 ${i < Math.floor(seller.rating || 0) ? 'fill-current' : 'text-gray-300'}`} />
                          ))}
                        </div>
                        <span className="text-gray-600 font-medium">
                          {seller.rating > 0 ? seller.rating.toFixed(1) : 'New'} 
                          ({seller.reviewCount || 0} reviews)
                        </span>
                      </div>
                      
                      <Separator orientation="vertical" className="h-5" />
                      
                      <div className="flex items-center space-x-1 text-gray-600">
                        <Calendar className="h-4 w-4" />
                        <span>Joined {memberSince}</span>
                      </div>
                      
                      <Separator orientation="vertical" className="h-5" />
                      
                      <div className="flex items-center space-x-1 text-gray-600">
                        <Package className="h-4 w-4" />
                        <span>{seller.totalCards || 0} items listed</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Enhanced Stats Grid */}
            <div className="grid grid-cols-4 gap-6 mt-8 pt-6 border-t border-gray-100">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{positiveRating}%</div>
                <div className="text-sm text-gray-600 mt-1">Positive Feedback</div>
                <div className="text-xs text-gray-500">Last 12 months</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{seller.totalSales || 0}</div>
                <div className="text-sm text-gray-600 mt-1">Items Sold</div>
                <div className="text-xs text-gray-500">All time</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">{seller.totalCards || 0}</div>
                <div className="text-sm text-gray-600 mt-1">Active Listings</div>
                <div className="text-xs text-gray-500">Available now</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">24h</div>
                <div className="text-sm text-gray-600 mt-1">Avg Response</div>
                <div className="text-xs text-gray-500">Typically replies</div>
              </div>
            </div>

            {/* Professional Badges */}
            <div className="flex flex-wrap gap-3 mt-6">
              <Badge className="bg-green-100 text-green-800 px-3 py-1">
                <CheckCircle className="h-4 w-4 mr-2" />
                Verified Identity
              </Badge>
              <Badge className="bg-blue-100 text-blue-800 px-3 py-1">
                <Truck className="h-4 w-4 mr-2" />
                Fast Shipping
              </Badge>
              <Badge className="bg-purple-100 text-purple-800 px-3 py-1">
                <Shield className="h-4 w-4 mr-2" />
                Top Rated
              </Badge>
              <Badge className="bg-orange-100 text-orange-800 px-3 py-1">
                <Award className="h-4 w-4 mr-2" />
                Power Seller
              </Badge>
            </div>

            {/* Quick Contact */}
            <div className="flex items-center space-x-4 mt-6 pt-6 border-t border-gray-100">
              <Button className="bg-blue-600 hover:bg-blue-700">
                <MessageCircle className="h-4 w-4 mr-2" />
                Contact Seller
              </Button>
              <Button variant="outline">
                <Store className="h-4 w-4 mr-2" />
                Store Policies
              </Button>
            </div>
          </div>
        </div>

        {/* Enhanced Store Navigation */}
        <Tabs defaultValue="items" className="space-y-6">
          {/* Tab Header with Advanced Controls */}
          <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
            <div className="flex flex-col space-y-4 lg:flex-row lg:items-center lg:justify-between lg:space-y-0">
              <TabsList className="grid w-full max-w-sm grid-cols-2">
                <TabsTrigger value="items" className="relative">
                  Items ({filteredCards.length})
                  {filteredCards.length !== sellerCards.length && (
                    <Badge className="ml-2 bg-blue-100 text-blue-800 text-xs">
                      Filtered
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="reviews">Reviews ({seller.reviewCount})</TabsTrigger>
              </TabsList>

              {/* Desktop Search and Controls */}
              <div className="hidden lg:flex items-center space-x-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search items..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 w-64"
                  />
                </div>
                
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-40">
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

                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline" size="sm">
                      <SlidersHorizontal className="h-4 w-4 mr-2" />
                      Filters
                    </Button>
                  </SheetTrigger>
                  <SheetContent className="w-80">
                    <SheetHeader>
                      <SheetTitle>Filter Items</SheetTitle>
                    </SheetHeader>
                    <div className="space-y-6 mt-6">
                      <div>
                        <label className="text-sm font-medium mb-2 block">Game</label>
                        <Select value={filterGame} onValueChange={setFilterGame}>
                          <SelectTrigger>
                            <SelectValue placeholder="All Games" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Games</SelectItem>
                            {uniqueGames.map(game => (
                              <SelectItem key={game} value={game}>{game}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium mb-2 block">Condition</label>
                        <Select value={filterCondition} onValueChange={setFilterCondition}>
                          <SelectTrigger>
                            <SelectValue placeholder="All Conditions" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Conditions</SelectItem>
                            {uniqueConditions.map(condition => (
                              <SelectItem key={condition} value={condition}>{condition}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div>
                        <label className="text-sm font-medium mb-2 block">Price Range</label>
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
                    </div>
                  </SheetContent>
                </Sheet>

                <div className="flex items-center space-x-1 border rounded-lg p-1">
                  <Button
                    variant={viewMode === 'grid' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setViewMode('grid')}
                    className="px-3"
                  >
                    <Grid3X3 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewMode === 'list' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setViewMode('list')}
                    className="px-3"
                  >
                    <List className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Mobile Filters */}
            <div className="lg:hidden flex items-center space-x-2 mt-4">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest</SelectItem>
                  <SelectItem value="price-low">Price ↑</SelectItem>
                  <SelectItem value="price-high">Price ↓</SelectItem>
                  <SelectItem value="name">Name</SelectItem>
                </SelectContent>
              </Select>
              
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" size="sm">
                    <SlidersHorizontal className="h-4 w-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent className="w-80">
                  <SheetHeader>
                    <SheetTitle>Filter Items</SheetTitle>
                  </SheetHeader>
                  <div className="space-y-6 mt-6">
                    <div>
                      <label className="text-sm font-medium mb-2 block">Game</label>
                      <Select value={filterGame} onValueChange={setFilterGame}>
                        <SelectTrigger>
                          <SelectValue placeholder="All Games" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Games</SelectItem>
                          {uniqueGames.map(game => (
                            <SelectItem key={game} value={game}>{game}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div>
                      <label className="text-sm font-medium mb-2 block">Condition</label>
                      <Select value={filterCondition} onValueChange={setFilterCondition}>
                        <SelectTrigger>
                          <SelectValue placeholder="All Conditions" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Conditions</SelectItem>
                          {uniqueConditions.map(condition => (
                            <SelectItem key={condition} value={condition}>{condition}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div>
                      <label className="text-sm font-medium mb-2 block">Price Range</label>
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
                  </div>
                </SheetContent>
              </Sheet>
              
              <Button
                variant={viewMode === 'grid' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
              >
                {viewMode === 'grid' ? <List className="h-4 w-4" /> : <Grid3X3 className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <TabsContent value="items">
            {cardsLoading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-gray-600 mt-4">Loading cards...</p>
              </div>
            ) : filteredCards.length > 0 ? (
              <>
                {/* Results Summary */}
                <div className="flex items-center justify-between mb-6 px-1">
                  <p className="text-sm text-gray-600">
                    Showing {filteredCards.length} of {sellerCards.length} items
                    {searchQuery && ` for "${searchQuery}"`}
                  </p>
                  {(searchQuery || filterGame !== 'all' || filterCondition !== 'all' || priceRange !== 'all') && (
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => {
                        setSearchQuery('');
                        setFilterGame('all');
                        setFilterCondition('all');
                        setPriceRange('all');
                      }}
                    >
                      Clear Filters
                    </Button>
                  )}
                </div>

                {/* Enhanced Product Grid */}
                <div className={`grid gap-4 ${
                  viewMode === 'grid' 
                    ? 'grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5' 
                    : 'grid-cols-1 max-w-4xl mx-auto'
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
                          
                          {/* Quick Action Overlay */}
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 flex items-center justify-center opacity-0 group-hover:opacity-100">
                            <div className="bg-white/90 backdrop-blur-sm rounded-full p-2 transform scale-75 group-hover:scale-100 transition-transform duration-300">
                              <Search className="h-4 w-4 text-gray-700" />
                            </div>
                          </div>
                          
                          {/* Trending Badge */}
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
                          
                          {/* Additional info for list view */}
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
                
                {/* Load More Button */}
                {filteredCards.length >= 20 && (
                  <div className="text-center mt-8">
                    <Button variant="outline" className="bg-white hover:bg-gray-50">
                      Load More Items
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-16">
                {searchQuery || filterGame !== 'all' || filterCondition !== 'all' || priceRange !== 'all' ? (
                  <>
                    <Search className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">No items found</h3>
                    <p className="text-gray-600 mb-4">Try adjusting your search or filters</p>
                    <Button 
                      onClick={() => {
                        setSearchQuery('');
                        setFilterGame('all');
                        setFilterCondition('all');
                        setPriceRange('all');
                      }}
                    >
                      Clear all filters
                    </Button>
                  </>
                ) : (
                  <>
                    <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">No Items Listed</h3>
                    <p className="text-gray-600">This seller hasn't listed any cards yet.</p>
                  </>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="reviews">
            <div className="text-center py-12">
              <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Seller Reviews</h3>
              <p className="text-gray-600">Reviews for this seller will be displayed here.</p>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
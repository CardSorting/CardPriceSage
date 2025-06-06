import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Link } from 'wouter';

// UI Components
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';

// Icons
import { 
  Package, 
  ShoppingCart, 
  ArrowRight,
  TrendingUp,
  Search,
  Filter,
  Star,
  DollarSign,
  BarChart3,
  Clock,
  ChevronRight,
  Menu,
  Home,
  Settings,
  AlertTriangle
} from 'lucide-react';

interface UserCard {
  id: number;
  userId: string;
  cardName: string;
  setName: string | null;
  game: string;
  condition: string;
  quantity: number;
  estimatedValue: number | null;
  forSale: boolean;
  salePrice: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface GameStats {
  game: string;
  totalCards: number;
  uniqueCards: number;
  totalValue: number;
  listedCards: number;
  listedValue: number;
  lowStockCards: number;
  topCard?: {
    name: string;
    value: number;
  };
}

function GamesOverview() {
  const { isAuthenticated } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'value' | 'cards' | 'activity'>('value');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Fetch all user cards
  const { data: userCards = [], isLoading } = useQuery<UserCard[]>({
    queryKey: ['/api/cards'],
    enabled: isAuthenticated
  });

  // Process cards into game statistics with enhanced filtering
  const gameStats: GameStats[] = (() => {
    const sortedCards = userCards.filter(card => card.game && card.game !== '' && card.game !== 'Unknown');
    const gameGroups = sortedCards.reduce((groups, card) => {
      const game = card.game;
      if (!groups[game]) groups[game] = [];
      groups[game].push(card);
      return groups;
    }, {} as Record<string, UserCard[]>);

    let stats = Object.entries(gameGroups).map(([game, cards]) => {
      const totalCards = cards.reduce((sum, card) => sum + card.quantity, 0);
      const totalValue = cards.reduce((sum, card) => sum + ((card.estimatedValue || 0) / 100) * card.quantity, 0);
      const listedCards = cards.filter(card => card.forSale);
      const listedValue = listedCards.reduce((sum, card) => sum + (((card.salePrice || card.estimatedValue || 0) / 100) * card.quantity), 0);
      const lowStockCards = cards.filter(card => card.quantity <= 2).length;
      
      // Find highest value card
      const topCard = cards.reduce((highest, card) => {
        const cardValue = (card.estimatedValue || 0) / 100;
        return cardValue > (highest?.value || 0) ? { name: card.cardName, value: cardValue } : highest;
      }, null as { name: string; value: number } | null);

      return {
        game,
        totalCards,
        uniqueCards: cards.length,
        totalValue,
        listedCards: listedCards.reduce((sum, card) => sum + card.quantity, 0),
        listedValue,
        lowStockCards,
        topCard: topCard || undefined
      };
    });

    // Apply search filter
    if (searchQuery) {
      stats = stats.filter(stat => 
        stat.game.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Apply sorting
    switch (sortBy) {
      case 'value':
        return stats.sort((a, b) => b.totalValue - a.totalValue);
      case 'cards':
        return stats.sort((a, b) => b.totalCards - a.totalCards);
      case 'activity':
        return stats.sort((a, b) => b.listedCards - a.listedCards);
      default:
        return stats.sort((a, b) => b.totalValue - a.totalValue);
    }
  })();

  // Calculate overall metrics
  const overallMetrics = {
    totalGames: gameStats.length,
    totalCards: gameStats.reduce((sum, game) => sum + game.totalCards, 0),
    totalValue: gameStats.reduce((sum, game) => sum + game.totalValue, 0),
    totalListed: gameStats.reduce((sum, game) => sum + game.listedCards, 0),
    totalListedValue: gameStats.reduce((sum, game) => sum + game.listedValue, 0)
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-12">
            <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium mb-2">Authentication Required</h3>
            <p className="text-muted-foreground mb-4">Please log in to access your game collection</p>
            <Button>Log In</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black">
      <div className="flex h-screen">
        {/* Desktop Sidebar */}
        <div className="hidden lg:flex w-64 bg-gray-50 dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700">
          <div className="flex flex-col w-full p-4">
            <div className="flex items-center space-x-3 mb-8">
              <Package className="h-8 w-8 text-blue-600" />
              <span className="text-xl font-bold text-gray-900 dark:text-white">CardTracker</span>
            </div>
            
            <nav className="flex-1">
              <div className="space-y-1">
                <Link href="/">
                  <div className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                    <Home className="h-5 w-5" />
                    <span>Home</span>
                  </div>
                </Link>
                
                <Link href="/manage/unsorted">
                  <div className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                    <AlertTriangle className="h-5 w-5" />
                    <span>Unsorted Cards</span>
                  </div>
                </Link>
                
                <Link href="/games">
                  <div className="flex items-center space-x-3 px-3 py-2 rounded-lg bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400">
                    <Package className="h-5 w-5" />
                    <span>Game Collections</span>
                  </div>
                </Link>
                
                <Link href="/manage/listings">
                  <div className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                    <ShoppingCart className="h-5 w-5" />
                    <span>Active Listings</span>
                  </div>
                </Link>
                
                <Link href="/manage/settings">
                  <div className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                    <Settings className="h-5 w-5" />
                    <span>Settings</span>
                  </div>
                </Link>
              </div>
            </nav>
          </div>
        </div>

        {/* Mobile Sidebar */}
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" className="p-0 w-64">
            <div className="flex flex-col w-full p-4">
              <div className="flex items-center space-x-3 mb-8">
                <Package className="h-8 w-8 text-blue-600" />
                <span className="text-xl font-bold text-gray-900 dark:text-white">CardTracker</span>
              </div>
              
              <nav className="flex-1">
                <div className="space-y-1">
                  <Link href="/">
                    <div className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                      <Home className="h-5 w-5" />
                      <span>Home</span>
                    </div>
                  </Link>
                  
                  <Link href="/manage/unsorted">
                    <div className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                      <AlertTriangle className="h-5 w-5" />
                      <span>Unsorted Cards</span>
                    </div>
                  </Link>
                  
                  <Link href="/games">
                    <div className="flex items-center space-x-3 px-3 py-2 rounded-lg bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400">
                      <Package className="h-5 w-5" />
                      <span>Game Collections</span>
                    </div>
                  </Link>
                  
                  <Link href="/manage/listings">
                    <div className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                      <ShoppingCart className="h-5 w-5" />
                      <span>Active Listings</span>
                    </div>
                  </Link>
                  
                  <Link href="/manage/settings">
                    <div className="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
                      <Settings className="h-5 w-5" />
                      <span>Settings</span>
                    </div>
                  </Link>
                </div>
              </nav>
            </div>
          </SheetContent>
        </Sheet>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Apple-style Header */}
          <div className="sticky top-0 z-50 bg-white/80 dark:bg-black/80 backdrop-blur-xl border-b border-gray-200 dark:border-gray-800">
            <div className="px-4 sm:px-6 lg:px-8">
              <div className="flex items-center justify-between h-16">
                <div className="flex items-center space-x-4">
                  <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setSidebarOpen(true)}>
                    <Menu className="h-5 w-5" />
                  </Button>
                  <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Collections</h1>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search games..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10 w-48 h-9 bg-gray-100 dark:bg-gray-900 border-0 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-auto">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
              {/* Summary Stats - Apple Card Style */}
              <div className="mb-8">
                <div className="bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-blue-950 dark:to-indigo-950 rounded-2xl p-6 mb-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Portfolio Overview</h2>
                    <BarChart3 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">{overallMetrics.totalGames}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Games</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">{overallMetrics.totalCards.toLocaleString()}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Cards</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-green-600 dark:text-green-400">${overallMetrics.totalValue.toLocaleString()}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Total Value</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{overallMetrics.totalListed}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Listed</p>
                    </div>
                  </div>
                </div>

                {/* Sort Controls */}
                <div className="flex items-center space-x-2 mb-6">
                  <div className="flex bg-gray-100 dark:bg-gray-900 rounded-lg p-1">
                    {[
                      { key: 'value', label: 'Value', icon: DollarSign },
                      { key: 'cards', label: 'Cards', icon: Package },
                      { key: 'activity', label: 'Activity', icon: TrendingUp }
                    ].map(({ key, label, icon: Icon }) => (
                      <button
                        key={key}
                        onClick={() => setSortBy(key as any)}
                        className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                          sortBy === key
                            ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Loading State */}
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-500 dark:text-gray-400">Loading collections...</p>
                  </div>
                </div>
              ) : gameStats.length === 0 ? (
                <div className="text-center py-16">
                  <div className="bg-gray-50 dark:bg-gray-900 rounded-2xl p-8 max-w-md mx-auto">
                    <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                      {searchQuery ? 'No matching games' : 'No collections yet'}
                    </h3>
                    <p className="text-gray-500 dark:text-gray-400">
                      {searchQuery 
                        ? `No games found matching "${searchQuery}"`
                        : 'Start scanning cards to build your collection'
                      }
                    </p>
                  </div>
                </div>
              ) : (
                <AppleStyleGameGrid gameStats={gameStats} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Apple-Style Game Grid Component
function AppleStyleGameGrid({ gameStats }: { gameStats: GameStats[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {gameStats.map((game) => (
        <Link key={game.game} href={`/game/${encodeURIComponent(game.game)}`}>
          <Card className="group overflow-hidden hover:shadow-lg hover:shadow-black/5 transition-all duration-300 cursor-pointer border-0 bg-white dark:bg-gray-900 rounded-2xl">
            <CardContent className="p-6">
              {/* Game Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {game.game}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {game.uniqueCards} unique cards
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 text-gray-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
              </div>

              {/* Key Metrics */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                  <div className="flex items-center space-x-2 mb-1">
                    <Package className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Cards</span>
                  </div>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">
                    {game.totalCards.toLocaleString()}
                  </p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                  <div className="flex items-center space-x-2 mb-1">
                    <DollarSign className="h-4 w-4 text-green-600 dark:text-green-400" />
                    <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Value</span>
                  </div>
                  <p className="text-xl font-bold text-green-600 dark:text-green-400">
                    ${game.totalValue.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Additional Stats Row */}
              <div className="flex items-center justify-between mb-4">
                {game.listedCards > 0 && (
                  <div className="flex items-center space-x-1">
                    <ShoppingCart className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                    <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
                      {game.listedCards} listed
                    </span>
                  </div>
                )}
                {game.lowStockCards > 0 && (
                  <div className="flex items-center space-x-1">
                    <Clock className="h-3 w-3 text-orange-500" />
                    <span className="text-xs font-medium text-orange-600 dark:text-orange-400">
                      {game.lowStockCards} low stock
                    </span>
                  </div>
                )}
                {game.totalValue > 1000 && (
                  <div className="flex items-center space-x-1">
                    <Star className="h-3 w-3 text-yellow-500" />
                    <span className="text-xs font-medium text-yellow-600 dark:text-yellow-400">
                      Premium
                    </span>
                  </div>
                )}
              </div>

              {/* Top Card Highlight */}
              {game.topCard && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 rounded-xl p-3 mb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Top Card</p>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                        {game.topCard.name}
                      </p>
                    </div>
                    <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
                      ${game.topCard.value.toFixed(0)}
                    </p>
                  </div>
                </div>
              )}

              {/* Progress Indicator */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Collection Status
                </span>
                <div className="flex items-center space-x-2">
                  {game.listedCards > 0 && (
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  )}
                  {game.totalValue > 500 && (
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  )}
                  {game.lowStockCards > 0 && (
                    <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}

export default GamesOverview;
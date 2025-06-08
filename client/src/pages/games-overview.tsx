import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Link, useLocation } from 'wouter';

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
  Settings,
  AlertTriangle,
  ChevronDown,
  Grid3X3,
  ArrowLeft,
  Home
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

// Navigation configuration matching seller dashboard
const navigationItems = [
  {
    id: 'inventory',
    label: 'Inventory',
    icon: Package,
    children: [
      { id: 'unsorted', label: 'Unsorted Cards', icon: AlertTriangle },
      { id: 'games', label: 'Game Collections', icon: Package }
    ]
  },
  {
    id: 'sales',
    label: 'Sales',
    icon: ShoppingCart,
    children: [
      { id: 'orders', label: 'Orders', icon: ShoppingCart }
    ]
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    children: [
      { id: 'settings', label: 'Settings', icon: Settings }
    ]
  }
];

// Seller Sidebar Component
function SellerSidebar({
  navigationItems,
  activeSection,
  expandedSections,
  metrics,
  onNavigate,
  onToggleSection
}: {
  navigationItems: any[];
  activeSection: string;
  expandedSections: Set<string>;
  metrics: any;
  onNavigate: (sectionId: string) => void;
  onToggleSection: (sectionId: string) => void;
}) {
  return (
    <div className="h-full flex flex-col bg-white dark:bg-gray-900">
      <div className="p-6 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Package className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-lg">Card Shop</h1>
            <p className="text-xs text-gray-500">Seller Dashboard</p>
          </div>
        </div>
      </div>

      <div className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {/* Marketplace Navigation */}
        <Link href="/">
          <Button
            variant="ghost"
            className="w-full justify-start text-left font-normal mb-4 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-950/30"
          >
            <div className="flex items-center space-x-3">
              <Home className="h-4 w-4" />
              <span>Back to Marketplace</span>
            </div>
          </Button>
        </Link>
        
        {navigationItems.map((section) => {
          const IconComponent = section.icon;
          const isExpanded = expandedSections.has(section.id);
          const hasActiveChild = section.children?.some((child: any) => child.id === activeSection);

          return (
            <div key={section.id}>
              <Button
                variant={hasActiveChild ? "secondary" : "ghost"}
                className="w-full justify-between text-left font-normal"
                onClick={() => onToggleSection(section.id)}
              >
                <div className="flex items-center space-x-3">
                  <IconComponent className="h-4 w-4" />
                  <span>{section.label}</span>
                  {section.id === 'inventory' && metrics.lowStockCards > 0 && (
                    <Badge variant="destructive" className="ml-auto">
                      {metrics.lowStockCards}
                    </Badge>
                  )}
                </div>
                {section.children && (
                  <div className="ml-auto">
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </div>
                )}
              </Button>

              {isExpanded && section.children && (
                <div className="ml-6 mt-2 space-y-1">
                  {section.children.map((child: any) => {
                    const ChildIcon = child.icon;
                    return (
                      <Button
                        key={child.id}
                        variant={activeSection === child.id ? "secondary" : "ghost"}
                        className="w-full justify-start text-sm font-normal"
                        onClick={() => onNavigate(child.id)}
                      >
                        <ChildIcon className="h-4 w-4 mr-3" />
                        {child.label}
                      </Button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GamesOverview() {
  const { isAuthenticated } = useAuth();
  const [location, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'value' | 'cards' | 'activity'>('value');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['inventory']));

  // Navigation handlers
  const handleNavigation = (sectionId: string) => {
    if (sectionId === 'games') {
      navigate('/games');
      setSidebarOpen(false);
      return;
    }
    navigate(`/manage/${sectionId}`);
    setSidebarOpen(false);
  };

  const handleToggleSection = (sectionId: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionId)) {
      newExpanded.delete(sectionId);
    } else {
      newExpanded.add(sectionId);
    }
    setExpandedSections(newExpanded);
  };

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
        <div className="hidden lg:flex w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700">
          <SellerSidebar 
            navigationItems={navigationItems}
            activeSection="games"
            expandedSections={expandedSections}
            metrics={overallMetrics}
            onNavigate={handleNavigation}
            onToggleSection={handleToggleSection}
          />
        </div>

        {/* Mobile Sidebar */}
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" className="p-0 w-64">
            <SellerSidebar 
              navigationItems={navigationItems}
              activeSection="games"
              expandedSections={expandedSections}
              metrics={overallMetrics}
              onNavigate={handleNavigation}
              onToggleSection={handleToggleSection}
            />
          </SheetContent>
        </Sheet>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Native Mobile Header */}
          <div className="sticky top-0 z-50 bg-white/95 dark:bg-black/95 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-800/50 supports-[backdrop-filter]:bg-white/80 supports-[backdrop-filter]:dark:bg-black/80">
            <div className="px-4 sm:px-6 lg:px-8">
              <div className="flex items-center justify-between h-14 sm:h-16">
                <div className="flex items-center space-x-3 sm:space-x-4">
                  <Link href="/">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="-ml-2 w-10 h-10 rounded-full bg-gray-100/80 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all duration-200 active:scale-95" 
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </Button>
                  </Link>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="lg:hidden -ml-2 w-10 h-10 rounded-full bg-gray-100/80 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all duration-200 active:scale-95" 
                    onClick={() => setSidebarOpen(true)}
                  >
                    <Menu className="h-5 w-5" />
                  </Button>
                  <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Collections</h1>
                </div>
                <div className="flex items-center space-x-2 sm:space-x-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search games..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10 w-36 sm:w-48 h-8 sm:h-9 bg-gray-100/80 dark:bg-gray-900/80 border-0 rounded-full focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-gray-800 transition-all duration-200 placeholder:text-gray-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-auto native-scroll">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
              {/* Hero Stats Section - Inspired by Linear */}
              <div className="mb-12">
                {/* Main Portfolio Card */}
                <div className="relative overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/50 to-indigo-50 dark:from-gray-900 dark:via-blue-950/30 dark:to-indigo-950/30 rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 mb-6 sm:mb-8 border border-gray-200/50 dark:border-gray-800/50">
                  {/* Background Pattern */}
                  <div className="absolute inset-0 bg-grid-slate-100/50 dark:bg-grid-slate-700/25 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.6))] dark:[mask-image:linear-gradient(0deg,rgba(255,255,255,0.1),rgba(255,255,255,0.5))]"></div>
                  
                  <div className="relative">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 sm:mb-8 gap-4">
                      <div>
                        <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
                          Your Collection
                        </h1>
                        <p className="text-gray-600 dark:text-gray-400 mt-1 text-sm sm:text-base">
                          Manage and track your trading card portfolio
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/25">
                          <BarChart3 className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                        </div>
                      </div>
                    </div>

                    {/* Key Metrics Grid */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                      <div className="group">
                        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-white/20 dark:border-gray-700/50 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-105">
                          <div className="flex items-center justify-between mb-3">
                            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg sm:rounded-xl flex items-center justify-center">
                              <Package className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                            </div>
                            <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4 text-green-500" />
                          </div>
                          <p className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-1">
                            {overallMetrics.totalGames}
                          </p>
                          <p className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
                            Active Games
                          </p>
                        </div>
                      </div>

                      <div className="group">
                        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl sm:rounded-2xl p-4 sm:p-6 border border-white/20 dark:border-gray-700/50 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-105">
                          <div className="flex items-center justify-between mb-3">
                            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg sm:rounded-xl flex items-center justify-center">
                              <Star className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                            </div>
                            <div className="flex items-center space-x-1">
                              <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-blue-500 rounded-full animate-pulse"></div>
                              <span className="text-xs text-blue-600 dark:text-blue-400 font-medium hidden sm:inline">Live</span>
                            </div>
                          </div>
                          <p className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-1">
                            {overallMetrics.totalCards.toLocaleString()}
                          </p>
                          <p className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
                            Total Cards
                          </p>
                        </div>
                      </div>

                      <div className="group">
                        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-2xl p-6 border border-white/20 dark:border-gray-700/50 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-105">
                          <div className="flex items-center justify-between mb-3">
                            <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl flex items-center justify-center">
                              <DollarSign className="h-5 w-5 text-white" />
                            </div>
                            <div className="text-xs px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full font-medium">
                              +12.5%
                            </div>
                          </div>
                          <p className="text-3xl font-bold text-gray-900 dark:text-white mb-1">
                            ${overallMetrics.totalValue.toLocaleString()}
                          </p>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                            Portfolio Value
                          </p>
                        </div>
                      </div>

                      <div className="group">
                        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-2xl p-6 border border-white/20 dark:border-gray-700/50 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-105">
                          <div className="flex items-center justify-between mb-3">
                            <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl flex items-center justify-center">
                              <ShoppingCart className="h-5 w-5 text-white" />
                            </div>
                            <div className="flex items-center space-x-1">
                              <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                              <span className="text-xs text-orange-600 dark:text-orange-400 font-medium">Active</span>
                            </div>
                          </div>
                          <p className="text-3xl font-bold text-gray-900 dark:text-white mb-1">
                            {overallMetrics.totalListed}
                          </p>
                          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                            Listed for Sale
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Enhanced Sort Controls - Mobile Optimized */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 sm:mb-8 gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-4">
                    <h2 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white mb-2 sm:mb-0">
                      Game Collections
                    </h2>
                    <div className="flex items-center space-x-2">
                      <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-green-500 rounded-full animate-pulse"></div>
                      <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                        {gameStats.length} games • Last updated just now
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2 sm:space-x-3 overflow-x-auto">
                    {/* Sort Toggle Group - Native Mobile Style */}
                    <div className="flex bg-gray-100/80 dark:bg-gray-800/80 rounded-2xl p-1 shadow-sm border border-gray-200/50 dark:border-gray-700/50 min-w-fit backdrop-blur-sm">
                      {[
                        { key: 'value', label: 'Value', icon: DollarSign, color: 'text-green-600' },
                        { key: 'cards', label: 'Cards', icon: Package, color: 'text-blue-600' },
                        { key: 'activity', label: 'Activity', icon: TrendingUp, color: 'text-purple-600' }
                      ].map(({ key, label, icon: Icon, color }) => (
                        <button
                          key={key}
                          onClick={() => setSortBy(key as any)}
                          className={`group relative flex items-center space-x-1.5 sm:space-x-2 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-300 whitespace-nowrap touch-manipulation active:scale-95 ${
                            sortBy === key
                              ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-lg shadow-black/5 dark:shadow-black/20'
                              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-gray-700/50'
                          }`}
                        >
                          <Icon className={`h-3 w-3 sm:h-4 sm:w-4 transition-all duration-300 ${sortBy === key ? `${color} scale-110` : 'scale-100'}`} />
                          <span>{label}</span>
                          {sortBy === key && (
                            <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-500/5 to-purple-500/5 dark:from-blue-400/5 dark:to-purple-400/5 animate-pulse"></div>
                          )}
                        </button>
                      ))}
                    </div>
                    
                    {/* View Options */}
                    <div className="flex bg-white dark:bg-gray-800 rounded-xl p-1 shadow-sm border border-gray-200 dark:border-gray-700">
                      <button className="p-2 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white">
                        <Grid3X3 className="h-3 w-3 sm:h-4 sm:w-4" />
                      </button>
                    </div>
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

// Premium Game Grid Component - Mobile Optimized
function AppleStyleGameGrid({ gameStats }: { gameStats: GameStats[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
      {gameStats.map((game, index) => (
        <Link key={game.game} href={`/game/${encodeURIComponent(game.game)}`}>
          <div className="group relative overflow-hidden bg-white dark:bg-gray-900 rounded-2xl sm:rounded-3xl border border-gray-200/60 dark:border-gray-800/60 hover:border-gray-300 dark:hover:border-gray-700 transition-all duration-300 hover:shadow-2xl hover:shadow-black/10 dark:hover:shadow-black/20 hover:-translate-y-1 cursor-pointer native-tap native-bounce shadow-native hover:shadow-native-lg">
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-gray-50/50 dark:to-gray-800/50 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
            
            {/* Premium Badge */}
            {game.totalValue > 1000 && (
              <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10">
                <div className="flex items-center space-x-1 bg-gradient-to-r from-yellow-400 to-orange-500 text-white px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-xs font-semibold shadow-lg shadow-yellow-500/25">
                  <Star className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                  <span className="hidden sm:inline">Premium</span>
                </div>
              </div>
            )}

            {/* Card Content */}
            <div className="relative p-4 sm:p-6 lg:p-8">
              {/* Game Icon & Title */}
              <div className="flex items-start justify-between mb-4 sm:mb-6">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 sm:space-x-3 mb-2">
                    <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-lg ${
                      game.game === 'Pokemon' ? 'bg-gradient-to-br from-yellow-400 to-red-500' :
                      game.game === 'Magic: The Gathering' ? 'bg-gradient-to-br from-purple-500 to-blue-600' :
                      game.game === 'Yu-Gi-Oh!' ? 'bg-gradient-to-br from-indigo-500 to-purple-600' :
                      'bg-gradient-to-br from-gray-500 to-gray-600'
                    }`}>
                      <Package className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors duration-300 truncate">
                        {game.game}
                      </h3>
                      <p className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
                        {game.uniqueCards} unique • {game.totalCards.toLocaleString()} total
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gray-100 dark:bg-gray-800 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/30 transition-colors duration-300 flex-shrink-0">
                  <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4 text-gray-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors duration-300 group-hover:translate-x-0.5" />
                </div>
              </div>

              {/* Core Metrics - Mobile Optimized */}
              <div className="space-y-3 sm:space-y-4 mb-4 sm:mb-6">
                {/* Primary Value Display */}
                <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-green-200/50 dark:border-green-800/50">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-green-700 dark:text-green-400 uppercase tracking-wide mb-1">
                        Portfolio Value
                      </p>
                      <p className="text-xl sm:text-2xl font-bold text-green-800 dark:text-green-300">
                        ${game.totalValue.toLocaleString()}
                      </p>
                    </div>
                    <div className="w-8 h-8 sm:w-10 sm:h-10 bg-green-500 rounded-lg sm:rounded-xl flex items-center justify-center shadow-lg shadow-green-500/25">
                      <DollarSign className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                    </div>
                  </div>
                </div>

                {/* Secondary Metrics Grid */}
                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg sm:rounded-xl p-2.5 sm:p-3 border border-blue-200/50 dark:border-blue-800/50">
                    <div className="flex items-center space-x-1.5 sm:space-x-2 mb-1.5 sm:mb-2">
                      <div className="w-5 h-5 sm:w-6 sm:h-6 bg-blue-500 rounded-md sm:rounded-lg flex items-center justify-center">
                        <Package className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-white" />
                      </div>
                      <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">Cards</span>
                    </div>
                    <p className="text-base sm:text-lg font-bold text-blue-800 dark:text-blue-300">
                      {game.totalCards.toLocaleString()}
                    </p>
                  </div>

                  <div className="bg-purple-50 dark:bg-purple-950/30 rounded-lg sm:rounded-xl p-2.5 sm:p-3 border border-purple-200/50 dark:border-purple-800/50">
                    <div className="flex items-center space-x-1.5 sm:space-x-2 mb-1.5 sm:mb-2">
                      <div className="w-5 h-5 sm:w-6 sm:h-6 bg-purple-500 rounded-md sm:rounded-lg flex items-center justify-center">
                        <ShoppingCart className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-white" />
                      </div>
                      <span className="text-xs font-semibold text-purple-700 dark:text-purple-400">Listed</span>
                    </div>
                    <p className="text-base sm:text-lg font-bold text-purple-800 dark:text-purple-300">
                      {game.listedCards}
                    </p>
                  </div>
                </div>
              </div>

              {/* Status Indicators - Mobile Optimized */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-0">
                <div className="flex items-center flex-wrap gap-2">
                  {game.listedCards > 0 && (
                    <div className="flex items-center space-x-1 sm:space-x-1.5 bg-blue-100 dark:bg-blue-900/30 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full shadow-sm border border-blue-200/50 dark:border-blue-800/50">
                      <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-blue-500 rounded-full animate-bounce-gentle"></div>
                      <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                        <span className="hidden sm:inline">Active </span>Sales
                      </span>
                    </div>
                  )}
                  
                  {game.lowStockCards > 0 && (
                    <div className="flex items-center space-x-1 sm:space-x-1.5 bg-orange-100 dark:bg-orange-900/30 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full shadow-sm border border-orange-200/50 dark:border-orange-800/50">
                      <AlertTriangle className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-orange-600 dark:text-orange-400 animate-pulse-soft" />
                      <span className="text-xs font-semibold text-orange-700 dark:text-orange-400">
                        {game.lowStockCards} Low<span className="hidden sm:inline"> Stock</span>
                      </span>
                    </div>
                  )}
                </div>

                {/* Quick Action */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full">
                    View Details →
                  </div>
                </div>
              </div>

              {/* Top Card Highlight - Mobile Optimized */}
              {game.topCard && (
                <div className="mt-4 sm:mt-6 pt-3 sm:pt-4 border-t border-gray-200/60 dark:border-gray-700/60">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
                        Highest Value Card
                      </p>
                      <p className="text-sm font-bold text-gray-900 dark:text-white truncate pr-2">
                        {game.topCard.name}
                      </p>
                    </div>
                    <p className="text-base sm:text-lg font-bold text-blue-600 dark:text-blue-400 flex-shrink-0">
                      ${game.topCard.value.toFixed(2)}
                    </p>
                  </div>
                </div>
              )}

            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

export default GamesOverview;
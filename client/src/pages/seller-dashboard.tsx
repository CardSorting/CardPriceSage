import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Link } from 'wouter';

// UI Components
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';

// Icons
import { 
  Package, 
  ShoppingCart, 
  Settings, 
  Menu, 
  ChevronRight, 
  ChevronDown,
  Grid3X3,
  List,
  AlertTriangle,
  CheckCircle,
  MoreHorizontal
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

interface NavItem {
  id: string;
  label: string;
  icon: any;
  badge?: number;
  children?: NavItem[];
}

// Valid sections for routing
const VALID_SECTIONS = ['unsorted', 'games', 'listings', 'orders', 'settings'];

// Navigation configuration with inventory organization
const navigationItems: NavItem[] = [
  {
    id: 'inventory',
    label: 'Inventory',
    icon: Package,
    children: [
      { id: 'unsorted', label: 'Unsorted Cards', icon: AlertTriangle },
      { id: 'games', label: 'Game Collections', icon: Package },
      { id: 'listings', label: 'Active Listings', icon: ShoppingCart }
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

function SellerDashboard() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [location, navigate] = useLocation();
  const queryClient = useQueryClient();

  // Mobile states
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  
  // Extract current section from URL
  const getCurrentSection = (): string => {
    const pathSegments = location.split('/');
    const section = pathSegments[2]; // /manage/section
    return VALID_SECTIONS.includes(section) ? section : 'unsorted';
  };

  const [activeSection, setActiveSection] = useState(getCurrentSection());
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['inventory']));

  // Fetch user cards
  const { data: userCards = [], isLoading } = useQuery<UserCard[]>({
    queryKey: ['/api/cards'],
    enabled: isAuthenticated
  });

  // Toggle listing mutation
  const toggleListingMutation = useMutation({
    mutationFn: async ({ cardId, forSale }: { cardId: number; forSale: boolean }) => {
      const response = await fetch(`/api/cards/${cardId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forSale })
      });
      if (!response.ok) throw new Error('Failed to update listing status');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      toast({ title: 'Success', description: 'Listing status updated' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update listing status', variant: 'destructive' });
    }
  });

  // Navigation handlers
  const handleNavigation = (sectionId: string) => {
    if (sectionId === 'games') {
      navigate('/games');
      setSidebarOpen(false);
      return;
    }
    setActiveSection(sectionId);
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

  const handleQuickToggleListing = (cardId: number, forSale: boolean) => {
    toggleListingMutation.mutate({ cardId, forSale });
  };

  // Separate cards by status for metrics and display
  const unsortedCards = (userCards as UserCard[]).filter(card => !card.game || card.game === '' || card.game === 'Unknown');
  const sortedCards = (userCards as UserCard[]).filter(card => card.game && card.game !== '' && card.game !== 'Unknown');
  const listedCards = (userCards as UserCard[]).filter(card => card.forSale);

  // Calculate metrics from real data (prices stored in cents, convert to dollars)
  const metrics = {
    totalCards: (userCards as UserCard[]).reduce((sum, card) => sum + card.quantity, 0),
    totalValue: (userCards as UserCard[]).reduce((sum, card) => sum + ((card.estimatedValue || 0) / 100) * card.quantity, 0),
    unsortedCards: unsortedCards.length,
    sortedCards: sortedCards.length,
    forSaleCards: listedCards.reduce((sum, card) => sum + card.quantity, 0),
    forSaleValue: listedCards.reduce((sum, card) => sum + (((card.salePrice || card.estimatedValue || 0) / 100) * card.quantity), 0),
    lowStockCards: (userCards as UserCard[]).filter(card => card.quantity <= 2).length,
    games: Array.from(new Set(sortedCards.map(card => card.game))).filter(Boolean).length
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-12">
            <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium mb-2">Authentication Required</h3>
            <p className="text-muted-foreground mb-4">Please log in to access your seller dashboard</p>
            <Button>Log In</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="flex h-screen">
        {/* Desktop Sidebar */}
        <div className="hidden lg:flex w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700">
          <DesktopSidebar
            navigationItems={navigationItems}
            activeSection={activeSection}
            expandedSections={expandedSections}
            metrics={metrics}
            onNavigate={handleNavigation}
            onToggleSection={handleToggleSection}
          />
        </div>

        {/* Mobile Sidebar */}
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" className="p-0 w-64">
            <MobileSidebar
              navigationItems={navigationItems}
              activeSection={activeSection}
              expandedSections={expandedSections}
              metrics={metrics}
              onNavigate={handleNavigation}
              onToggleSection={handleToggleSection}
            />
          </SheetContent>
        </Sheet>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="ghost" size="sm" className="lg:hidden">
                      <Menu className="h-5 w-5" />
                    </Button>
                  </SheetTrigger>
                </Sheet>
                <div>
                  <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                    {getSectionTitle(activeSection)}
                  </h1>
                  <p className="text-sm text-gray-500">Seller Dashboard</p>
                </div>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-auto p-6">
            {/* Metrics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <Card>
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500">Total Cards</p>
                      <p className="text-lg font-bold">{metrics.totalCards}</p>
                    </div>
                    <Package className="h-6 w-6 text-blue-600" />
                  </div>
                </div>
              </Card>
              
              <Card>
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500">Total Value</p>
                      <p className="text-lg font-bold text-green-600">${metrics.totalValue.toFixed(2)}</p>
                    </div>
                    <Package className="h-6 w-6 text-green-600" />
                  </div>
                </div>
              </Card>
              
              <Card>
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500">Active Listings</p>
                      <p className="text-lg font-bold text-blue-600">{metrics.forSaleCards}</p>
                    </div>
                    <ShoppingCart className="h-6 w-6 text-blue-600" />
                  </div>
                </div>
              </Card>
              
              <Card>
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500">Low Stock</p>
                      <p className="text-lg font-bold text-red-600">{metrics.lowStockCards}</p>
                    </div>
                    <AlertTriangle className="h-6 w-6 text-red-600" />
                  </div>
                </div>
              </Card>
            </div>

            {/* Section Content */}
            {renderSectionContent(activeSection, userCards as UserCard[], metrics, isLoading, viewMode, setViewMode, handleQuickToggleListing)}
          </div>
        </div>
      </div>
    </div>
  );
}

function MobileSidebar({
  navigationItems,
  activeSection,
  expandedSections,
  metrics,
  onNavigate,
  onToggleSection
}: {
  navigationItems: NavItem[];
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
        {navigationItems.map((section) => {
          const IconComponent = section.icon;
          const isExpanded = expandedSections.has(section.id);
          const hasActiveChild = section.children?.some(child => child.id === activeSection);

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
                  {section.children.map((child) => {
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

function DesktopSidebar(props: Parameters<typeof MobileSidebar>[0]) {
  return <MobileSidebar {...props} />;
}

// Helper functions
function getSectionTitle(section: string): string {
  const titles: Record<string, string> = {
    unsorted: 'Unsorted Cards',
    games: 'Game Collections',
    listings: 'Active Listings',
    orders: 'Orders',
    settings: 'Settings'
  };
  return titles[section] || 'Unsorted Cards';
}

function renderSectionContent(
  section: string, 
  cards: UserCard[], 
  metrics: any, 
  isLoading: boolean,
  viewMode: 'grid' | 'list',
  setViewMode: (mode: 'grid' | 'list') => void,
  handleQuickToggleListing: (cardId: number, forSale: boolean) => void
) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-sm text-gray-500">Loading...</div>
        </div>
      </div>
    );
  }

  // Filter cards for each section
  const unsortedCards = cards.filter(card => !card.game || card.game === '' || card.game === 'Unknown');
  const sortedCards = cards.filter(card => card.game && card.game !== '' && card.game !== 'Unknown');
  const listedCards = cards.filter(card => card.forSale);

  switch (section) {
    case 'unsorted':
      return <UnsortedCardsContent cards={unsortedCards} viewMode={viewMode} setViewMode={setViewMode} />;
    case 'sorted':
      return <SortedCardsContent cards={sortedCards} viewMode={viewMode} setViewMode={setViewMode} />;
    case 'listings':
      return <ActiveListingsContent cards={listedCards} viewMode={viewMode} setViewMode={setViewMode} />;
    case 'orders':
      return <OrdersContent cards={cards} metrics={metrics} />;
    case 'settings':
      return <SettingsContent />;
    default:
      return <UnsortedCardsContent cards={unsortedCards} viewMode={viewMode} setViewMode={setViewMode} />;
  }
}

// Section Components
function UnsortedCardsContent({ cards, viewMode, setViewMode }: { 
  cards: UserCard[]; 
  viewMode: 'grid' | 'list';
  setViewMode: (mode: 'grid' | 'list') => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Unsorted Cards ({cards.length})</h2>
          <p className="text-sm text-gray-500">Cards that need game assignment</p>
        </div>
        <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} />
      </div>

      {cards.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">All cards sorted!</h3>
            <p className="text-gray-500 dark:text-gray-400">
              All your cards have been properly assigned to games.
            </p>
          </CardContent>
        </Card>
      ) : (
        <CardGrid cards={cards} viewMode={viewMode} showSortingActions={true} />
      )}
    </div>
  );
}

function SortedCardsContent({ cards, viewMode, setViewMode }: { 
  cards: UserCard[]; 
  viewMode: 'grid' | 'list';
  setViewMode: (mode: 'grid' | 'list') => void;
}) {
  // Get unique values for filters and calculate default game
  const games = Array.from(new Set(cards.map(card => card.game).filter(Boolean))).sort();
  
  // Find the most common game to use as default (for performance)
  const gameCardCounts = games.map(game => ({
    game,
    count: cards.filter(card => card.game === game).length
  }));
  const defaultGame = gameCardCounts.length > 0 
    ? gameCardCounts.sort((a, b) => b.count - a.count)[0].game 
    : 'all';

  const [selectedGame, setSelectedGame] = useState<string>(defaultGame);
  const [sortBy, setSortBy] = useState<string>('game');
  const [conditionFilter, setConditionFilter] = useState<string>('all');
  const [listingFilter, setListingFilter] = useState<string>('all');
  const conditions = Array.from(new Set(cards.map(card => card.condition).filter(Boolean))).sort();

  // Apply filters
  const filteredCards = cards.filter(card => {
    if (selectedGame !== 'all' && card.game !== selectedGame) return false;
    if (conditionFilter !== 'all' && card.condition !== conditionFilter) return false;
    if (listingFilter === 'listed' && !card.forSale) return false;
    if (listingFilter === 'unlisted' && card.forSale) return false;
    return true;
  });

  // Sort cards
  const sortedCards = [...filteredCards].sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return a.cardName.localeCompare(b.cardName);
      case 'value':
        return (b.estimatedValue || 0) - (a.estimatedValue || 0);
      case 'quantity':
        return b.quantity - a.quantity;
      case 'condition':
        return a.condition.localeCompare(b.condition);
      case 'game':
      default:
        return (a.game || '').localeCompare(b.game || '');
    }
  });

  // Group cards by game for display
  const gameGroups = sortedCards.reduce((groups, card) => {
    const game = card.game || 'Unknown';
    if (!groups[game]) groups[game] = [];
    groups[game].push(card);
    return groups;
  }, {} as Record<string, UserCard[]>);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">
            Sorted by Game ({filteredCards.length})
            {selectedGame !== 'all' && (
              <span className="text-blue-600 ml-2">• {selectedGame}</span>
            )}
          </h2>
          <p className="text-sm text-gray-500">
            {selectedGame === 'all' 
              ? 'Cards organized by their respective games' 
              : `Showing ${selectedGame} cards for optimized performance`
            }
          </p>
        </div>
        <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} />
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Game</label>
          <select 
            value={selectedGame} 
            onChange={(e) => setSelectedGame(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Games ({cards.length}) - May be slower</option>
            {games.map(game => (
              <option key={game} value={game}>
                {game} ({cards.filter(card => card.game === game).length})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Condition</label>
          <select 
            value={conditionFilter} 
            onChange={(e) => setConditionFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Conditions</option>
            {conditions.map(condition => (
              <option key={condition} value={condition}>
                {condition} ({cards.filter(card => card.condition === condition).length})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Listing Status</label>
          <select 
            value={listingFilter} 
            onChange={(e) => setListingFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Cards</option>
            <option value="listed">Listed for Sale ({cards.filter(card => card.forSale).length})</option>
            <option value="unlisted">Not Listed ({cards.filter(card => !card.forSale).length})</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Sort By</label>
          <select 
            value={sortBy} 
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500"
          >
            <option value="game">Game</option>
            <option value="name">Card Name</option>
            <option value="value">Highest Value</option>
            <option value="quantity">Most Quantity</option>
            <option value="condition">Condition</option>
          </select>
        </div>

        <div className="flex items-end">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => {
              setSelectedGame(defaultGame);
              setSortBy('game');
              setConditionFilter('all');
              setListingFilter('all');
            }}
            className="text-xs"
          >
            Reset Filters
          </Button>
        </div>
      </div>

      {filteredCards.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            {cards.length === 0 ? (
              <>
                <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">No sorted cards yet</h3>
                <p className="text-gray-500 dark:text-gray-400">
                  Cards will appear here once you assign them to specific games.
                </p>
              </>
            ) : (
              <>
                <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">No cards match filters</h3>
                <p className="text-gray-500 dark:text-gray-400">
                  Try adjusting your filter criteria to see more cards.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {selectedGame === 'all' ? (
            // Show grouped by game when viewing all games
            Object.entries(gameGroups).map(([game, gameCards]) => (
              <div key={game}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <h3 className="text-md font-medium text-gray-900 dark:text-gray-100">{game}</h3>
                    <Badge variant="secondary">{gameCards.length} cards</Badge>
                    <div className="text-xs text-gray-500">
                      Total Value: ${gameCards.reduce((sum, card) => sum + ((card.estimatedValue || 0) / 100) * card.quantity, 0).toFixed(2)}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedGame(game)}
                    className="text-xs"
                  >
                    View All {game} →
                  </Button>
                </div>
                <CardGrid cards={gameCards} viewMode={viewMode} showSortingActions={false} />
              </div>
            ))
          ) : (
            // Show flat list when filtering by specific game
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <h3 className="text-md font-medium text-gray-900 dark:text-gray-100">{selectedGame}</h3>
                  <Badge variant="secondary">{filteredCards.length} cards</Badge>
                  <div className="text-xs text-gray-500">
                    Total Value: ${filteredCards.reduce((sum, card) => sum + ((card.estimatedValue || 0) / 100) * card.quantity, 0).toFixed(2)}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedGame('all')}
                  className="text-xs"
                >
                  ← Back to All Games
                </Button>
              </div>
              <CardGrid cards={filteredCards} viewMode={viewMode} showSortingActions={false} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ActiveListingsContent({ cards, viewMode, setViewMode }: { 
  cards: UserCard[]; 
  viewMode: 'grid' | 'list';
  setViewMode: (mode: 'grid' | 'list') => void;
}) {
  const [gameFilter, setGameFilter] = useState<string>('all');
  
  const games = Array.from(new Set(cards.map(card => card.game).filter(Boolean)));
  const filteredCards = gameFilter === 'all' ? cards : cards.filter(card => card.game === gameFilter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Active Listings ({filteredCards.length})</h2>
          <p className="text-sm text-gray-500">Cards currently listed for sale</p>
        </div>
        <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} />
      </div>

      {games.length > 0 && (
        <div className="flex items-center space-x-2">
          <label className="text-sm font-medium">Filter by game:</label>
          <select 
            value={gameFilter} 
            onChange={(e) => setGameFilter(e.target.value)}
            className="px-3 py-1 border border-gray-300 rounded-md text-sm"
          >
            <option value="all">All Games ({cards.length})</option>
            {games.map(game => (
              <option key={game} value={game}>
                {game} ({cards.filter(card => card.game === game).length})
              </option>
            ))}
          </select>
        </div>
      )}

      {filteredCards.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <ShoppingCart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">No active listings</h3>
            <p className="text-gray-500 dark:text-gray-400">
              {gameFilter === 'all' ? 
                'Start by listing some cards for sale from your inventory.' :
                `No ${gameFilter} cards are currently listed for sale.`
              }
            </p>
          </CardContent>
        </Card>
      ) : (
        <CardGrid cards={filteredCards} viewMode={viewMode} showListingActions={true} />
      )}
    </div>
  );
}

// Helper Components
function ViewModeToggle({ viewMode, setViewMode }: {
  viewMode: 'grid' | 'list';
  setViewMode: (mode: 'grid' | 'list') => void;
}) {
  return (
    <div className="flex items-center space-x-1 bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
      <Button
        variant={viewMode === 'grid' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => setViewMode('grid')}
        className="h-8 w-8 p-0"
      >
        <Grid3X3 className="h-4 w-4" />
      </Button>
      <Button
        variant={viewMode === 'list' ? 'default' : 'ghost'}
        size="sm"
        onClick={() => setViewMode('list')}
        className="h-8 w-8 p-0"
      >
        <List className="h-4 w-4" />
      </Button>
    </div>
  );
}

function CardGrid({ cards, viewMode, showSortingActions = false, showListingActions = false }: {
  cards: UserCard[];
  viewMode: 'grid' | 'list';
  showSortingActions?: boolean;
  showListingActions?: boolean;
}) {
  return (
    <div className={`
      ${viewMode === 'grid' 
        ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4' 
        : 'space-y-3'
      }
    `}>
      {cards.map((card) => (
        <Link key={card.id} href={`/manage/product/${card.id}`}>
          <Card className="overflow-hidden hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4">
              {viewMode === 'grid' ? (
                <div className="space-y-4">
                  {/* Card Image */}
                  <div className="aspect-[3/4] bg-gray-100 rounded-lg overflow-hidden">
                    <div className="w-full h-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                      <Package className="h-8 w-8 text-gray-400" />
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="space-y-2">
                    <h3 className="font-semibold text-sm truncate">{card.cardName}</h3>
                    <p className="text-xs text-gray-500 truncate">{card.game || 'Unassigned'}</p>
                    
                    {/* Key Metrics Row */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">Qty: {card.quantity}</span>
                      <span className="font-semibold text-green-600">
                        ${((card.estimatedValue || 0) / 100).toFixed(2)}
                      </span>
                    </div>
                    
                    {/* Status */}
                    <Badge variant={card.forSale ? "default" : "secondary"} className="text-xs">
                      {card.forSale ? "Listed" : "Inventory"}
                    </Badge>
                  </div>
                </div>
              ) : (
                // List View
                <div className="flex items-center space-x-4">
                  {/* Card Image */}
                  <div className="w-12 h-16 bg-gray-200 dark:bg-gray-700 rounded flex-shrink-0 flex items-center justify-center">
                    <Package className="h-6 w-6 text-gray-400" />
                  </div>
                  
                  {/* Card Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-medium text-gray-900 dark:text-gray-100">{card.cardName}</h3>
                        <p className="text-sm text-gray-500">{card.game || 'Unassigned'} • {card.condition}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-semibold text-green-600">
                          ${((card.estimatedValue || 0) / 100).toFixed(2)}
                        </p>
                        <p className="text-sm text-gray-500">Qty: {card.quantity}</p>
                      </div>
                    </div>
                    
                    {/* Status Row */}
                    <div className="flex items-center space-x-2 mt-2">
                      <Badge variant={card.forSale ? "default" : "secondary"}>
                        {card.forSale ? `Listed $${((card.salePrice || 0) / 100).toFixed(2)}` : "Inventory"}
                      </Badge>
                      {card.quantity <= 2 && (
                        <Badge variant="destructive">Low Stock</Badge>
                      )}
                      {showSortingActions && !card.game && (
                        <Badge variant="outline" className="text-orange-600">
                          Needs Sorting
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}

function OrdersContent({ cards, metrics }: { cards: UserCard[]; metrics: any }) {
  const forSaleCards = cards.filter(card => card.forSale);
  
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Active Listings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.forSaleCards}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Listing Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${metrics.forSaleValue.toFixed(2)}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500">No recent orders to display.</p>
        </CardContent>
      </Card>
    </div>
  );
}

function SettingsContent() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Settings</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-gray-500">Settings options will be available here.</p>
      </CardContent>
    </Card>
  );
}

export default SellerDashboard;
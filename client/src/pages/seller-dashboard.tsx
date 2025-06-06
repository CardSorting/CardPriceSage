import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useLocation, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Package, 
  DollarSign, 
  TrendingUp, 
  ShoppingCart,
  AlertTriangle,
  Plus,
  Settings,
  Download,
  BarChart3,
  Users,
  FileText,
  Activity,
  Edit,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Search,
  Filter,
  Grid3X3,
  List,
  Eye,
  Trash2,
  Star,
  Clock,
  Target,
  CreditCard,
  Archive,
  Bell
} from "lucide-react";

// Types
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
const VALID_SECTIONS = ['unsorted', 'sorted', 'listings', 'orders', 'settings'];

// Navigation configuration with inventory organization
const navigationItems: NavItem[] = [
  {
    id: 'inventory',
    label: 'Inventory',
    icon: Package,
    children: [
      { id: 'unsorted', label: 'Unsorted Cards', icon: AlertTriangle },
      { id: 'sorted', label: 'Sorted by Game', icon: Package },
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
  const [location, setLocation] = useLocation();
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

  // Fetch cards data
  const { data: userCards = [], isLoading } = useQuery<UserCard[]>({
    queryKey: ['/api/cards'],
    enabled: isAuthenticated,
  });

  // Update section when URL changes
  useEffect(() => {
    const newSection = getCurrentSection();
    if (newSection !== activeSection) {
      setActiveSection(newSection);
    }
  }, [location]);

  // Navigation handler
  const handleSectionChange = (section: string) => {
    if (VALID_SECTIONS.includes(section)) {
      setActiveSection(section);
      setLocation(`/manage/${section}`);
      setSidebarOpen(false); // Close mobile menu
    }
  };

  // Toggle sidebar sections
  const toggleSection = (sectionId: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionId)) {
      newExpanded.delete(sectionId);
    } else {
      newExpanded.add(sectionId);
    }
    setExpandedSections(newExpanded);
  };

  // Quick toggle listing mutation
  const toggleListingMutation = useMutation({
    mutationFn: async ({ cardId, forSale }: { cardId: number; forSale: boolean }) => {
      const response = await fetch(`/api/cards/${cardId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forSale })
      });
      if (!response.ok) throw new Error('Failed to update listing');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      toast({
        title: "Listing Updated",
        description: "Card listing status has been updated successfully."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update listing status",
        variant: "destructive"
      });
    }
  });

  const handleQuickToggleListing = (cardId: number, forSale: boolean) => {
    toggleListingMutation.mutate({ cardId, forSale });
  };

  // Separate cards by status for metrics and display
  const unsortedCards = userCards.filter(card => !card.game || card.game === '' || card.game === 'Unknown');
  const sortedCards = userCards.filter(card => card.game && card.game !== '' && card.game !== 'Unknown');
  const listedCards = userCards.filter(card => card.forSale);

  // Calculate metrics from real data (prices stored in cents, convert to dollars)
  const metrics = {
    totalCards: userCards.reduce((sum, card) => sum + card.quantity, 0),
    totalValue: userCards.reduce((sum, card) => sum + ((card.estimatedValue || 0) / 100) * card.quantity, 0),
    unsortedCards: unsortedCards.length,
    sortedCards: sortedCards.length,
    forSaleCards: listedCards.reduce((sum, card) => sum + card.quantity, 0),
    forSaleValue: listedCards.reduce((sum, card) => sum + (((card.salePrice || card.estimatedValue || 0) / 100) * card.quantity), 0),
    lowStockCards: userCards.filter(card => card.quantity <= 2).length,
    games: Array.from(new Set(sortedCards.map(card => card.game))).filter(Boolean).length
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-8">
            <ShoppingCart className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h1 className="text-xl font-bold mb-2">Authentication Required</h1>
            <p className="text-muted-foreground mb-4">Please log in to access your seller dashboard.</p>
            <Button>Sign In</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
      {/* Mobile Navigation Sheet */}
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-80 p-0">
          <MobileSidebar
            navigationItems={navigationItems}
            activeSection={activeSection}
            expandedSections={expandedSections}
            metrics={metrics}
            onSectionChange={handleSectionChange}
            onToggleSection={toggleSection}
          />
        </SheetContent>
      </Sheet>

      {/* Desktop Sidebar */}
      <div className="hidden lg:block w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 h-screen flex flex-col">
        <DesktopSidebar
          navigationItems={navigationItems}
          activeSection={activeSection}
          expandedSections={expandedSections}
          metrics={metrics}
          onSectionChange={handleSectionChange}
          onToggleSection={toggleSection}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <div className="lg:hidden sticky top-0 z-30 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </Button>
              <div>
                <h1 className="text-lg font-bold text-gray-900 dark:text-white">
                  {getSectionTitle(activeSection)}
                </h1>
                <p className="text-xs text-gray-500">Seller Dashboard</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {metrics.lowStockCards > 0 && (
                <Button variant="ghost" size="sm" className="relative">
                  <Bell className="h-4 w-4" />
                  <span className="absolute -top-1 -right-1 h-4 w-4 bg-red-500 rounded-full text-xs text-white flex items-center justify-center">
                    {metrics.lowStockCards}
                  </span>
                </Button>
              )}
              <Button variant="ghost" size="sm">
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Desktop Top Bar */}
        <div className="hidden lg:block bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {getSectionTitle(activeSection)}
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Manage your trading card business
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
              <Button variant="outline" size="sm" onClick={() => setLocation('/collection')}>
                <Package className="h-4 w-4 mr-2" />
                Collection
              </Button>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Add Product
              </Button>
              <Button variant="ghost" size="sm">
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 p-4 lg:p-6 overflow-y-auto">
          {/* Mobile Stats */}
          <div className="lg:hidden mb-6">
            <div className="grid grid-cols-2 gap-3">
              <Card className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">Total Cards</p>
                    <p className="text-lg font-bold">{metrics.totalCards}</p>
                  </div>
                  <Package className="h-6 w-6 text-blue-600" />
                </div>
              </Card>
              <Card className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">Value</p>
                    <p className="text-lg font-bold">${metrics.totalValue.toFixed(0)}</p>
                  </div>
                  <DollarSign className="h-6 w-6 text-green-600" />
                </div>
              </Card>
              <Card className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">Listed</p>
                    <p className="text-lg font-bold">{metrics.forSaleCards}</p>
                  </div>
                  <ShoppingCart className="h-6 w-6 text-purple-600" />
                </div>
              </Card>
              <Card className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">Low Stock</p>
                    <p className="text-lg font-bold text-red-600">{metrics.lowStockCards}</p>
                  </div>
                  <AlertTriangle className="h-6 w-6 text-red-600" />
                </div>
              </Card>
            </div>
          </div>

          {/* Alerts */}
          {metrics.lowStockCards > 0 && (
            <div className="mb-6">
              <Card className="p-4 border-l-4 border-l-red-500 bg-red-50 dark:bg-red-900/20">
                <div className="flex items-center space-x-3">
                  <AlertTriangle className="h-4 w-4 text-red-600 flex-shrink-0" />
                  <div className="min-w-0">
                    <h3 className="font-medium text-sm">Low Stock Alert</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      {metrics.lowStockCards} cards have low quantities (≤2)
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* Section Content */}
          {renderSectionContent(activeSection, userCards, metrics, isLoading, viewMode, setViewMode)}
        </div>
      </div>
    </div>
  );
}

// Mobile Sidebar Component
function MobileSidebar({
  navigationItems,
  activeSection,
  expandedSections,
  metrics,
  onSectionChange,
  onToggleSection
}: {
  navigationItems: NavItem[];
  activeSection: string;
  expandedSections: Set<string>;
  metrics: any;
  onSectionChange: (section: string) => void;
  onToggleSection: (sectionId: string) => void;
}) {
  return (
    <div className="h-full flex flex-col bg-white dark:bg-gray-900">
      {/* Header */}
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

      {/* Navigation */}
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

              {/* Sub-navigation */}
              {section.children && isExpanded && (
                <div className="ml-4 mt-1 space-y-1">
                  {section.children.map((child) => {
                    const ChildIconComponent = child.icon;
                    return (
                      <Button
                        key={child.id}
                        variant={child.id === activeSection ? "secondary" : "ghost"}
                        className="w-full justify-start text-left font-normal text-sm"
                        onClick={() => onSectionChange(child.id)}
                      >
                        <ChildIconComponent className="h-3 w-3 mr-3" />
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

      {/* Footer */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        <div className="text-xs text-gray-500 text-center">
          <p>Trading Card Management</p>
          <p>Version 2.0.0</p>
        </div>
      </div>
    </div>
  );
}

// Desktop Sidebar Component (same structure as mobile but different styling)
function DesktopSidebar(props: Parameters<typeof MobileSidebar>[0]) {
  return <MobileSidebar {...props} />;
}

// Helper functions
function getSectionTitle(section: string): string {
  const titles: Record<string, string> = {
    unsorted: 'Unsorted Cards',
    sorted: 'Sorted by Game',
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
  setViewMode: (mode: 'grid' | 'list') => void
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
function ProductsContent({ cards, viewMode, setViewMode }: { 
  cards: UserCard[]; 
  viewMode: 'grid' | 'list';
  setViewMode: (mode: 'grid' | 'list') => void;
}) {
  return (
    <div className="space-y-4">
      {/* Mobile/Desktop Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Products ({cards.length})</h2>
        <div className="flex items-center space-x-2">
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
        </div>
      </div>

      {cards.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium mb-2">No products found</h3>
            <p className="text-muted-foreground mb-4">Start by adding your first trading card</p>
            <Button>Add Product</Button>
          </CardContent>
        </Card>
      ) : (
        <div className={`
          ${viewMode === 'grid' 
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4' 
            : 'space-y-3'
          }
        `}>
          {cards.map((card) => (
            viewMode === 'grid' ? (
              <Link key={card.id} href={`/manage/product/${card.id}`}>
                <Card className="overflow-hidden hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="p-4">
                    <div className="space-y-4">
                      {/* Card Image */}
                      {card.cardImage ? (
                        <div className="aspect-[3/4] bg-gray-100 rounded-lg overflow-hidden">
                          <img 
                            src={`data:image/jpeg;base64,${card.cardImage}`}
                            alt={card.cardName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="aspect-[3/4] bg-gray-100 rounded-lg flex items-center justify-center">
                          <Package className="h-8 w-8 text-gray-400" />
                        </div>
                      )}

                      {/* Card Info */}
                      <div className="space-y-2">
                        <h3 className="font-semibold text-sm truncate text-gray-900 dark:text-white">
                          {card.cardName}
                        </h3>
                        <p className="text-xs text-gray-500 truncate">{card.game} • {card.setName}</p>
                      </div>

                      {/* Key Metrics Grid */}
                      <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="space-y-1">
                          <div className="text-2xl font-bold text-blue-600">
                            {card.quantity}
                          </div>
                          <div className="text-xs text-gray-500 uppercase tracking-wide">
                            Stock
                          </div>
                        </div>
                        <div className="space-y-1">
                          <div className="text-2xl font-bold text-green-600">
                            ${((card.salePrice || card.estimatedValue || 0) / 100).toFixed(2)}
                          </div>
                          <div className="text-xs text-gray-500 uppercase tracking-wide">
                            Price
                          </div>
                        </div>
                      </div>

                      {/* Total Value */}
                      <div className="text-center bg-purple-50 dark:bg-purple-900/20 rounded-lg py-3">
                        <div className="text-xl font-bold text-purple-600">
                          ${(((card.salePrice || card.estimatedValue || 0) / 100) * card.quantity).toFixed(2)}
                        </div>
                        <div className="text-xs text-purple-600 uppercase tracking-wide font-medium">
                          Total Value
                        </div>
                      </div>

                      {/* Status */}
                      <div className="flex justify-center">
                        <Badge 
                          variant={card.forSale ? "default" : "secondary"} 
                          className="text-xs px-3 py-1"
                        >
                          {card.forSale ? "Listed for Sale" : "In Inventory"}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ) : (
              <Link key={card.id} href={`/manage/product/${card.id}`}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-6">
                      {/* Card Image */}
                      <div className="flex-shrink-0">
                        {card.cardImage ? (
                          <div className="w-16 h-20 bg-gray-100 rounded-lg overflow-hidden">
                            <img 
                              src={`data:image/jpeg;base64,${card.cardImage}`}
                              alt={card.cardName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="w-16 h-20 bg-gray-100 rounded-lg flex items-center justify-center">
                            <Package className="h-6 w-6 text-gray-400" />
                          </div>
                        )}
                      </div>

                      {/* Card Info */}
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-lg truncate text-gray-900 dark:text-white">
                          {card.cardName}
                        </h3>
                        <div className="flex items-center space-x-4 mt-1">
                          <span className="text-sm text-gray-600 dark:text-gray-300">{card.game}</span>
                          <span className="text-sm text-gray-600 dark:text-gray-300">{card.setName}</span>
                          <span className="text-sm text-gray-600 dark:text-gray-300">#{card.cardNumber || 'N/A'}</span>
                        </div>
                        <div className="mt-2">
                          <Badge variant="outline" className="text-xs">
                            {card.condition || 'Condition not set'}
                          </Badge>
                        </div>
                      </div>

                      {/* Key Metrics */}
                      <div className="flex items-center space-x-8">
                        {/* Quantity */}
                        <div className="text-center">
                          <div className="text-3xl font-bold text-blue-600">
                            {card.quantity}
                          </div>
                          <div className="text-xs text-gray-500 uppercase tracking-wide">
                            In Stock
                          </div>
                        </div>

                        {/* Sale Price */}
                        <div className="text-center">
                          <div className="text-3xl font-bold text-green-600">
                            ${((card.salePrice || card.estimatedValue || 0) / 100).toFixed(2)}
                          </div>
                          <div className="text-xs text-gray-500 uppercase tracking-wide">
                            Each
                          </div>
                        </div>

                        {/* Total Value */}
                        <div className="text-center">
                          <div className="text-3xl font-bold text-purple-600">
                            ${(((card.salePrice || card.estimatedValue || 0) / 100) * card.quantity).toFixed(2)}
                          </div>
                          <div className="text-xs text-gray-500 uppercase tracking-wide">
                            Total
                          </div>
                        </div>

                        {/* Quick Actions */}
                        <div className="text-center space-y-2">
                          <div className="space-y-1">
                            <Badge 
                              variant={card.forSale ? "default" : "secondary"}
                              className="px-3 py-1 text-sm font-medium"
                            >
                              {card.forSale ? "Listed" : "Inventory"}
                            </Badge>
                            {card.forTrade && (
                              <Badge variant="outline" className="px-3 py-1 text-sm font-medium block">
                                For Trade
                              </Badge>
                            )}
                          </div>
                          
                          {/* Quick Toggle Button */}
                          <div className="pt-2">
                            <Button
                              size="sm"
                              variant={card.forSale ? "outline" : "default"}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleQuickToggleListing(card.id, !card.forSale);
                              }}
                              className="text-xs px-3 py-1"
                            >
                              {card.forSale ? "Deactivate" : "List for Sale"}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          ))}
        </div>
      )}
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
        
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pending Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Current Listings</CardTitle>
        </CardHeader>
        <CardContent>
          {forSaleCards.length === 0 ? (
            <div className="text-center py-8">
              <ShoppingCart className="h-8 w-8 mx-auto text-gray-400 mb-4" />
              <h3 className="font-medium mb-2">No active listings</h3>
              <p className="text-sm text-muted-foreground">Start selling by marking cards for sale</p>
            </div>
          ) : (
            <div className="space-y-2">
              {forSaleCards.map((card) => (
                <div key={card.id} className="flex items-center justify-between p-3 border rounded">
                  <div>
                    <p className="font-medium text-sm">{card.cardName}</p>
                    <p className="text-xs text-gray-500">{card.game} • {card.condition}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-sm">${(((card.salePrice || card.estimatedValue || 0) / 100)).toFixed(2)}</p>
                    <p className="text-xs text-gray-500">Qty: {card.quantity}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}



function SettingsContent() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>General Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Shop Name</label>
              <Input defaultValue="Card Shop" className="mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Default Currency</label>
              <Input defaultValue="USD" className="mt-1" />
            </div>
            <Button>Save Settings</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default SellerDashboard;
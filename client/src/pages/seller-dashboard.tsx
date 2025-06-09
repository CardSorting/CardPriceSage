import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Link } from 'wouter';

// UI Components
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent } from '@/components/ui/sheet';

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
  ArrowRight,
  DollarSign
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
  cardImage: string | null;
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

interface StripeStatus {
  setupComplete: boolean;
  accountId?: string;
}

const VALID_SECTIONS = ['games', 'orders', 'stripe-onboarding', 'balance', 'settings'];

const navigationItems: NavItem[] = [
  {
    id: 'inventory',
    label: 'Inventory',
    icon: Package,
    children: [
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
    id: 'earnings',
    label: 'Earnings',
    icon: DollarSign,
    children: [
      { id: 'stripe-onboarding', label: 'Payment Setup', icon: DollarSign },
      { id: 'balance', label: 'Balance & Payouts', icon: DollarSign }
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

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Stripe Connect status query
  const { data: stripeStatus } = useQuery<StripeStatus>({
    queryKey: ["/api/stripe/connect-status"],
    enabled: !!isAuthenticated
  });
  
  const getCurrentSection = (): string => {
    const pathSegments = location.split('/');
    const section = pathSegments[2];
    return VALID_SECTIONS.includes(section) ? section : 'games';
  };

  const activeSection = getCurrentSection();

  // Handle navigation redirect in useEffect to avoid setState during render
  useEffect(() => {
    const pathSegments = location.split('/');
    const section = pathSegments[2];
    if (!section || !VALID_SECTIONS.includes(section)) {
      navigate('/games');
    }
  }, [location, navigate]);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['inventory', 'sales', 'earnings', 'settings']));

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

  const { data: userCards = [], isLoading } = useQuery<UserCard[]>({
    queryKey: ['/api/cards'],
    enabled: isAuthenticated
  });

  const { mutate: handleQuickToggleListing } = useMutation({
    mutationFn: async (cardId: number) => {
      const card = userCards.find(c => c.id === cardId);
      if (!card) throw new Error('Card not found');
      
      const updateData: any = { forSale: !card.forSale };
      
      // When listing for sale, ensure we have a proper sale price
      if (!card.forSale && !card.salePrice) {
        updateData.salePrice = card.estimatedValue || 0; // Keep in cents
      }
      
      const response = await fetch(`/api/cards/${cardId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      });
      
      if (!response.ok) throw new Error('Failed to update card');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      toast({ 
        title: "Success", 
        description: "Card listing status updated" 
      });
    },
    onError: () => {
      toast({ 
        title: "Error", 
        description: "Failed to update card listing",
        variant: "destructive" 
      });
    }
  });

  const metrics = {
    totalCards: userCards.length,
    totalValue: userCards.reduce((sum, card) => sum + ((card.estimatedValue || 0) / 100), 0),
    forSaleCards: userCards.filter(card => card.forSale).length,
    lowStockCards: userCards.filter(card => card.quantity <= 1).length,
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Please sign in</h1>
          <p className="text-gray-600">You need to be signed in to access the seller dashboard.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black">
      <div className="flex h-screen">
        {/* Desktop Sidebar */}
        <div className="hidden lg:flex w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700">
          <SellerSidebar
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
            <SellerSidebar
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
          {/* Apple-style Header */}
          <div className="sticky top-0 z-50 bg-white/80 dark:bg-black/80 backdrop-blur-xl border-b border-gray-200 dark:border-gray-800">
            <div className="px-4 sm:px-6 lg:px-8">
              <div className="flex items-center justify-between h-16">
                <div className="flex items-center space-x-4">
                  <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setSidebarOpen(true)}>
                    <Menu className="h-5 w-5" />
                  </Button>
                  <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
                    {getSectionTitle(activeSection)}
                  </h1>
                </div>
                <div className="flex items-center space-x-3">
                  {activeSection !== 'settings' && (
                    <div className="flex items-center space-x-2">
                      <Button
                        variant={viewMode === 'grid' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setViewMode('grid')}
                        className="h-8"
                      >
                        <Grid3X3 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant={viewMode === 'list' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setViewMode('list')}
                        className="h-8"
                      >
                        <List className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-auto">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
              {/* Stripe Connect Setup Banner */}
              {stripeStatus && !stripeStatus.setupComplete && (
                <Card className="mb-6 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="bg-blue-100 p-3 rounded-full">
                          <DollarSign className="h-6 w-6 text-blue-600" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-blue-900">Enable Instant Payouts</h3>
                          <p className="text-blue-700 text-sm">
                            Complete your payment setup to receive instant transfers instead of waiting days
                          </p>
                        </div>
                      </div>
                      <Link href="/manage/stripe-onboarding">
                        <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                          Setup Payments
                          <ArrowRight className="h-4 w-4 ml-2" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Metrics Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <Card className="border-0 shadow-sm bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20">
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-blue-600 dark:text-blue-400">Total Cards</p>
                        <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{metrics.totalCards}</p>
                      </div>
                      <Package className="h-8 w-8 text-blue-600" />
                    </div>
                  </div>
                </Card>
                
                <Card className="border-0 shadow-sm bg-gradient-to-r from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20">
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-green-600 dark:text-green-400">Total Value</p>
                        <p className="text-2xl font-bold text-green-900 dark:text-green-100">${metrics.totalValue.toFixed(2)}</p>
                      </div>
                      <Package className="h-8 w-8 text-green-600" />
                    </div>
                  </div>
                </Card>
                
                <Card className="border-0 shadow-sm bg-gradient-to-r from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20">
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-purple-600 dark:text-purple-400">Active Listings</p>
                        <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">{metrics.forSaleCards}</p>
                      </div>
                      <ShoppingCart className="h-8 w-8 text-purple-600" />
                    </div>
                  </div>
                </Card>
                
                <Card className="border-0 shadow-sm bg-gradient-to-r from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20">
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-red-600 dark:text-red-400">Low Stock</p>
                        <p className="text-2xl font-bold text-red-900 dark:text-red-100">{metrics.lowStockCards}</p>
                      </div>
                      <AlertTriangle className="h-8 w-8 text-red-600" />
                    </div>
                  </div>
                </Card>
              </div>

              {/* Section Content */}
              {renderSectionContent(activeSection, userCards, isLoading, viewMode, handleQuickToggleListing)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SellerSidebar({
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
        {/* Marketplace Navigation */}
        <Link href="/">
          <Button
            variant="ghost"
            className="w-full justify-start text-left font-normal mb-4 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-950/30"
          >
            <div className="flex items-center space-x-3">
              <ArrowRight className="h-4 w-4 rotate-180" />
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

function renderSectionContent(
  activeSection: string, 
  userCards: UserCard[], 
  isLoading: boolean, 
  viewMode: 'grid' | 'list', 
  handleQuickToggleListing: (cardId: number) => void
) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="text-lg text-gray-600 dark:text-gray-400">Loading...</div>
        </div>
      </div>
    );
  }

  switch (activeSection) {
    case 'games':
      return <GamesRedirectContent />;
    case 'orders':
      return <OrdersContent />;
    case 'settings':
      return <SettingsContent />;
    default:
      return <GamesRedirectContent />;
  }
}


function GamesRedirectContent() {
  return (
    <div className="text-center py-12">
      <Package className="h-12 w-12 text-blue-600 mx-auto mb-4" />
      <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">Game Collections</h3>
      <p className="text-gray-500 mb-4">View and manage your cards organized by game.</p>
      <Link href="/games">
        <Button className="inline-flex items-center space-x-2">
          <span>View Game Collections</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </Link>
    </div>
  );
}



function OrdersContent() {
  return (
    <div className="text-center py-12">
      <ShoppingCart className="h-12 w-12 text-blue-600 mx-auto mb-4" />
      <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">Order Management</h3>
      <p className="text-gray-500 mb-4">Manage customer orders and track sales.</p>
      <Link href="/manage/orders">
        <Button className="inline-flex items-center space-x-2">
          <span>Manage Orders</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </Link>
    </div>
  );
}

function SettingsContent() {
  return (
    <div className="text-center py-12">
      <Settings className="h-12 w-12 text-gray-400 mx-auto mb-4" />
      <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">Settings</h3>
      <p className="text-gray-500">Settings panel coming soon.</p>
    </div>
  );
}

function CardGrid({ 
  cards, 
  viewMode, 
  onToggleListing 
}: { 
  cards: UserCard[]; 
  viewMode: 'grid' | 'list'; 
  onToggleListing: (cardId: number) => void;
}) {
  if (viewMode === 'grid') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {cards.map((card) => (
          <Card key={card.id} className="hover:shadow-lg transition-shadow duration-200 border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="space-y-3">
                {/* Card Image */}
                <div className="aspect-[3/4] bg-gray-100 rounded-lg overflow-hidden">
                  {card.cardImage && card.cardImage !== 'null' ? (
                    <img 
                      src={`/api/images/card/${card.id}`} 
                      alt={card.cardName}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        e.currentTarget.parentElement!.innerHTML = '<div class="w-full h-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center"><svg class="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg></div>';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                      <Package className="h-8 w-8 text-gray-400" />
                    </div>
                  )}
                </div>
                
                <div>
                  <h3 className="font-medium text-gray-900 dark:text-gray-100 truncate">
                    {card.cardName}
                  </h3>
                  <p className="text-sm text-gray-500">
                    {card.setName || 'Unknown Set'} • {card.game || 'Unknown Game'}
                  </p>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">Value</p>
                    <p className="font-semibold text-green-600">
                      ${((card.estimatedValue || 0) / 100).toFixed(2)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-500">Qty</p>
                    <p className="font-semibold">{card.quantity}</p>
                  </div>
                </div>
                
                <div className="flex items-center justify-between">
                  <Badge variant={card.condition === 'Near Mint' ? 'default' : 'secondary'} className="text-xs">
                    {card.condition}
                  </Badge>
                  <Button
                    size="sm"
                    variant={card.forSale ? "default" : "outline"}
                    onClick={() => onToggleListing(card.id)}
                    className="h-7 px-3 text-xs"
                  >
                    {card.forSale ? 'Listed' : 'List'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {cards.map((card) => (
        <Card key={card.id} className="border-0 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4 flex-1 min-w-0">
                {/* Card Image */}
                <div className="w-12 h-16 bg-gray-200 dark:bg-gray-700 rounded flex-shrink-0 overflow-hidden">
                  {card.cardImage && card.cardImage !== 'null' ? (
                    <img 
                      src={`/api/images/card/${card.id}`} 
                      alt={card.cardName}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        e.currentTarget.parentElement!.innerHTML = '<div class="w-full h-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center"><svg class="h-6 w-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg></div>';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                      <Package className="h-6 w-6 text-gray-400" />
                    </div>
                  )}
                </div>
                
                <div className="min-w-0 flex-1">
                  <h3 className="font-medium text-gray-900 dark:text-gray-100 truncate">
                    {card.cardName}
                  </h3>
                  <p className="text-sm text-gray-500">
                    {card.setName || 'Unknown Set'} • {card.game || 'Unknown Game'} • Qty: {card.quantity}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-4">
                <Badge variant={card.condition === 'Near Mint' ? 'default' : 'secondary'}>
                  {card.condition}
                </Badge>
                <div className="text-right">
                  <p className="font-semibold text-green-600">
                    ${((card.estimatedValue || 0) / 100).toFixed(2)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={card.forSale ? "default" : "outline"}
                  onClick={() => onToggleListing(card.id)}
                >
                  {card.forSale ? 'Listed' : 'List'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function getSectionTitle(section: string): string {
  const titles: Record<string, string> = {
    games: 'Game Collections',
    listings: 'Active Listings',
    orders: 'Orders',
    'stripe-onboarding': 'Payment Setup',
    balance: 'Balance & Payouts',
    settings: 'Settings'
  };
  return titles[section] || 'Dashboard';
}

export default SellerDashboard;
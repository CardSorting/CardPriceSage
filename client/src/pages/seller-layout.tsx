import { useState, useEffect } from 'react';
import { useLocation, Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';

// UI Components
import { Button } from '@/components/ui/button';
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
  ArrowRight,
  DollarSign,
  Store
} from 'lucide-react';

// Page Components
import SellerOrders from './seller-orders-clean';
import StripeOnboarding from './stripe-onboarding';
import MerchantBalance from './merchant-balance-clean';
import GamesOverview from './games-overview-clean';
import SellerSettings from './seller-settings';
import EbayIntegration from './ebay-integration';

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

const VALID_SECTIONS = ['games', 'orders', 'stripe-onboarding', 'balance', 'ebay-integration', 'settings'];

const navigationItems: NavItem[] = [
  {
    id: 'store',
    label: 'Store',
    icon: Package,
    children: [
      { id: 'view-store', label: 'View My Store', icon: ArrowRight }
    ]
  },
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
    id: 'integrations',
    label: 'Integrations',
    icon: Store,
    children: [
      { id: 'ebay-integration', label: 'eBay Sync', icon: Store }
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

function SellerSidebar({
  navigationItems,
  activeSection,
  expandedSections,
  metrics,
  user,
  onNavigate,
  onToggleSection
}: {
  navigationItems: NavItem[];
  activeSection: string;
  expandedSections: Set<string>;
  metrics: any;
  user: any;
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
        {/* Back to Marketplace */}
        <div className="mb-4">
          <Link href="/">
            <Button
              variant="ghost"
              className="w-full justify-start text-left font-normal text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-950/30"
            >
              <div className="flex items-center space-x-3">
                <ArrowRight className="h-4 w-4 rotate-180" />
                <span>Back to Marketplace</span>
              </div>
            </Button>
          </Link>
        </div>

        {/* View Store Button */}
        {user?.storeName && (
          <div className="mb-4">
            <Button
              variant="ghost"
              className="w-full justify-start text-left font-normal text-green-600 hover:text-green-700 hover:bg-green-50 dark:text-green-400 dark:hover:text-green-300 dark:hover:bg-green-950/30"
              onClick={() => window.open(`/store/${user.storeName}`, '_blank')}
            >
              <div className="flex items-center space-x-3">
                <Store className="h-4 w-4" />
                <span>View My Store</span>
                <ArrowRight className="h-3 w-3 ml-auto" />
              </div>
            </Button>
          </div>
        )}
        
        {navigationItems
          .map((section) => {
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

function getSectionTitle(section: string): string {
  const titles: Record<string, string> = {
    games: 'Game Collections',
    orders: 'Orders',
    'stripe-onboarding': 'Payment Setup',
    balance: 'Balance & Payouts',
    settings: 'Settings'
  };
  return titles[section] || 'Dashboard';
}

function renderSectionContent(activeSection: string, userCards: UserCard[]) {
  switch (activeSection) {
    case 'games':
      return <GamesOverview />;
    case 'orders':
      return <SellerOrders />;
    case 'stripe-onboarding':
      return <StripeOnboarding />;
    case 'balance':
      return <MerchantBalance />;
    case 'ebay-integration':
      return <EbayIntegration />;
    case 'settings':
      return <SellerSettings />;
    default:
      return <GamesOverview />;
  }
}

export default function SellerLayout() {
  const { isAuthenticated, user } = useAuth();
  const [location, navigate] = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['inventory', 'sales', 'earnings', 'settings']));

  // Stripe Connect status query
  const { data: stripeStatus } = useQuery<StripeStatus>({
    queryKey: ["/api/stripe/connect-status"],
    enabled: !!isAuthenticated
  });

  // User cards query
  const { data: userCards = [] } = useQuery<UserCard[]>({
    queryKey: ['/api/cards'],
    enabled: isAuthenticated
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
      navigate('/manage/games');
    }
  }, [location, navigate]);

  const handleNavigation = (sectionId: string) => {
    if (sectionId === 'view-store') {
      if (user?.storeName) {
        window.open(`/store/${user.storeName}`, '_blank');
      } else {
        // Navigate to settings to set up store name
        navigate('/manage/settings');
      }
      setSidebarOpen(false);
      return;
    }
    if (sectionId === 'games') {
      navigate('/manage/games');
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

  const metrics = {
    totalCards: userCards.length,
    totalValue: userCards.reduce((sum, card) => sum + (card.estimatedValue || 0), 0) / 100,
    listedCards: userCards.filter(card => card.forSale).length,
    lowStockCards: userCards.filter(card => card.quantity < 5).length
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Please log in to access the seller dashboard.</p>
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
            user={user}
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
              user={user}
              onNavigate={handleNavigation}
              onToggleSection={handleToggleSection}
            />
          </SheetContent>
        </Sheet>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header */}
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
                  {activeSection === 'games' && (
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
              {stripeStatus && !stripeStatus.setupComplete && activeSection !== 'stripe-onboarding' && (
                <div className="mb-6 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-6">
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
                    <Button 
                      onClick={() => navigate('/manage/stripe-onboarding')}
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      Setup Payments
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Section Content */}
              {renderSectionContent(activeSection, userCards)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
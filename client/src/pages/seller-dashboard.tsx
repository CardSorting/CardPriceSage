import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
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
const VALID_SECTIONS = ['dashboard', 'products', 'orders', 'analytics', 'settings'];

// Mobile-first navigation configuration
const navigationItems: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: BarChart3,
    children: [
      { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
      { id: 'analytics', label: 'Analytics', icon: FileText }
    ]
  },
  {
    id: 'inventory',
    label: 'Inventory',
    icon: Package,
    children: [
      { id: 'products', label: 'All Products', icon: Package },
      { id: 'collections', label: 'Collections', icon: Users }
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
      { id: 'general', label: 'General', icon: Settings }
    ]
  }
];

function SellerDashboard() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [location, setLocation] = useLocation();
  
  // Mobile states
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  
  // Extract current section from URL
  const getCurrentSection = (): string => {
    const pathSegments = location.split('/');
    const section = pathSegments[2]; // /manage/section
    return VALID_SECTIONS.includes(section) ? section : 'dashboard';
  };

  const [activeSection, setActiveSection] = useState(getCurrentSection());
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['overview', 'inventory']));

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

  // Calculate metrics from real data
  const metrics = {
    totalCards: userCards.reduce((sum, card) => sum + card.quantity, 0),
    totalValue: userCards.reduce((sum, card) => sum + (card.estimatedValue || 0) * card.quantity, 0),
    forSaleCards: userCards.filter(card => card.forSale).reduce((sum, card) => sum + card.quantity, 0),
    forSaleValue: userCards.filter(card => card.forSale)
      .reduce((sum, card) => sum + (card.salePrice || card.estimatedValue || 0) * card.quantity, 0),
    lowStockCards: userCards.filter(card => card.quantity <= 2).length,
    games: [...new Set(userCards.map(card => card.game))].length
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
    dashboard: 'Dashboard',
    products: 'All Products',
    orders: 'Orders',
    analytics: 'Analytics',
    settings: 'Settings'
  };
  return titles[section] || 'Dashboard';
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

  switch (section) {
    case 'dashboard':
      return <DashboardContent metrics={metrics} />;
    case 'products':
      return <ProductsContent cards={cards} viewMode={viewMode} setViewMode={setViewMode} />;
    case 'orders':
      return <OrdersContent cards={cards} metrics={metrics} />;
    case 'analytics':
      return <AnalyticsContent cards={cards} metrics={metrics} />;
    case 'settings':
      return <SettingsContent />;
    default:
      return <DashboardContent metrics={metrics} />;
  }
}

// Section Components
function DashboardContent({ metrics }: { metrics: any }) {
  return (
    <div className="space-y-6">
      {/* Desktop Key Metrics */}
      <div className="hidden lg:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Inventory</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.totalCards}</div>
            <p className="text-xs text-muted-foreground">{metrics.lowStockCards} low stock</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Inventory Value</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${metrics.totalValue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">
              Average: ${metrics.totalCards > 0 ? (metrics.totalValue / metrics.totalCards).toFixed(2) : '0.00'}
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Listings</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.forSaleCards}</div>
            <p className="text-xs text-muted-foreground">
              {metrics.totalCards > 0 ? ((metrics.forSaleCards / metrics.totalCards) * 100).toFixed(1) : '0.0'}% conversion
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Listing Value</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${metrics.forSaleValue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">Potential revenue</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Button variant="outline" className="h-16 flex-col text-xs">
              <Plus className="h-5 w-5 mb-1" />
              Add Cards
            </Button>
            <Button variant="outline" className="h-16 flex-col text-xs">
              <Edit className="h-5 w-5 mb-1" />
              Bulk Edit
            </Button>
            <Button variant="outline" className="h-16 flex-col text-xs">
              <TrendingUp className="h-5 w-5 mb-1" />
              Price Update
            </Button>
            <Button variant="outline" className="h-16 flex-col text-xs">
              <Download className="h-5 w-5 mb-1" />
              Export Data
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <Plus className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Card added to inventory</p>
                  <p className="text-xs text-gray-500">2 hours ago</p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <TrendingUp className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Price updated</p>
                  <p className="text-xs text-gray-500">1 day ago</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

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
              <Card key={card.id} className="overflow-hidden hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="space-y-3">
                    <div>
                      <h3 className="font-medium text-sm truncate">{card.cardName}</h3>
                      <p className="text-xs text-gray-500">{card.game}</p>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span>Qty: {card.quantity}</span>
                      <span className="font-bold text-green-600">
                        ${((card.estimatedValue || 0) * card.quantity).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <Badge variant={card.forSale ? "default" : "secondary"} className="text-xs">
                        {card.forSale ? "Listed" : "Inventory"}
                      </Badge>
                      <div className="flex space-x-1">
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                          <Eye className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                          <Edit className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card key={card.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-sm truncate">{card.cardName}</h3>
                      <div className="flex items-center space-x-4 mt-1">
                        <span className="text-xs text-gray-500">{card.game}</span>
                        <span className="text-xs text-gray-500">Qty: {card.quantity}</span>
                      </div>
                    </div>
                    <div className="text-right ml-4">
                      <div className="font-bold text-green-600 text-sm">
                        ${((card.estimatedValue || 0) * card.quantity).toFixed(2)}
                      </div>
                      <Badge variant={card.forSale ? "default" : "secondary"} className="text-xs mt-1">
                        {card.forSale ? "Listed" : "Inventory"}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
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
                    <p className="font-medium text-sm">${card.salePrice || card.estimatedValue || 0}</p>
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

function AnalyticsContent({ cards, metrics }: { cards: UserCard[]; metrics: any }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Portfolio Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm">Total Portfolio Value</span>
                <span className="font-bold">${metrics.totalValue.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Average Card Value</span>
                <span className="font-medium">
                  ${metrics.totalCards > 0 ? (metrics.totalValue / metrics.totalCards).toFixed(2) : '0.00'}
                </span>
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm">Listing Conversion Rate</span>
                <span className="font-medium">
                  {metrics.totalCards > 0 ? ((metrics.forSaleCards / metrics.totalCards) * 100).toFixed(1) : '0.0'}%
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Low Stock Items</span>
                <span className="font-medium text-red-600">{metrics.lowStockCards}</span>
              </div>
            </div>
          </div>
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
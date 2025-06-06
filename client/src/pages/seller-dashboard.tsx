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
  ChevronRight
} from "lucide-react";

// Simple types for this focused implementation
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
  children?: NavItem[];
}

// Valid sections for routing
const VALID_SECTIONS = ['dashboard', 'products', 'orders', 'analytics', 'settings'];

// Navigation configuration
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
    lowStockCards: userCards.filter(card => card.quantity <= 2).length
  };

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Authentication Required</h1>
          <p className="text-muted-foreground">Please log in to access your seller dashboard.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
      {/* Sidebar */}
      <div className="w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 h-screen flex flex-col">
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
        <div className="flex-1 px-3 py-4 space-y-1">
          {navigationItems.map((section) => {
            const IconComponent = section.icon;
            const isExpanded = expandedSections.has(section.id);
            const hasActiveChild = section.children?.some(child => child.id === activeSection);

            return (
              <div key={section.id}>
                <Button
                  variant={hasActiveChild ? "secondary" : "ghost"}
                  className="w-full justify-between text-left font-normal"
                  onClick={() => toggleSection(section.id)}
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
                          onClick={() => handleSectionChange(child.id)}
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

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Top Bar */}
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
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
        <div className="flex-1 p-6">
          {/* Alerts */}
          {metrics.lowStockCards > 0 && (
            <div className="mb-6">
              <Card className="p-4 border-l-4 border-l-red-500 bg-red-50 dark:bg-red-900/20">
                <div className="flex items-center space-x-3">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <div>
                    <h3 className="font-medium">Low Stock Alert</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      {metrics.lowStockCards} cards have low quantities (≤2)
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* Section Content */}
          {renderSectionContent(activeSection, userCards, metrics, isLoading)}
        </div>
      </div>
    </div>
  );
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

function renderSectionContent(section: string, cards: UserCard[], metrics: any, isLoading: boolean) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  switch (section) {
    case 'dashboard':
      return <DashboardContent metrics={metrics} />;
    case 'products':
      return <ProductsContent cards={cards} />;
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
      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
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
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Button variant="outline" className="h-20 flex-col">
              <Plus className="h-6 w-6 mb-2" />
              Add Cards
            </Button>
            <Button variant="outline" className="h-20 flex-col">
              <Edit className="h-6 w-6 mb-2" />
              Bulk Edit
            </Button>
            <Button variant="outline" className="h-20 flex-col">
              <TrendingUp className="h-6 w-6 mb-2" />
              Price Update
            </Button>
            <Button variant="outline" className="h-20 flex-col">
              <Download className="h-6 w-6 mb-2" />
              Export Data
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ProductsContent({ cards }: { cards: UserCard[] }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Products ({cards.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {cards.length === 0 ? (
            <div className="text-center py-12">
              <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <h3 className="text-lg font-medium mb-2">No products found</h3>
              <p className="text-muted-foreground mb-4">Start by adding your first trading card</p>
              <Button>Add Product</Button>
            </div>
          ) : (
            <div className="space-y-4">
              {cards.map((card) => (
                <div key={card.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h3 className="font-medium">{card.cardName}</h3>
                    <p className="text-sm text-muted-foreground">
                      {card.game} • {card.condition} • Qty: {card.quantity}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">${(card.estimatedValue || 0).toFixed(2)}</p>
                    {card.forSale ? (
                      <Badge className="bg-green-100 text-green-800">Listed</Badge>
                    ) : (
                      <Badge variant="secondary">Inventory</Badge>
                    )}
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

function OrdersContent({ cards, metrics }: { cards: UserCard[]; metrics: any }) {
  const forSaleCards = cards.filter(card => card.forSale);
  
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Active Listings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics.forSaleCards}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>Listing Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${metrics.forSaleValue.toFixed(2)}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>Pending Orders</CardTitle>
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
            <div className="text-center py-12">
              <ShoppingCart className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <h3 className="text-lg font-medium mb-2">No active listings</h3>
              <p className="text-muted-foreground">Start selling by marking cards for sale</p>
            </div>
          ) : (
            <div className="space-y-2">
              {forSaleCards.map((card) => (
                <div key={card.id} className="flex items-center justify-between p-3 border rounded">
                  <div>
                    <p className="font-medium">{card.cardName}</p>
                    <p className="text-sm text-muted-foreground">{card.game} • {card.condition}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">${card.salePrice || card.estimatedValue || 0}</p>
                    <p className="text-sm text-muted-foreground">Qty: {card.quantity}</p>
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
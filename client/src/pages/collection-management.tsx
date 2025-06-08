import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Package, 
  DollarSign, 
  TrendingUp, 
  Edit,
  Search,
  Plus,
  BarChart3,
  ShoppingCart,
  AlertTriangle,
  CheckCircle,
  Camera,
  MoreHorizontal,
  Download,
  Settings,
  Target,
  Zap,
  BarChart2,
  RefreshCw,
  Tag,
  Activity,
  XCircle
} from "lucide-react";
import { SidebarNavigation } from "@/components/seller-dashboard/sidebar-navigation";

// Helper function to format prices (values are stored as dollars)
const formatPrice = (cents: number) => {
  return `$${(cents / 100).toFixed(2)}`;
};

// Domain Types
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

interface CollectionMetrics {
  totalCards: number;
  totalValue: number;
  forSaleCards: number;
  forSaleValue: number;
  averageValue: number;
  lowStockCards: number;
  conversionRate: number;
}

interface InventoryAlert {
  id: string;
  type: 'low_stock' | 'price_change' | 'market_trend';
  title: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
  timestamp: string;
}

// Helper functions following Single Responsibility Principle
const getSectionTitle = (section: string): string => {
  const titles: Record<string, string> = {
    dashboard: 'Dashboard',
    products: 'All Products',
    collections: 'Collections',
    orders: 'Orders',
    campaigns: 'Marketing Campaigns',
    analytics: 'Analytics',
    reports: 'Reports',
    general: 'General Settings'
  };
  return titles[section] || 'Dashboard';
};

const getSectionDescription = (section: string): string => {
  const descriptions: Record<string, string> = {
    dashboard: 'Overview of your trading card business',
    products: 'Manage your inventory and product listings',
    collections: 'Organize cards into collections',
    orders: 'Track and manage customer orders',
    campaigns: 'Marketing and promotional campaigns',
    analytics: 'Business insights and performance metrics',
    reports: 'Detailed reports and data exports',
    general: 'Account and business settings'
  };
  return descriptions[section] || 'Professional inventory management';
};

function CollectionManagement() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [location, setLocation] = useLocation();
  
  // Extract section from URL path
  const pathSegments = location.split('/');
  const urlSection = pathSegments[2]; // /manage/section
  const [activeSection, setActiveSection] = useState(urlSection || 'dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [gameFilter, setGameFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [saleFilter, setSaleFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [selectedCards, setSelectedCards] = useState<number[]>([]);
  const [bulkAction, setBulkAction] = useState('');
  const [showAlerts, setShowAlerts] = useState(true);
  const [selectedCard, setSelectedCard] = useState<UserCard | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const { data: userCards = [], isLoading } = useQuery<UserCard[]>({
    queryKey: ['/api/cards'],
    enabled: isAuthenticated,
  });

  // Update active section when URL changes
  useEffect(() => {
    const pathSegments = location.split('/');
    const urlSection = pathSegments[2];
    if (urlSection && urlSection !== activeSection) {
      setActiveSection(urlSection);
    }
  }, [location]);

  // Navigation handler that updates URL
  const handleSectionChange = (section: string) => {
    setActiveSection(section);
    setLocation(`/manage/${section}`);
  };

  // Mutations
  const updateCardMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: number; updates: Partial<UserCard> }) => {
      const response = await fetch(`/api/cards/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error('Failed to update card');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      toast({ title: "Card updated successfully" });
      setIsEditDialogOpen(false);
    },
    onError: () => {
      toast({ title: "Failed to update card", variant: "destructive" });
    },
  });

  const bulkUpdateMutation = useMutation({
    mutationFn: async ({ cardIds, updates }: { cardIds: number[]; updates: Partial<UserCard> }) => {
      const response = await fetch('/api/cards/bulk-update', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardIds, updates }),
      });
      if (!response.ok) throw new Error('Failed to bulk update cards');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      toast({ title: "Cards updated successfully" });
      setSelectedCards([]);
      setBulkAction('');
    },
    onError: () => {
      toast({ title: "Failed to update cards", variant: "destructive" });
    },
  });

  // Calculate metrics (values are already in dollars)
  const collectionMetrics: CollectionMetrics = {
    totalCards: userCards.reduce((sum, card) => sum + card.quantity, 0),
    totalValue: userCards.reduce((sum, card) => sum + (card.estimatedValue || 0) * card.quantity, 0),
    forSaleCards: userCards.filter(card => card.forSale).reduce((sum, card) => sum + card.quantity, 0),
    forSaleValue: userCards.filter(card => card.forSale).reduce((sum, card) => sum + (card.salePrice || card.estimatedValue || 0) * card.quantity, 0),
    averageValue: userCards.length > 0 ? userCards.reduce((sum, card) => sum + (card.estimatedValue || 0), 0) / userCards.length : 0,
    lowStockCards: userCards.filter(card => card.quantity <= 2).length,
    conversionRate: userCards.length > 0 ? (userCards.filter(card => card.forSale).length / userCards.length) * 100 : 0
  };

  // Filter cards
  const filteredCards = userCards.filter(card => {
    const matchesSearch = card.cardName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (card.setName?.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesGame = gameFilter === 'all' || card.game === gameFilter;
    const matchesCondition = conditionFilter === 'all' || card.condition === conditionFilter;
    const matchesSale = saleFilter === 'all' || 
                       (saleFilter === 'for-sale' && card.forSale) ||
                       (saleFilter === 'not-for-sale' && !card.forSale);
    
    return matchesSearch && matchesGame && matchesCondition && matchesSale;
  });

  // Alerts
  const inventoryAlerts: InventoryAlert[] = [
    ...(collectionMetrics.lowStockCards > 0 ? [{
      id: '1',
      type: 'low_stock' as const,
      title: 'Low Stock Alert',
      description: `${collectionMetrics.lowStockCards} cards have low quantities (≤2)`,
      severity: 'high' as const,
      timestamp: new Date().toISOString()
    }] : [])
  ];

  // Event handlers
  const handleBulkAction = () => {
    if (!bulkAction || selectedCards.length === 0) return;
    
    const updates: Partial<UserCard> = {};
    switch (bulkAction) {
      case 'mark_for_sale':
        updates.forSale = true;
        break;
      case 'remove_from_sale':
        updates.forSale = false;
        break;
      default:
        return;
    }
    
    bulkUpdateMutation.mutate({ cardIds: selectedCards, updates });
  };

  const handleSelectCard = (cardId: number, checked: boolean) => {
    if (checked) {
      setSelectedCards([...selectedCards, cardId]);
    } else {
      setSelectedCards(selectedCards.filter(id => id !== cardId));
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedCards(filteredCards.map(card => card.id));
    } else {
      setSelectedCards([]);
    }
  };

  const handleEditCard = (card: UserCard) => {
    setSelectedCard(card);
    setIsEditDialogOpen(true);
  };

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Authentication Required</h1>
          <p className="text-muted-foreground">Please log in to access your collection.</p>
        </div>
      </div>
    );
  }

  // Render section content based on active section
  const renderSectionContent = () => {
    return (
      <div className="space-y-6">
        {/* Dashboard Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl p-4 border border-white/20 dark:border-gray-700/50 shadow-native">
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-gray-400">Total Cards</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{collectionMetrics.totalCards}</p>
            </div>
          </div>
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl p-4 border border-white/20 dark:border-gray-700/50 shadow-native">
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-gray-400">Total Value</p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">${collectionMetrics.totalValue.toFixed(2)}</p>
            </div>
          </div>
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl p-4 border border-white/20 dark:border-gray-700/50 shadow-native">
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-gray-400">For Sale</p>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{collectionMetrics.forSaleCards}</p>
            </div>
          </div>
          <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl p-4 border border-white/20 dark:border-gray-700/50 shadow-native">
            <div className="text-center">
              <p className="text-xs text-gray-500 dark:text-gray-400">Low Stock</p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">{collectionMetrics.lowStockCards}</p>
            </div>
          </div>
        </div>

        {/* Cards List */}
        <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl p-6 border border-white/20 dark:border-gray-700/50 shadow-native">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Your Collection</h3>
          <div className="space-y-3">
            {filteredCards.map((card) => (
              <div key={card.id} className="flex items-center justify-between p-3 bg-gray-50/50 dark:bg-gray-700/50 rounded-lg">
                <div>
                  <h4 className="font-medium text-gray-900 dark:text-white">{card.cardName}</h4>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{card.setName} • {card.condition}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium text-gray-900 dark:text-white">Qty: {card.quantity}</p>
                  {card.estimatedValue && (
                    <p className="text-sm text-green-600 dark:text-green-400">${(card.estimatedValue / 100).toFixed(2)}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
      {/* Sidebar Navigation */}
      <SidebarNavigation 
        activeSection={activeSection}
        onSectionChange={handleSectionChange}
        metrics={{
          lowStockCount: collectionMetrics.lowStockCards,
          activeListings: collectionMetrics.forSaleCards,
          pendingOrders: 0
        }}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {/* Native Mobile Header */}
        <div className="sticky top-0 z-50 bg-white/95 dark:bg-black/95 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-800/50 supports-[backdrop-filter]:bg-white/80 supports-[backdrop-filter]:dark:bg-black/80">
          <div className="px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-14 sm:h-16">
              <div className="flex items-center space-x-3 sm:space-x-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                    {getSectionTitle(activeSection)}
                  </h1>
                  <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 hidden sm:block">
                    {getSectionDescription(activeSection)}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2 sm:space-x-3">
                <Button 
                  variant="outline" 
                  size="sm"
                  className="hidden sm:flex items-center space-x-2 h-10 rounded-full bg-gray-100/80 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all duration-200 active:scale-95 native-tap native-bounce"
                >
                  <Download className="h-4 w-4" />
                  <span className="hidden lg:inline">Export</span>
                </Button>
                <Button 
                  size="sm"
                  className="flex items-center space-x-2 h-10 rounded-full transition-all duration-200 active:scale-95 native-tap native-bounce"
                >
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Add Product</span>
                  <span className="sm:hidden">Add</span>
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="w-10 h-10 rounded-full bg-gray-100/80 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all duration-200 active:scale-95 native-tap native-bounce"
                >
                  <Settings className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-auto native-scroll">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
            {/* Alerts */}
            {inventoryAlerts.length > 0 && showAlerts && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Alerts & Notifications</h2>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setShowAlerts(false)}
                    className="w-8 h-8 rounded-full bg-gray-100/80 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all duration-200 active:scale-95 native-tap native-bounce"
                  >
                    <XCircle className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid gap-3">
                  {inventoryAlerts.map((alert) => (
                    <div 
                      key={alert.id} 
                      className={`bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl sm:rounded-2xl p-4 border-l-4 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-[1.02] active:scale-95 touch-manipulation shadow-native ${
                        alert.severity === 'high' ? 'border-l-red-500 bg-red-50/50 dark:bg-red-900/10' :
                        alert.severity === 'medium' ? 'border-l-yellow-500 bg-yellow-50/50 dark:bg-yellow-900/10' :
                        'border-l-blue-500 bg-blue-50/50 dark:bg-blue-900/10'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <AlertTriangle className={`h-4 w-4 ${
                            alert.severity === 'high' ? 'text-red-600 dark:text-red-400' :
                            alert.severity === 'medium' ? 'text-yellow-600 dark:text-yellow-400' :
                            'text-blue-600 dark:text-blue-400'
                          } animate-pulse-soft`} />
                          <div>
                            <h3 className="font-semibold text-gray-900 dark:text-white">{alert.title}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-300">{alert.description}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Section Content */}
            {renderSectionContent()}
          </div>
        </div>
      </div>

      {/* Edit Card Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Card</DialogTitle>
          </DialogHeader>
          {selectedCard && (
            <div className="space-y-4">
              <p>Edit functionality will be available soon.</p>
              <Button onClick={() => setIsEditDialogOpen(false)}>Close</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default CollectionManagement;
            <p className="text-xs text-muted-foreground">{metrics.conversionRate.toFixed(1)}% conversion</p>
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
              <Tag className="h-6 w-6 mb-2" />
              Bulk Price
            </Button>
            <Button variant="outline" className="h-20 flex-col">
              <RefreshCw className="h-6 w-6 mb-2" />
              Sync Prices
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

// Products Section Component
interface ProductsSectionProps {
  cards: UserCard[];
  selectedCards: number[];
  onSelectCard: (cardId: number, checked: boolean) => void;
  onSelectAll: (checked: boolean) => void;
  onEditCard: (card: UserCard) => void;
  onBulkAction: () => void;
  bulkAction: string;
  setBulkAction: (action: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  gameFilter: string;
  setGameFilter: (filter: string) => void;
  conditionFilter: string;
  setConditionFilter: (filter: string) => void;
  saleFilter: string;
  setSaleFilter: (filter: string) => void;
  sortBy: string;
  setSortBy: (sort: string) => void;
}

function ProductsSection(props: ProductsSectionProps) {
  const {
    cards,
    selectedCards,
    onSelectCard,
    onSelectAll,
    onEditCard,
    onBulkAction,
    bulkAction,
    setBulkAction,
    searchQuery,
    setSearchQuery,
    gameFilter,
    setGameFilter,
    conditionFilter,
    setConditionFilter,
    saleFilter,
    setSaleFilter,
    sortBy,
    setSortBy
  } = props;

  const uniqueGames = Array.from(new Set(cards.map(card => card.game)));
  const uniqueConditions = Array.from(new Set(cards.map(card => card.condition)));

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card className="p-6">
        <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
          <div className="flex flex-wrap gap-4 items-center">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            
            <Select value={gameFilter} onValueChange={setGameFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Game" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Games</SelectItem>
                {uniqueGames.map((game) => (
                  <SelectItem key={game} value={game}>{game}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={conditionFilter} onValueChange={setConditionFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Condition" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Conditions</SelectItem>
                {uniqueConditions.map((condition) => (
                  <SelectItem key={condition} value={condition}>{condition}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={saleFilter} onValueChange={setSaleFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Products</SelectItem>
                <SelectItem value="for-sale">For Sale</SelectItem>
                <SelectItem value="not-for-sale">Not For Sale</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex items-center space-x-2">
            <Select value={bulkAction} onValueChange={setBulkAction}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Bulk Actions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mark_for_sale">Mark for Sale</SelectItem>
                <SelectItem value="remove_from_sale">Remove from Sale</SelectItem>
              </SelectContent>
            </Select>
            <Button 
              onClick={onBulkAction} 
              size="sm" 
              disabled={selectedCards.length === 0 || !bulkAction}
            >
              Apply ({selectedCards.length})
            </Button>
          </div>
        </div>
      </Card>

      {/* Product Table */}
      <Card>
        <CardHeader>
          <CardTitle>Products ({cards.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="w-12 py-2">
                    <Checkbox
                      checked={selectedCards.length === cards.length && cards.length > 0}
                      onCheckedChange={onSelectAll}
                    />
                  </th>
                  <th className="text-left py-2">Product</th>
                  <th className="text-left py-2">Game</th>
                  <th className="text-left py-2">Condition</th>
                  <th className="text-right py-2">Stock</th>
                  <th className="text-right py-2">Unit Price</th>
                  <th className="text-right py-2">Total Value</th>
                  <th className="text-left py-2">Status</th>
                  <th className="text-right py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((card) => (
                  <tr key={card.id} className="border-b hover:bg-muted/50">
                    <td className="py-3">
                      <Checkbox
                        checked={selectedCards.includes(card.id)}
                        onCheckedChange={(checked) => onSelectCard(card.id, checked as boolean)}
                      />
                    </td>
                    <td className="py-3">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-center">
                          <Camera className="h-4 w-4 text-gray-400" />
                        </div>
                        <div>
                          <p className="font-medium">{card.cardName}</p>
                          {card.setName && (
                            <p className="text-sm text-muted-foreground">{card.setName}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3">
                      <Badge variant="outline">{card.game}</Badge>
                    </td>
                    <td className="py-3">
                      <Badge variant={card.condition === 'Mint' ? 'default' : 'outline'}>
                        {card.condition}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <span className={`font-medium ${card.quantity <= 2 ? 'text-red-600' : ''}`}>
                        {card.quantity}
                      </span>
                      {card.quantity <= 2 && (
                        <AlertTriangle className="inline h-3 w-3 ml-1 text-red-500" />
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {formatPrice(card.forSale ? (card.salePrice || card.estimatedValue || 0) : (card.estimatedValue || 0))}
                    </td>
                    <td className="py-3 text-right font-medium">
                      {formatPrice((card.forSale ? (card.salePrice || card.estimatedValue || 0) : (card.estimatedValue || 0)) * card.quantity)}
                    </td>
                    <td className="py-3">
                      {card.forSale ? (
                        <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Listed
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          <Package className="h-3 w-3 mr-1" />
                          Inventory
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex items-center justify-end space-x-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onEditCard(card)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Sales Section Component
function SalesSection({ cards, metrics }: { cards: UserCard[]; metrics: CollectionMetrics }) {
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
            <p className="text-xs text-muted-foreground">{metrics.conversionRate.toFixed(1)}% of inventory</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>Listing Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${metrics.forSaleValue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">Potential revenue</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle>Average Price</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${metrics.forSaleCards > 0 ? (metrics.forSaleValue / metrics.forSaleCards).toFixed(2) : '0.00'}
            </div>
            <p className="text-xs text-muted-foreground">Per listing</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Listings</CardTitle>
        </CardHeader>
        <CardContent>
          {forSaleCards.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingCart className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <h3 className="text-lg font-medium mb-2">No active listings</h3>
              <p className="text-muted-foreground mb-4">Start selling by marking cards for sale in your inventory</p>
              <Button>Create First Listing</Button>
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
                    <p className="font-medium">{formatPrice(card.salePrice || card.estimatedValue || 0)}</p>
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

// Analytics Section Component
function AnalyticsSection({ cards, metrics }: { cards: UserCard[]; metrics: CollectionMetrics }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Portfolio Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm">Total Portfolio Value</span>
                <span className="font-bold">${metrics.totalValue.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Average Card Value</span>
                <span className="font-medium">${metrics.averageValue.toFixed(2)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Listing Conversion Rate</span>
                <span className="font-medium">{metrics.conversionRate.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Low Stock Items</span>
                <span className="font-medium text-red-600">{metrics.lowStockCards}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Optimization Recommendations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-start space-x-3 p-3 border rounded-lg">
                <Target className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <h4 className="font-medium">Increase Listing Rate</h4>
                  <p className="text-sm text-muted-foreground">
                    Consider listing more high-value cards to maximize revenue.
                  </p>
                </div>
              </div>
              
              <div className="flex items-start space-x-3 p-3 border rounded-lg">
                <Zap className="h-5 w-5 text-yellow-600 mt-0.5" />
                <div>
                  <h4 className="font-medium">Restock Low Inventory</h4>
                  <p className="text-sm text-muted-foreground">
                    {metrics.lowStockCards} cards have quantities of 2 or less.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Edit Card Form Component
interface EditCardFormProps {
  card: UserCard;
  onSave: (updates: Partial<UserCard>) => void;
  isLoading: boolean;
}

function EditCardForm({ card, onSave, isLoading }: EditCardFormProps) {
  const [formData, setFormData] = useState({
    quantity: card.quantity,
    condition: card.condition,
    forSale: card.forSale,
    salePrice: (card.salePrice || card.estimatedValue || 0) / 100, // Convert cents to dollars
    notes: card.notes || '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Convert sale price from dollars to cents before saving
    const dataToSave = {
      ...formData,
      salePrice: Math.round(formData.salePrice * 100) // Convert dollars to cents
    };
    onSave(dataToSave);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="quantity">Quantity</Label>
        <Input
          id="quantity"
          type="number"
          value={formData.quantity}
          onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
          min="1"
        />
      </div>
      
      <div>
        <Label htmlFor="condition">Condition</Label>
        <Select value={formData.condition} onValueChange={(value) => setFormData({ ...formData, condition: value })}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Mint">Mint</SelectItem>
            <SelectItem value="Near Mint">Near Mint</SelectItem>
            <SelectItem value="Lightly Played">Lightly Played</SelectItem>
            <SelectItem value="Moderately Played">Moderately Played</SelectItem>
            <SelectItem value="Heavily Played">Heavily Played</SelectItem>
            <SelectItem value="Damaged">Damaged</SelectItem>
          </SelectContent>
        </Select>
      </div>
      
      <div className="flex items-center space-x-2">
        <Switch
          id="forSale"
          checked={formData.forSale}
          onCheckedChange={(checked) => setFormData({ ...formData, forSale: checked })}
        />
        <Label htmlFor="forSale">List for sale</Label>
      </div>
      
      {formData.forSale && (
        <div>
          <Label htmlFor="salePrice">Sale Price</Label>
          <Input
            id="salePrice"
            type="number"
            step="0.01"
            value={formData.salePrice}
            onChange={(e) => setFormData({ ...formData, salePrice: parseFloat(e.target.value) || 0 })}
          />
        </div>
      )}
      
      <div>
        <Label htmlFor="notes">Notes</Label>
        <Input
          id="notes"
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          placeholder="Optional notes about this card"
        />
      </div>
      
      <Button type="submit" disabled={isLoading} className="w-full">
        {isLoading ? "Saving..." : "Save Changes"}
      </Button>
    </form>
  );
}

export default CollectionManagement;
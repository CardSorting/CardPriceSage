import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Package, 
  DollarSign, 
  TrendingUp, 
  Eye,
  Edit,
  MoreHorizontal,
  Filter,
  Search,
  Plus,
  BarChart3,
  Users,
  ShoppingCart,
  AlertTriangle,
  Star,
  Calendar,
  Grid3X3,
  List,
  Settings,
  Download,
  Upload,
  Trash2,
  Copy,
  CheckCircle,
  XCircle,
  Clock,
  Target,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Zap,
  Tag,
  Layers,
  Globe,
  Camera,
  FileText,
  BarChart2,
  PieChart,
  RefreshCw
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { SidebarNavigation } from "@/components/seller-dashboard/sidebar-navigation";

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

interface CollectionStats {
  totalCards: number;
  totalValue: number;
  forSaleCards: number;
  forSaleValue: number;
  averageValue: number;
  topGames: Array<{ game: string; count: number; value: number }>;
  recentActivity: number;
  lowStockCards: number;
  soldThisMonth: number;
  monthlyRevenue: number;
  conversionRate: number;
}

interface InventoryAlert {
  id: string;
  type: 'low_stock' | 'price_change' | 'market_trend' | 'new_listing';
  title: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
  timestamp: string;
}

function CollectionManagement() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [gameFilter, setGameFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [saleFilter, setSaleFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [selectedCard, setSelectedCard] = useState<UserCard | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedCards, setSelectedCards] = useState<number[]>([]);
  const [bulkAction, setBulkAction] = useState('');
  const [showAlerts, setShowAlerts] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');

  const { data: userCards = [], isLoading } = useQuery<UserCard[]>({
    queryKey: ['/api/cards'],
    enabled: isAuthenticated,
  });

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
    },
    onError: () => {
      toast({ title: "Failed to update cards", variant: "destructive" });
    },
  });

  // Calculate collection statistics
  const totalCards = userCards.reduce((sum, card) => sum + card.quantity, 0);
  const forSaleCards = userCards.filter(card => card.forSale).reduce((sum, card) => sum + card.quantity, 0);
  const totalValue = userCards.reduce((sum, card) => sum + (card.estimatedValue || 0) * card.quantity, 0);
  const forSaleValue = userCards.filter(card => card.forSale).reduce((sum, card) => sum + (card.salePrice || card.estimatedValue || 0) * card.quantity, 0);
  
  const collectionStats: CollectionStats = {
    totalCards,
    totalValue,
    forSaleCards,
    forSaleValue,
    averageValue: userCards.length > 0 ? userCards.reduce((sum, card) => sum + (card.estimatedValue || 0), 0) / userCards.length : 0,
    topGames: Object.entries(
      userCards.reduce((acc, card) => {
        acc[card.game] = (acc[card.game] || { count: 0, value: 0 });
        acc[card.game].count += card.quantity;
        acc[card.game].value += (card.estimatedValue || 0) * card.quantity;
        return acc;
      }, {} as Record<string, { count: number; value: number }>)
    ).map(([game, stats]) => ({ game, ...stats })).sort((a, b) => b.value - a.value).slice(0, 5),
    recentActivity: userCards.filter(card => 
      new Date(card.updatedAt).getTime() > Date.now() - 7 * 24 * 60 * 60 * 1000
    ).length,
    lowStockCards: userCards.filter(card => card.quantity <= 2).length,
    soldThisMonth: 0, // Would come from sales tracking system
    monthlyRevenue: 0, // Would come from sales tracking system  
    conversionRate: totalCards > 0 ? (forSaleCards / totalCards) * 100 : 0,
  };

  // Filter and sort cards
  const filteredCards = userCards
    .filter(card => {
      const matchesSearch = card.cardName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           (card.setName?.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesGame = gameFilter === 'all' || card.game === gameFilter;
      const matchesCondition = conditionFilter === 'all' || card.condition === conditionFilter;
      const matchesSale = saleFilter === 'all' || 
                         (saleFilter === 'for-sale' && card.forSale) ||
                         (saleFilter === 'not-for-sale' && !card.forSale);
      
      return matchesSearch && matchesGame && matchesCondition && matchesSale;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'name': return a.cardName.localeCompare(b.cardName);
        case 'value': return (b.estimatedValue || 0) - (a.estimatedValue || 0);
        case 'quantity': return b.quantity - a.quantity;
        case 'game': return a.game.localeCompare(b.game);
        case 'date': return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        default: return 0;
      }
    });

  const gameSet = new Set(userCards.map(card => card.game));
  const conditionSet = new Set(userCards.map(card => card.condition));
  const uniqueGames: string[] = [];
  const uniqueConditions: string[] = [];
  
  gameSet.forEach(game => uniqueGames.push(game));
  conditionSet.forEach(condition => uniqueConditions.push(condition));

  // Inventory alerts based on real data
  const inventoryAlerts: InventoryAlert[] = [
    ...(collectionStats.lowStockCards > 0 ? [{
      id: '1',
      type: 'low_stock' as const,
      title: 'Low Stock Alert',
      description: `${collectionStats.lowStockCards} cards have low quantities (≤2)`,
      severity: 'high' as const,
      timestamp: new Date().toISOString()
    }] : [])
  ];

  const handleEditCard = (card: UserCard) => {
    setSelectedCard(card);
    setIsEditDialogOpen(true);
  };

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
    
    bulkUpdateMutation.mutate({
      cardIds: selectedCards,
      updates
    });
    setSelectedCards([]);
    setBulkAction('');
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

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
      {/* Sidebar Navigation - Shopify Style */}
      <SidebarNavigation 
        activeSection={activeTab}
        onSectionChange={setActiveTab}
        metrics={{
          lowStockCount: collectionStats.lowStockCards,
          activeListings: collectionStats.forSaleCards,
          pendingOrders: 0
        }}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {/* Top Bar */}
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {getSectionTitle(activeTab)}
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {getSectionDescription(activeTab)}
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

      <div className="container mx-auto px-6 py-6">
        {/* Inventory Alerts */}
        {inventoryAlerts.length > 0 && showAlerts && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold">Alerts & Notifications</h2>
              <Button variant="ghost" size="sm" onClick={() => setShowAlerts(false)}>
                <XCircle className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid gap-3">
              {inventoryAlerts.map((alert) => (
                <Card key={alert.id} className={`p-4 border-l-4 ${
                  alert.severity === 'high' ? 'border-l-red-500 bg-red-50 dark:bg-red-900/20' :
                  alert.severity === 'medium' ? 'border-l-yellow-500 bg-yellow-50 dark:bg-yellow-900/20' :
                  'border-l-blue-500 bg-blue-50 dark:bg-blue-900/20'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`p-2 rounded-full ${
                        alert.severity === 'high' ? 'bg-red-100 dark:bg-red-900/40' :
                        alert.severity === 'medium' ? 'bg-yellow-100 dark:bg-yellow-900/40' :
                        'bg-blue-100 dark:bg-blue-900/40'
                      }`}>
                        {alert.type === 'low_stock' && <AlertTriangle className="h-4 w-4 text-red-600" />}
                        {alert.type === 'market_trend' && <TrendingUp className="h-4 w-4 text-yellow-600" />}
                        {alert.type === 'price_change' && <DollarSign className="h-4 w-4 text-blue-600" />}
                      </div>
                      <div>
                        <h3 className="font-medium">{alert.title}</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300">{alert.description}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm">
                      <Eye className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="dashboard" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="inventory" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              Inventory
            </TabsTrigger>
            <TabsTrigger value="sales" className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              Sales
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center gap-2">
              <PieChart className="h-4 w-4" />
              Analytics
            </TabsTrigger>
            <TabsTrigger value="insights" className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Insights
            </TabsTrigger>
          </TabsList>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Inventory</CardTitle>
                  <Package className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{collectionStats.totalCards}</div>
                  <p className="text-xs text-muted-foreground">
                    {collectionStats.lowStockCards} low stock
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Inventory Value</CardTitle>
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">${collectionStats.totalValue.toFixed(2)}</div>
                  <p className="text-xs text-muted-foreground">
                    Average: ${collectionStats.averageValue.toFixed(2)}
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Listings</CardTitle>
                  <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{collectionStats.forSaleCards}</div>
                  <p className="text-xs text-muted-foreground">
                    {collectionStats.conversionRate.toFixed(1)}% conversion rate
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Listing Value</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">${collectionStats.forSaleValue.toFixed(2)}</div>
                  <p className="text-xs text-muted-foreground">
                    Potential revenue
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Performance Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Inventory Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {collectionStats.topGames.slice(0, 5).map((game, index) => (
                      <div key={game.game} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <Badge variant="outline">{index + 1}</Badge>
                            <span className="text-sm font-medium">{game.game}</span>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-medium">${game.value.toFixed(2)}</div>
                            <div className="text-xs text-muted-foreground">{game.count} cards</div>
                          </div>
                        </div>
                        <Progress 
                          value={(game.value / collectionStats.totalValue) * 100} 
                          className="h-2"
                        />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Quick Actions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3">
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
          </TabsContent>

          {/* Inventory Tab */}
          <TabsContent value="inventory" className="space-y-6">
            {/* Filters and Controls */}
            <Card className="p-6">
              <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
                <div className="flex flex-wrap gap-4 items-center">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search cards..."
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
                      {uniqueGames.map((game, index) => (
                        <SelectItem key={`game-${index}`} value={game}>{game}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  <Select value={conditionFilter} onValueChange={setConditionFilter}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Condition" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Conditions</SelectItem>
                      {uniqueConditions.map((condition, index) => (
                        <SelectItem key={`condition-${index}`} value={condition}>{condition}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  <Select value={saleFilter} onValueChange={setSaleFilter}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Sale Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Cards</SelectItem>
                      <SelectItem value="for-sale">For Sale</SelectItem>
                      <SelectItem value="not-for-sale">Not For Sale</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex items-center gap-4">
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="name">Name</SelectItem>
                      <SelectItem value="value">Value</SelectItem>
                      <SelectItem value="quantity">Quantity</SelectItem>
                      <SelectItem value="game">Game</SelectItem>
                      <SelectItem value="date">Date Added</SelectItem>
                    </SelectContent>
                  </Select>
                  
                  <div className="flex items-center gap-2">
                    <Button
                      variant={viewMode === 'list' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewMode('list')}
                    >
                      <List className="h-4 w-4" />
                    </Button>
                    <Button
                      variant={viewMode === 'grid' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewMode('grid')}
                    >
                      <Grid3X3 className="h-4 w-4" />
                    </Button>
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
                      onClick={handleBulkAction} 
                      size="sm" 
                      disabled={selectedCards.length === 0 || !bulkAction}
                    >
                      Apply ({selectedCards.length})
                    </Button>
                  </div>
                </div>
              </div>
            </Card>

            {/* Inventory Display */}
            {isLoading ? (
              <div className="text-center py-8">Loading inventory...</div>
            ) : (
              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold">
                    Inventory ({filteredCards.length} cards)
                  </h3>
                </div>
                
                {viewMode === 'list' ? (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b">
                          <th className="w-12 py-2">
                            <Checkbox
                              checked={selectedCards.length === filteredCards.length && filteredCards.length > 0}
                              onCheckedChange={handleSelectAll}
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
                        {filteredCards.map((card) => (
                          <tr key={card.id} className="border-b hover:bg-muted/50">
                            <td className="py-3">
                              <Checkbox
                                checked={selectedCards.includes(card.id)}
                                onCheckedChange={(checked) => handleSelectCard(card.id, checked as boolean)}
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
                              <Badge variant={
                                card.condition === 'Mint' ? 'default' :
                                card.condition === 'Near Mint' ? 'secondary' :
                                'outline'
                              }>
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
                              ${(card.estimatedValue || 0).toFixed(2)}
                            </td>
                            <td className="py-3 text-right font-medium">
                              ${((card.estimatedValue || 0) * card.quantity).toFixed(2)}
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
                                  onClick={() => handleEditCard(card)}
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
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredCards.map((card) => (
                      <Card key={card.id} className="p-4 hover:shadow-md transition-shadow">
                        <div className="space-y-3">
                          <div>
                            <h4 className="font-medium text-sm">{card.cardName}</h4>
                            {card.setName && (
                              <p className="text-xs text-muted-foreground">{card.setName}</p>
                            )}
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <Badge variant="outline" className="text-xs">{card.game}</Badge>
                            <span className="text-xs text-muted-foreground">{card.condition}</span>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <span className="text-sm">Qty: {card.quantity}</span>
                            <span className="font-medium text-sm">
                              ${((card.estimatedValue || 0) * card.quantity).toFixed(2)}
                            </span>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            {card.forSale ? (
                              <Badge className="bg-green-100 text-green-800 text-xs">For Sale</Badge>
                            ) : (
                              <Badge variant="secondary" className="text-xs">Collection</Badge>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditCard(card)}
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </Card>
            )}
          </TabsContent>

          {/* Sales Tab */}
          <TabsContent value="sales" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Listings</CardTitle>
                  <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{collectionStats.forSaleCards}</div>
                  <p className="text-xs text-muted-foreground">
                    {collectionStats.conversionRate.toFixed(1)}% of inventory
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Listing Value</CardTitle>
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">${collectionStats.forSaleValue.toFixed(2)}</div>
                  <p className="text-xs text-muted-foreground">
                    Potential revenue
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Average Price</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    ${collectionStats.forSaleCards > 0 ? (collectionStats.forSaleValue / collectionStats.forSaleCards).toFixed(2) : '0.00'}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Per listing
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Performance</CardTitle>
                  <Activity className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">Active</div>
                  <p className="text-xs text-muted-foreground">
                    Seller status
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Active Listings Table */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Active Listings</CardTitle>
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Create Listing
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2">Product</th>
                        <th className="text-left py-2">Condition</th>
                        <th className="text-right py-2">Quantity</th>
                        <th className="text-right py-2">Price</th>
                        <th className="text-right py-2">Total Value</th>
                        <th className="text-left py-2">Status</th>
                        <th className="text-right py-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userCards.filter(card => card.forSale).map((card) => (
                        <tr key={card.id} className="border-b hover:bg-muted/50">
                          <td className="py-3">
                            <div>
                              <p className="font-medium">{card.cardName}</p>
                              <p className="text-sm text-muted-foreground">{card.setName}</p>
                            </div>
                          </td>
                          <td className="py-3">
                            <Badge variant="outline">{card.condition}</Badge>
                          </td>
                          <td className="py-3 text-right">{card.quantity}</td>
                          <td className="py-3 text-right font-medium">
                            ${(card.salePrice || card.estimatedValue || 0).toFixed(2)}
                          </td>
                          <td className="py-3 text-right font-bold">
                            ${((card.salePrice || card.estimatedValue || 0) * card.quantity).toFixed(2)}
                          </td>
                          <td className="py-3">
                            <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Active
                            </Badge>
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex items-center justify-end space-x-1">
                              <Button variant="ghost" size="sm">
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
                {userCards.filter(card => card.forSale).length === 0 && (
                  <div className="text-center py-12">
                    <ShoppingCart className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium mb-2">No active listings</h3>
                    <p className="text-muted-foreground mb-4">Start selling by marking cards for sale in your inventory</p>
                    <Button>Create First Listing</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Portfolio Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Total Portfolio Value</span>
                      <span className="font-bold">${collectionStats.totalValue.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Average Card Value</span>
                      <span className="font-medium">${collectionStats.averageValue.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Listing Conversion Rate</span>
                      <span className="font-medium">{collectionStats.conversionRate.toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Low Stock Items</span>
                      <span className="font-medium text-red-600">{collectionStats.lowStockCards}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle>Inventory Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {collectionStats.topGames.slice(0, 4).map((game, index) => (
                      <div key={game.game} className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium">{game.game}</span>
                          <div className="text-right">
                            <div className="text-sm font-bold">${game.value.toFixed(2)}</div>
                            <div className="text-xs text-muted-foreground">{game.count} cards</div>
                          </div>
                        </div>
                        <Progress 
                          value={(game.value / collectionStats.totalValue) * 100} 
                          className="h-2"
                        />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Market Insights</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      <div className="flex items-center space-x-2">
                        <TrendingUp className="h-4 w-4 text-blue-600" />
                        <span className="text-sm font-medium">Growth Opportunity</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Consider listing more high-value cards to increase revenue potential
                      </p>
                    </div>
                    <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                      <div className="flex items-center space-x-2">
                        <AlertTriangle className="h-4 w-4 text-yellow-600" />
                        <span className="text-sm font-medium">Stock Alert</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {collectionStats.lowStockCards} items need restocking
                      </p>
                    </div>
                    <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                      <div className="flex items-center space-x-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span className="text-sm font-medium">Portfolio Health</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Diversified across {collectionStats.topGames.length} different games
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Detailed Analytics */}
            <Card>
              <CardHeader>
                <CardTitle>Condition Analysis</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                  {uniqueConditions.map((condition) => {
                    const conditionCards = userCards.filter(card => card.condition === condition);
                    const conditionValue = conditionCards.reduce((sum, card) => sum + (card.estimatedValue || 0) * card.quantity, 0);
                    const conditionCount = conditionCards.reduce((sum, card) => sum + card.quantity, 0);
                    
                    return (
                      <div key={condition} className="text-center">
                        <div className="text-2xl font-bold">{conditionCount}</div>
                        <div className="text-xs text-muted-foreground mb-1">{condition}</div>
                        <div className="text-sm font-medium">${conditionValue.toFixed(2)}</div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Insights Tab */}
          <TabsContent value="insights" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
                          Only {collectionStats.conversionRate.toFixed(1)}% of your inventory is listed. Consider listing high-value cards to maximize revenue.
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-start space-x-3 p-3 border rounded-lg">
                      <Zap className="h-5 w-5 text-yellow-600 mt-0.5" />
                      <div>
                        <h4 className="font-medium">Restock Low Inventory</h4>
                        <p className="text-sm text-muted-foreground">
                          {collectionStats.lowStockCards} cards have quantities of 2 or less. Consider restocking popular items.
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-start space-x-3 p-3 border rounded-lg">
                      <BarChart2 className="h-5 w-5 text-green-600 mt-0.5" />
                      <div>
                        <h4 className="font-medium">Portfolio Diversification</h4>
                        <p className="text-sm text-muted-foreground">
                          Your collection spans {collectionStats.topGames.length} games with good value distribution.
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Quick Actions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-3">
                    <Button variant="outline" className="justify-start h-auto p-4">
                      <div className="flex items-center space-x-3">
                        <Tag className="h-5 w-5" />
                        <div className="text-left">
                          <div className="font-medium">Bulk Price Update</div>
                          <div className="text-sm text-muted-foreground">Update prices for multiple cards</div>
                        </div>
                      </div>
                    </Button>
                    
                    <Button variant="outline" className="justify-start h-auto p-4">
                      <div className="flex items-center space-x-3">
                        <RefreshCw className="h-5 w-5" />
                        <div className="text-left">
                          <div className="font-medium">Sync Market Prices</div>
                          <div className="text-sm text-muted-foreground">Update with latest market data</div>
                        </div>
                      </div>
                    </Button>
                    
                    <Button variant="outline" className="justify-start h-auto p-4">
                      <div className="flex items-center space-x-3">
                        <Download className="h-5 w-5" />
                        <div className="text-left">
                          <div className="font-medium">Export Inventory</div>
                          <div className="text-sm text-muted-foreground">Download inventory report</div>
                        </div>
                      </div>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        {/* Edit Card Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Card</DialogTitle>
            </DialogHeader>
            {selectedCard && (
              <EditCardForm
                card={selectedCard}
                onSave={(updates) => {
                  updateCardMutation.mutate({ id: selectedCard.id, updates });
                }}
                isLoading={updateCardMutation.isPending}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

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
    salePrice: card.salePrice || card.estimatedValue || 0,
    notes: card.notes || '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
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
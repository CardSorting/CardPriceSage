import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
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

  // Mock inventory alerts
  const inventoryAlerts: InventoryAlert[] = [
    {
      id: '1',
      type: 'low_stock',
      title: 'Low Stock Alert',
      description: `${collectionStats.lowStockCards} cards have low quantities (≤2)`,
      severity: 'high',
      timestamp: new Date().toISOString()
    },
    {
      id: '2',
      type: 'market_trend',
      title: 'Market Opportunity',
      description: 'Pokemon card values trending up by 15% this week',
      severity: 'medium',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
    }
  ].filter(alert => {
    if (alert.type === 'low_stock') return collectionStats.lowStockCards > 0;
    return true;
  });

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
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b shadow-sm">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                  <Package className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Seller Dashboard</h1>
                  <p className="text-sm text-gray-600 dark:text-gray-300">Professional inventory management</p>
                </div>
              </div>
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

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Total Cards</p>
                    <p className="text-2xl font-bold">{collectionStats.totalCards}</p>
                  </div>
                  <Package className="h-8 w-8 text-blue-500" />
                </div>
              </Card>
              
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Collection Value</p>
                    <p className="text-2xl font-bold">${collectionStats.totalValue.toFixed(2)}</p>
                  </div>
                  <DollarSign className="h-8 w-8 text-green-500" />
                </div>
              </Card>
              
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">For Sale</p>
                    <p className="text-2xl font-bold">{collectionStats.forSaleCards}</p>
                  </div>
                  <ShoppingCart className="h-8 w-8 text-purple-500" />
                </div>
              </Card>
              
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Sales Value</p>
                    <p className="text-2xl font-bold">${collectionStats.forSaleValue.toFixed(2)}</p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-orange-500" />
                </div>
              </Card>
            </div>

            {/* Top Games */}
            <Card className="p-6">
              <h3 className="text-lg font-semibold mb-4">Top Games by Value</h3>
              <div className="space-y-3">
                {collectionStats.topGames.map((game, index) => (
                  <div key={game.game} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Badge variant="secondary">{index + 1}</Badge>
                      <div>
                        <p className="font-medium">{game.game}</p>
                        <p className="text-sm text-muted-foreground">{game.count} cards</p>
                      </div>
                    </div>
                    <p className="font-semibold">${game.value.toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </Card>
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
                  
                  <Button onClick={handleBulkMarkForSale} size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Bulk List
                  </Button>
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
                          <th className="text-left py-2">Card</th>
                          <th className="text-left py-2">Game</th>
                          <th className="text-left py-2">Condition</th>
                          <th className="text-right py-2">Qty</th>
                          <th className="text-right py-2">Value</th>
                          <th className="text-left py-2">Status</th>
                          <th className="text-right py-2">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCards.map((card) => (
                          <tr key={card.id} className="border-b hover:bg-muted/50">
                            <td className="py-3">
                              <div>
                                <p className="font-medium">{card.cardName}</p>
                                {card.setName && (
                                  <p className="text-sm text-muted-foreground">{card.setName}</p>
                                )}
                              </div>
                            </td>
                            <td className="py-3">
                              <Badge variant="outline">{card.game}</Badge>
                            </td>
                            <td className="py-3">{card.condition}</td>
                            <td className="py-3 text-right">{card.quantity}</td>
                            <td className="py-3 text-right">
                              ${((card.estimatedValue || 0) * card.quantity).toFixed(2)}
                            </td>
                            <td className="py-3">
                              {card.forSale ? (
                                <Badge className="bg-green-100 text-green-800">For Sale</Badge>
                              ) : (
                                <Badge variant="secondary">Collection</Badge>
                              )}
                            </td>
                            <td className="py-3 text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEditCard(card)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Active Listings</p>
                    <p className="text-2xl font-bold">{collectionStats.forSaleCards}</p>
                  </div>
                  <ShoppingCart className="h-8 w-8 text-blue-500" />
                </div>
              </Card>
              
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Potential Revenue</p>
                    <p className="text-2xl font-bold">${collectionStats.forSaleValue.toFixed(2)}</p>
                  </div>
                  <DollarSign className="h-8 w-8 text-green-500" />
                </div>
              </Card>
              
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Average Price</p>
                    <p className="text-2xl font-bold">
                      ${collectionStats.forSaleCards > 0 ? (collectionStats.forSaleValue / collectionStats.forSaleCards).toFixed(2) : '0.00'}
                    </p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-purple-500" />
                </div>
              </Card>
            </div>

            <Card className="p-6">
              <h3 className="text-lg font-semibold mb-4">For Sale Items</h3>
              <div className="space-y-2">
                {userCards.filter(card => card.forSale).map((card) => (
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
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Collection Insights</h3>
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <span>Average Card Value</span>
                    <span className="font-medium">${collectionStats.averageValue.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Listing Rate</span>
                    <span className="font-medium">
                      {((collectionStats.forSaleCards / collectionStats.totalCards) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Recent Activity</span>
                    <span className="font-medium">{collectionStats.recentActivity} cards</span>
                  </div>
                </div>
              </Card>
              
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Game Distribution</h3>
                <div className="space-y-3">
                  {collectionStats.topGames.slice(0, 3).map((game) => (
                    <div key={game.game} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-sm">{game.game}</span>
                        <span className="text-sm">{game.count} cards</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-500 h-2 rounded-full"
                          style={{ width: `${(game.count / collectionStats.totalCards) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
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
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { 
  Search, 
  Filter, 
  Plus, 
  Edit, 
  Trash2, 
  Package, 
  TrendingUp, 
  Eye,
  LogOut,
  User,
  Grid3X3,
  List,
  SortAsc,
  SortDesc,
  Menu,
  X,
  DollarSign,
  ShoppingCart,
  Archive
} from "lucide-react";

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

type ViewMode = 'grid' | 'list';
type SortField = 'name' | 'value' | 'quantity' | 'date';
type SortDirection = 'asc' | 'desc';

function Collection() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [location, setLocation] = useLocation();
  
  // View states
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [gameFilter, setGameFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCard, setSelectedCard] = useState<UserCard | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  // Fetch cards data
  const { data: userCards = [], isLoading } = useQuery<UserCard[]>({
    queryKey: ['/api/cards'],
    enabled: isAuthenticated,
  });

  // Mutations
  const updateCardMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: number; updates: Partial<UserCard> }) => {
      return apiRequest(`/api/cards/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
        headers: { 'Content-Type': 'application/json' },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      toast({ title: "Success", description: "Card updated successfully" });
      setEditDialogOpen(false);
      setSelectedCard(null);
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to update card",
        variant: "destructive" 
      });
    },
  });

  const deleteCardMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/cards/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      toast({ title: "Success", description: "Card deleted successfully" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to delete card",
        variant: "destructive" 
      });
    },
  });

  // Calculate metrics
  const metrics = {
    totalCards: userCards.reduce((sum, card) => sum + card.quantity, 0),
    totalValue: userCards.reduce((sum, card) => sum + (card.estimatedValue || 0) * card.quantity, 0),
    forSaleCards: userCards.filter(card => card.forSale).reduce((sum, card) => sum + card.quantity, 0),
    forSaleValue: userCards.filter(card => card.forSale)
      .reduce((sum, card) => sum + (card.salePrice || card.estimatedValue || 0) * card.quantity, 0),
    games: [...new Set(userCards.map(card => card.game))].length,
    conditions: [...new Set(userCards.map(card => card.condition))]
  };

  // Filter and sort cards
  const filteredAndSortedCards = userCards
    .filter(card => {
      const matchesSearch = card.cardName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           (card.setName || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesGame = gameFilter === 'all' || card.game === gameFilter;
      const matchesCondition = conditionFilter === 'all' || card.condition === conditionFilter;
      return matchesSearch && matchesGame && matchesCondition;
    })
    .sort((a, b) => {
      let aValue: any, bValue: any;
      
      switch (sortField) {
        case 'name':
          aValue = a.cardName.toLowerCase();
          bValue = b.cardName.toLowerCase();
          break;
        case 'value':
          aValue = (a.estimatedValue || 0) * a.quantity;
          bValue = (b.estimatedValue || 0) * b.quantity;
          break;
        case 'quantity':
          aValue = a.quantity;
          bValue = b.quantity;
          break;
        case 'date':
          aValue = new Date(a.createdAt);
          bValue = new Date(b.createdAt);
          break;
        default:
          return 0;
      }
      
      const comparison = aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      return sortDirection === 'asc' ? comparison : -comparison;
    });

  // Get unique values for filters
  const uniqueGames = [...new Set(userCards.map(card => card.game))];
  const uniqueConditions = [...new Set(userCards.map(card => card.condition))];

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-8">
            <User className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h1 className="text-xl font-bold mb-2">Authentication Required</h1>
            <p className="text-muted-foreground mb-4">Please log in to access your collection.</p>
            <Button>Sign In</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Mobile Header */}
      <div className="sticky top-0 z-40 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between">
          <h1 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
            My Collection
          </h1>
          <div className="flex items-center space-x-2">
            {/* View Mode Toggle - Hidden on mobile */}
            <div className="hidden sm:flex items-center space-x-1 bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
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
            
            {/* Seller Dashboard Button */}
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setLocation('/manage')}
              className="hidden sm:flex"
            >
              <ShoppingCart className="h-4 w-4 mr-2" />
              Seller Dashboard
            </Button>
            
            {/* Mobile Filters */}
            <Sheet open={showFilters} onOpenChange={setShowFilters}>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="sm:hidden">
                  <Filter className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full sm:w-96">
                <div className="py-6">
                  <h2 className="text-lg font-semibold mb-4">Filters & Sort</h2>
                  <FilterControls
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    gameFilter={gameFilter}
                    setGameFilter={setGameFilter}
                    conditionFilter={conditionFilter}
                    setConditionFilter={setConditionFilter}
                    sortField={sortField}
                    setSortField={setSortField}
                    sortDirection={sortDirection}
                    setSortDirection={setSortDirection}
                    uniqueGames={uniqueGames}
                    uniqueConditions={uniqueConditions}
                    viewMode={viewMode}
                    setViewMode={setViewMode}
                  />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Desktop Search - Hidden on mobile */}
        <div className="hidden sm:block mt-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search cards..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
      </div>

      {/* Mobile Search */}
      <div className="sm:hidden px-4 py-3 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search cards..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Stats Bar */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 sm:px-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
              {metrics.totalCards}
            </div>
            <div className="text-xs sm:text-sm text-gray-500">Total Cards</div>
          </div>
          <div>
            <div className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
              ${metrics.totalValue.toFixed(0)}
            </div>
            <div className="text-xs sm:text-sm text-gray-500">Portfolio Value</div>
          </div>
          <div>
            <div className="text-lg sm:text-xl font-bold text-green-600">
              {metrics.forSaleCards}
            </div>
            <div className="text-xs sm:text-sm text-gray-500">For Sale</div>
          </div>
          <div>
            <div className="text-lg sm:text-xl font-bold text-blue-600">
              {metrics.games}
            </div>
            <div className="text-xs sm:text-sm text-gray-500">Games</div>
          </div>
        </div>
      </div>

      <div className="flex flex-1">
        {/* Desktop Sidebar Filters */}
        <div className="hidden lg:block w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 h-[calc(100vh-180px)] overflow-y-auto">
          <div className="p-6">
            <h2 className="text-lg font-semibold mb-4">Filters & Sort</h2>
            <FilterControls
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              gameFilter={gameFilter}
              setGameFilter={setGameFilter}
              conditionFilter={conditionFilter}
              setConditionFilter={setConditionFilter}
              sortField={sortField}
              setSortField={setSortField}
              sortDirection={sortDirection}
              setSortDirection={setSortDirection}
              uniqueGames={uniqueGames}
              uniqueConditions={uniqueConditions}
              showSearch={false}
            />
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 p-4 sm:p-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <div className="text-sm text-gray-500">Loading your collection...</div>
              </div>
            </div>
          ) : filteredAndSortedCards.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                  {userCards.length === 0 ? 'No cards in collection' : 'No cards match your filters'}
                </h3>
                <p className="text-gray-600 dark:text-gray-300 mb-4">
                  {userCards.length === 0 
                    ? "Start building your collection by analyzing card images" 
                    : "Try adjusting your search or filters"}
                </p>
                {userCards.length === 0 && (
                  <div className="flex flex-col sm:flex-row gap-2 justify-center">
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      Add First Card
                    </Button>
                    <Button variant="outline" onClick={() => setLocation('/manage')}>
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      Seller Dashboard
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className={`
              ${viewMode === 'grid' 
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6' 
                : 'space-y-3'
              }
            `}>
              {filteredAndSortedCards.map((card) => (
                viewMode === 'grid' ? (
                  <CardGridItem 
                    key={card.id} 
                    card={card} 
                    onEdit={(card) => {
                      setSelectedCard(card);
                      setEditDialogOpen(true);
                    }}
                    onDelete={(id) => deleteCardMutation.mutate(id)}
                  />
                ) : (
                  <CardListItem 
                    key={card.id} 
                    card={card} 
                    onEdit={(card) => {
                      setSelectedCard(card);
                      setEditDialogOpen(true);
                    }}
                    onDelete={(id) => deleteCardMutation.mutate(id)}
                  />
                )
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Card Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Card</DialogTitle>
          </DialogHeader>
          {selectedCard && (
            <EditCardForm
              card={selectedCard}
              onSave={(updates) => updateCardMutation.mutate({ id: selectedCard.id, updates })}
              onCancel={() => {
                setEditDialogOpen(false);
                setSelectedCard(null);
              }}
              isLoading={updateCardMutation.isPending}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Filter Controls Component
function FilterControls({
  searchQuery, setSearchQuery,
  gameFilter, setGameFilter,
  conditionFilter, setConditionFilter,
  sortField, setSortField,
  sortDirection, setSortDirection,
  uniqueGames, uniqueConditions,
  viewMode, setViewMode,
  showSearch = true
}: {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  gameFilter: string;
  setGameFilter: (value: string) => void;
  conditionFilter: string;
  setConditionFilter: (value: string) => void;
  sortField: SortField;
  setSortField: (value: SortField) => void;
  sortDirection: SortDirection;
  setSortDirection: (value: SortDirection) => void;
  uniqueGames: string[];
  uniqueConditions: string[];
  viewMode?: ViewMode;
  setViewMode?: (value: ViewMode) => void;
  showSearch?: boolean;
}) {
  return (
    <div className="space-y-4">
      {/* View Mode - Mobile only */}
      {viewMode && setViewMode && (
        <div className="sm:hidden">
          <Label className="text-sm font-medium">View</Label>
          <div className="flex items-center space-x-1 bg-gray-100 dark:bg-gray-700 rounded-lg p-1 mt-1">
            <Button
              variant={viewMode === 'grid' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('grid')}
              className="flex-1"
            >
              <Grid3X3 className="h-4 w-4 mr-2" />
              Grid
            </Button>
            <Button
              variant={viewMode === 'list' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('list')}
              className="flex-1"
            >
              <List className="h-4 w-4 mr-2" />
              List
            </Button>
          </div>
        </div>
      )}

      {/* Game Filter */}
      <div>
        <Label className="text-sm font-medium">Game</Label>
        <Select value={gameFilter} onValueChange={setGameFilter}>
          <SelectTrigger className="mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Games</SelectItem>
            {uniqueGames.map(game => (
              <SelectItem key={game} value={game}>{game}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Condition Filter */}
      <div>
        <Label className="text-sm font-medium">Condition</Label>
        <Select value={conditionFilter} onValueChange={setConditionFilter}>
          <SelectTrigger className="mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Conditions</SelectItem>
            {uniqueConditions.map(condition => (
              <SelectItem key={condition} value={condition}>{condition}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Sort */}
      <div>
        <Label className="text-sm font-medium">Sort By</Label>
        <div className="flex space-x-2 mt-1">
          <Select value={sortField} onValueChange={(value: SortField) => setSortField(value)}>
            <SelectTrigger className="flex-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="value">Value</SelectItem>
              <SelectItem value="quantity">Quantity</SelectItem>
              <SelectItem value="date">Date Added</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')}
            className="px-3"
          >
            {sortDirection === 'asc' ? <SortAsc className="h-4 w-4" /> : <SortDesc className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

// Card Grid Item Component
function CardGridItem({ 
  card, 
  onEdit, 
  onDelete 
}: { 
  card: UserCard; 
  onEdit: (card: UserCard) => void; 
  onDelete: (id: number) => void; 
}) {
  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-3">
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-sm sm:text-base truncate text-gray-900 dark:text-white">
              {card.cardName}
            </h3>
            {card.setName && (
              <p className="text-xs text-gray-500 truncate">{card.setName}</p>
            )}
          </div>
          <div className="flex space-x-1 ml-2">
            <Button variant="ghost" size="sm" onClick={() => onEdit(card)} className="h-8 w-8 p-0">
              <Edit className="h-3 w-3" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onDelete(card.id)} className="h-8 w-8 p-0 text-red-600">
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>
        
        <div className="space-y-2">
          <div className="flex justify-between text-xs sm:text-sm">
            <span className="text-gray-500">Game:</span>
            <Badge variant="secondary" className="text-xs">{card.game}</Badge>
          </div>
          <div className="flex justify-between text-xs sm:text-sm">
            <span className="text-gray-500">Condition:</span>
            <Badge variant="outline" className="text-xs">{card.condition}</Badge>
          </div>
          <div className="flex justify-between text-xs sm:text-sm">
            <span className="text-gray-500">Quantity:</span>
            <span className="font-medium">{card.quantity}</span>
          </div>
          <div className="flex justify-between text-xs sm:text-sm">
            <span className="text-gray-500">Value:</span>
            <span className="font-bold text-green-600">
              ${((card.estimatedValue || 0) * card.quantity).toFixed(2)}
            </span>
          </div>
        </div>
        
        <div className="flex justify-between items-center mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
          {card.forSale ? (
            <Badge className="bg-green-100 text-green-800 text-xs">
              <DollarSign className="h-3 w-3 mr-1" />
              Listed
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-xs">
              <Archive className="h-3 w-3 mr-1" />
              Collection
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Card List Item Component
function CardListItem({ 
  card, 
  onEdit, 
  onDelete 
}: { 
  card: UserCard; 
  onEdit: (card: UserCard) => void; 
  onDelete: (id: number) => void; 
}) {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-3">
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-sm sm:text-base truncate text-gray-900 dark:text-white">
                  {card.cardName}
                </h3>
                <div className="flex items-center space-x-4 mt-1">
                  <span className="text-xs text-gray-500">{card.game}</span>
                  <span className="text-xs text-gray-500">{card.condition}</span>
                  <span className="text-xs text-gray-500">Qty: {card.quantity}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-green-600 text-sm">
                  ${((card.estimatedValue || 0) * card.quantity).toFixed(2)}
                </div>
                {card.forSale ? (
                  <Badge className="bg-green-100 text-green-800 text-xs mt-1">Listed</Badge>
                ) : (
                  <Badge variant="secondary" className="text-xs mt-1">Collection</Badge>
                )}
              </div>
            </div>
          </div>
          <div className="flex space-x-1 ml-4">
            <Button variant="ghost" size="sm" onClick={() => onEdit(card)} className="h-8 w-8 p-0">
              <Edit className="h-3 w-3" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onDelete(card.id)} className="h-8 w-8 p-0 text-red-600">
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Edit Card Form Component
function EditCardForm({
  card,
  onSave,
  onCancel,
  isLoading
}: {
  card: UserCard;
  onSave: (updates: Partial<UserCard>) => void;
  onCancel: () => void;
  isLoading: boolean;
}) {
  const [cardName, setCardName] = useState(card.cardName);
  const [quantity, setQuantity] = useState(card.quantity.toString());
  const [condition, setCondition] = useState(card.condition);
  const [estimatedValue, setEstimatedValue] = useState(card.estimatedValue?.toString() || '');
  const [forSale, setForSale] = useState(card.forSale);
  const [salePrice, setSalePrice] = useState(card.salePrice?.toString() || '');
  const [notes, setNotes] = useState(card.notes || '');

  const handleSave = () => {
    const updates: Partial<UserCard> = {
      cardName,
      quantity: parseInt(quantity) || 1,
      condition,
      estimatedValue: estimatedValue ? parseFloat(estimatedValue) : null,
      forSale,
      salePrice: salePrice ? parseFloat(salePrice) : null,
      notes: notes || null,
    };
    onSave(updates);
  };

  return (
    <div className="space-y-4 max-h-[70vh] overflow-y-auto">
      <div>
        <Label>Card Name</Label>
        <Input
          value={cardName}
          onChange={(e) => setCardName(e.target.value)}
          className="mt-1"
        />
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Quantity</Label>
          <Input
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <Label>Condition</Label>
          <Select value={condition} onValueChange={setCondition}>
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Mint">Mint</SelectItem>
              <SelectItem value="Near Mint">Near Mint</SelectItem>
              <SelectItem value="Excellent">Excellent</SelectItem>
              <SelectItem value="Good">Good</SelectItem>
              <SelectItem value="Light Play">Light Play</SelectItem>
              <SelectItem value="Moderate Play">Moderate Play</SelectItem>
              <SelectItem value="Heavy Play">Heavy Play</SelectItem>
              <SelectItem value="Damaged">Damaged</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Estimated Value</Label>
          <Input
            type="number"
            step="0.01"
            value={estimatedValue}
            onChange={(e) => setEstimatedValue(e.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <Label>Sale Price</Label>
          <Input
            type="number"
            step="0.01"
            value={salePrice}
            onChange={(e) => setSalePrice(e.target.value)}
            className="mt-1"
            disabled={!forSale}
          />
        </div>
      </div>
      
      <div>
        <Label>Notes</Label>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="mt-1"
          rows={3}
        />
      </div>
      
      <div className="flex items-center space-x-2">
        <Switch
          checked={forSale}
          onCheckedChange={setForSale}
        />
        <Label>Available for sale</Label>
      </div>
      
      <div className="flex justify-end space-x-2 pt-4">
        <Button variant="outline" onClick={onCancel} disabled={isLoading}>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={isLoading}>
          {isLoading ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}

export default Collection;
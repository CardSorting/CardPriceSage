// Collection Management - Inspired by Shopify's Dashboard with Apple's Design Philosophy
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { 
  Search, 
  Filter, 
  Plus, 
  Edit3, 
  Trash2, 
  Package, 
  TrendingUp, 
  Eye,
  MoreHorizontal,
  Archive,
  Star,
  Download,
  Upload,
  Settings,
  Grid3X3,
  List,
  SortAsc,
  SortDesc,
  DollarSign,
  Activity,
  Users,
  ShoppingCart,
  AlertCircle,
  CheckCircle2,
  Clock,
  Image as ImageIcon
} from "lucide-react";

interface UserCard {
  id: number;
  cardName: string;
  cardNumber?: string;
  condition?: string;
  quantity: number;
  description?: string;
  personalNotes?: string;
  estimatedValue?: number;
  forTrade: boolean;
  forSale: boolean;
  cardImage?: string;
  createdAt: string;
  updatedAt: string;
}

interface CollectionStats {
  totalCards: number;
  totalValue: number;
  uniqueCards: number;
  gameBreakdown: { [game: string]: number };
  conditionBreakdown: { [condition: string]: number };
  tradingStats: {
    forTrade: number;
    forSale: number;
  };
}

function CollectionManagement() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  
  // View state
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedGame, setSelectedGame] = useState<string>("all");
  const [selectedCondition, setSelectedCondition] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("name");
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [selectedCards, setSelectedCards] = useState<number[]>([]);
  
  // Modal state
  const [editingCard, setEditingCard] = useState<UserCard | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false);

  // Data fetching
  const { data: userCards = [], isLoading, refetch } = useQuery<UserCard[]>({
    queryKey: ["/api/cards"],
    enabled: isAuthenticated,
  });

  // Calculate collection stats
  const collectionStats: CollectionStats = {
    totalCards: userCards.reduce((sum: number, card: UserCard) => sum + card.quantity, 0),
    totalValue: userCards.reduce((sum: number, card: UserCard) => sum + (card.estimatedValue || 0) * card.quantity, 0),
    uniqueCards: userCards.length,
    gameBreakdown: userCards.reduce((acc: { [game: string]: number }, card: UserCard) => {
      const game = extractGameFromCard(card) || "Unknown";
      acc[game] = (acc[game] || 0) + card.quantity;
      return acc;
    }, {}),
    conditionBreakdown: userCards.reduce((acc: { [condition: string]: number }, card: UserCard) => {
      const condition = card.condition || "Unknown";
      acc[condition] = (acc[condition] || 0) + card.quantity;
      return acc;
    }, {}),
    tradingStats: {
      forTrade: userCards.filter((card: UserCard) => card.forTrade).length,
      forSale: userCards.filter((card: UserCard) => card.forSale).length
    }
  };

  // Mutations
  const updateCardMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: number; updates: Partial<UserCard> }) => {
      const response = await fetch(`/api/cards/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
        headers: { "Content-Type": "application/json" },
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cards"] });
      toast({ title: "Success", description: "Card updated successfully" });
      setIsEditDialogOpen(false);
      setEditingCard(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update card", variant: "destructive" });
    },
  });

  const deleteCardMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/cards/${id}`, { 
        method: "DELETE",
        headers: { "Content-Type": "application/json" }
      });
      if (!response.ok) {
        throw new Error('Failed to delete card');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cards"] });
      toast({ title: "Success", description: "Card removed from collection" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove card", variant: "destructive" });
    },
  });

  // Utility functions
  function extractGameFromCard(card: UserCard): string {
    const name = card.cardName.toLowerCase();
    if (name.includes("pokemon") || name.includes("pikachu") || name.includes("charizard")) return "Pokemon";
    if (name.includes("magic") || name.includes("mtg") || name.includes("planeswalker")) return "Magic: The Gathering";
    if (name.includes("yugioh") || name.includes("yu-gi-oh")) return "Yu-Gi-Oh!";
    return "Other";
  }

  // Filter and sort cards
  const filteredCards = userCards
    .filter((card: UserCard) => {
      const matchesSearch = card.cardName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           (card.cardNumber && card.cardNumber.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesGame = selectedGame === "all" || extractGameFromCard(card) === selectedGame;
      const matchesCondition = selectedCondition === "all" || card.condition === selectedCondition;
      return matchesSearch && matchesGame && matchesCondition;
    })
    .sort((a: UserCard, b: UserCard) => {
      let comparison = 0;
      switch (sortBy) {
        case "name":
          comparison = a.cardName.localeCompare(b.cardName);
          break;
        case "value":
          comparison = (b.estimatedValue || 0) - (a.estimatedValue || 0);
          break;
        case "quantity":
          comparison = b.quantity - a.quantity;
          break;
        case "date":
          comparison = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const handleEditCard = (card: UserCard) => {
    setEditingCard(card);
    setIsEditDialogOpen(true);
  };

  const handleDeleteCard = (id: number) => {
    if (confirm("Are you sure you want to remove this card from your collection?")) {
      deleteCardMutation.mutate(id);
    }
  };

  const handleBulkAction = (action: string) => {
    // Implementation for bulk actions
    console.log(`Performing ${action} on cards:`, selectedCards);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="p-8 text-center">
          <CardContent>
            <Package className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <h2 className="text-xl font-semibold mb-2">Authentication Required</h2>
            <p className="text-gray-600 mb-4">Please sign in to manage your collection</p>
            <Button onClick={() => window.location.href = "/api/login"}>
              Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Collection Management</h1>
                <p className="mt-1 text-sm text-gray-500">
                  Manage your {collectionStats.totalCards} cards across {Object.keys(collectionStats.gameBreakdown).length} games
                </p>
              </div>
              <div className="flex items-center space-x-3">
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
                <Button variant="outline" size="sm">
                  <Upload className="h-4 w-4 mr-2" />
                  Import
                </Button>
                <Button size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Card
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Dashboard */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Cards</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{collectionStats.totalCards.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                {collectionStats.uniqueCards} unique cards
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Value</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                ${(collectionStats.totalValue / 100).toLocaleString()}
              </div>
              <p className="text-xs text-muted-foreground">
                Avg: ${((collectionStats.totalValue / collectionStats.totalCards) / 100).toFixed(2)} per card
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">For Trade</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{collectionStats.tradingStats.forTrade}</div>
              <p className="text-xs text-muted-foreground">
                {collectionStats.tradingStats.forSale} for sale
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Games</CardTitle>
              <Star className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{Object.keys(collectionStats.gameBreakdown).length}</div>
              <p className="text-xs text-muted-foreground">
                Different game types
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Filters and Controls */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
              {/* Search and Filters */}
              <div className="flex flex-col sm:flex-row sm:items-center space-y-2 sm:space-y-0 sm:space-x-4">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search cards..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9 w-80"
                  />
                </div>
                
                <Select value={selectedGame} onValueChange={setSelectedGame}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="All Games" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Games</SelectItem>
                    {Object.keys(collectionStats.gameBreakdown).map(game => (
                      <SelectItem key={game} value={game}>{game}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={selectedCondition} onValueChange={setSelectedCondition}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="All Conditions" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Conditions</SelectItem>
                    {Object.keys(collectionStats.conditionBreakdown).map(condition => (
                      <SelectItem key={condition} value={condition}>{condition}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* View Controls */}
              <div className="flex items-center space-x-2">
                <div className="flex items-center space-x-1 border rounded-md">
                  <Button
                    variant={viewMode === 'grid' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setViewMode('grid')}
                    className="rounded-r-none"
                  >
                    <Grid3X3 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewMode === 'list' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setViewMode('list')}
                    className="rounded-l-none"
                  >
                    <List className="h-4 w-4" />
                  </Button>
                </div>

                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-32">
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
                  onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                >
                  {sortOrder === 'asc' ? <SortAsc className="h-4 w-4" /> : <SortDesc className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Cards Display */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                Your Collection ({filteredCards.length} cards)
              </CardTitle>
              {selectedCards.length > 0 && (
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-muted-foreground">
                    {selectedCards.length} selected
                  </span>
                  <Button variant="outline" size="sm" onClick={() => setIsBulkEditOpen(true)}>
                    Bulk Edit
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
              </div>
            ) : filteredCards.length === 0 ? (
              <div className="text-center py-12">
                <Package className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <h3 className="text-lg font-medium mb-2">No cards found</h3>
                <p className="text-gray-500 mb-4">
                  {userCards.length === 0 
                    ? "Start building your collection by analyzing trading cards"
                    : "Try adjusting your search or filter criteria"
                  }
                </p>
                <Button onClick={() => window.location.href = "/"}>
                  <Plus className="h-4 w-4 mr-2" />
                  Analyze New Card
                </Button>
              </div>
            ) : (
              <div className={viewMode === 'grid' 
                ? "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6"
                : "space-y-4"
              }>
                {filteredCards.map((card: UserCard) => (
                  <CardItem
                    key={card.id}
                    card={card}
                    viewMode={viewMode}
                    isSelected={selectedCards.includes(card.id)}
                    onSelect={() => {
                      setSelectedCards(prev => 
                        prev.includes(card.id)
                          ? prev.filter(id => id !== card.id)
                          : [...prev, card.id]
                      );
                    }}
                    onEdit={() => handleEditCard(card)}
                    onDelete={() => handleDeleteCard(card.id)}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Card Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Card</DialogTitle>
            <DialogDescription>
              Update the details for {editingCard?.cardName}
            </DialogDescription>
          </DialogHeader>
          {editingCard && (
            <EditCardForm
              card={editingCard}
              onSave={(updates) => updateCardMutation.mutate({ id: editingCard.id, updates })}
              onCancel={() => setIsEditDialogOpen(false)}
              isLoading={updateCardMutation.isPending}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Card Item Component
interface CardItemProps {
  card: UserCard;
  viewMode: 'grid' | 'list';
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function CardItem({ card, viewMode, isSelected, onSelect, onEdit, onDelete }: CardItemProps) {
  if (viewMode === 'grid') {
    return (
      <Card className={`relative transition-all hover:shadow-md ${isSelected ? 'ring-2 ring-blue-500' : ''}`}>
        <CardContent className="p-4">
          <div className="aspect-square bg-gray-100 rounded-lg mb-3 relative overflow-hidden">
            {card.cardImage ? (
              <img 
                src={`data:image/jpeg;base64,${card.cardImage}`}
                alt={card.cardName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <ImageIcon className="h-8 w-8 text-gray-400" />
              </div>
            )}
            <div className="absolute top-2 left-2">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={onSelect}
                className="rounded border-gray-300"
              />
            </div>
            <div className="absolute top-2 right-2">
              <Badge variant={card.forTrade ? "default" : "secondary"} className="text-xs">
                {card.quantity}
              </Badge>
            </div>
          </div>
          
          <div>
            <h3 className="font-medium text-sm mb-1 line-clamp-2">{card.cardName}</h3>
            <p className="text-xs text-gray-500 mb-2">{card.cardNumber}</p>
            
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold">
                ${((card.estimatedValue || 0) / 100).toFixed(2)}
              </span>
              <div className="flex space-x-1">
                {card.forTrade && <Badge variant="outline" className="text-xs">Trade</Badge>}
                {card.forSale && <Badge variant="outline" className="text-xs">Sale</Badge>}
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <Badge variant="secondary" className="text-xs">
                {card.condition || 'Unknown'}
              </Badge>
              <div className="flex space-x-1">
                <Button variant="ghost" size="sm" onClick={onEdit}>
                  <Edit3 className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="sm" onClick={onDelete}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`transition-all hover:shadow-sm ${isSelected ? 'ring-2 ring-blue-500' : ''}`}>
      <CardContent className="p-4">
        <div className="flex items-center space-x-4">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onSelect}
            className="rounded border-gray-300"
          />
          
          <div className="w-16 h-16 bg-gray-100 rounded-lg flex-shrink-0 overflow-hidden">
            {card.cardImage ? (
              <img 
                src={`data:image/jpeg;base64,${card.cardImage}`}
                alt={card.cardName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <ImageIcon className="h-6 w-6 text-gray-400" />
              </div>
            )}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-medium text-sm mb-1">{card.cardName}</h3>
                <p className="text-xs text-gray-500">{card.cardNumber}</p>
              </div>
              
              <div className="flex items-center space-x-4 text-sm">
                <div className="text-right">
                  <div className="font-semibold">${((card.estimatedValue || 0) / 100).toFixed(2)}</div>
                  <div className="text-xs text-gray-500">Qty: {card.quantity}</div>
                </div>
                
                <Badge variant="secondary" className="text-xs">
                  {card.condition || 'Unknown'}
                </Badge>
                
                <div className="flex space-x-1">
                  {card.forTrade && <Badge variant="outline" className="text-xs">Trade</Badge>}
                  {card.forSale && <Badge variant="outline" className="text-xs">Sale</Badge>}
                </div>
                
                <div className="flex space-x-1">
                  <Button variant="ghost" size="sm" onClick={onEdit}>
                    <Edit3 className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={onDelete}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Edit Card Form Component
interface EditCardFormProps {
  card: UserCard;
  onSave: (updates: Partial<UserCard>) => void;
  onCancel: () => void;
  isLoading: boolean;
}

function EditCardForm({ card, onSave, onCancel, isLoading }: EditCardFormProps) {
  const [formData, setFormData] = useState({
    quantity: card.quantity,
    condition: card.condition || '',
    personalNotes: card.personalNotes || '',
    forTrade: card.forTrade,
    forSale: card.forSale,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="quantity">Quantity</Label>
          <Input
            id="quantity"
            type="number"
            min="1"
            value={formData.quantity}
            onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
          />
        </div>
        <div>
          <Label htmlFor="condition">Condition</Label>
          <Select value={formData.condition} onValueChange={(value) => setFormData({ ...formData, condition: value })}>
            <SelectTrigger>
              <SelectValue placeholder="Select condition" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Mint">Mint</SelectItem>
              <SelectItem value="Near Mint">Near Mint</SelectItem>
              <SelectItem value="Excellent">Excellent</SelectItem>
              <SelectItem value="Good">Good</SelectItem>
              <SelectItem value="Light Played">Light Played</SelectItem>
              <SelectItem value="Played">Played</SelectItem>
              <SelectItem value="Poor">Poor</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="notes">Personal Notes</Label>
        <Textarea
          id="notes"
          placeholder="Add your personal notes about this card..."
          value={formData.personalNotes}
          onChange={(e) => setFormData({ ...formData, personalNotes: e.target.value })}
        />
      </div>

      <div className="flex items-center space-x-6">
        <div className="flex items-center space-x-2">
          <Switch
            id="forTrade"
            checked={formData.forTrade}
            onCheckedChange={(checked) => setFormData({ ...formData, forTrade: checked })}
          />
          <Label htmlFor="forTrade">Available for Trade</Label>
        </div>
        <div className="flex items-center space-x-2">
          <Switch
            id="forSale"
            checked={formData.forSale}
            onCheckedChange={(checked) => setFormData({ ...formData, forSale: checked })}
          />
          <Label htmlFor="forSale">Available for Sale</Label>
        </div>
      </div>

      <div className="flex justify-end space-x-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}

export default CollectionManagement;
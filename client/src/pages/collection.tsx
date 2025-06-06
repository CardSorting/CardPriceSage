import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
  User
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
  gameBreakdown: { [game: string]: number };
  conditionBreakdown: { [condition: string]: number };
}

export default function Collection() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [gameFilter, setGameFilter] = useState<string>("all");
  const [conditionFilter, setConditionFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("name");
  const [editingCard, setEditingCard] = useState<UserCard | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, toast]);

  const { data: userCards = [], isLoading } = useQuery({
    queryKey: ["/api/cards"],
    enabled: isAuthenticated,
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
    },
  });

  const updateCardMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: number; updates: Partial<UserCard> }) => {
      return apiRequest(`/api/cards/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
        headers: {
          "Content-Type": "application/json",
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cards"] });
      toast({
        title: "Success",
        description: "Card updated successfully",
      });
      setIsDialogOpen(false);
      setEditingCard(null);
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to update card",
        variant: "destructive",
      });
    },
  });

  const deleteCardMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest(`/api/cards/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cards"] });
      toast({
        title: "Success",
        description: "Card removed from collection",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to remove card",
        variant: "destructive",
      });
    },
  });

  // Calculate collection statistics
  const collectionStats: CollectionStats = {
    totalCards: userCards.reduce((sum, card) => sum + card.quantity, 0),
    totalValue: userCards.reduce((sum, card) => sum + (card.estimatedValue || 0) * card.quantity, 0),
    gameBreakdown: userCards.reduce((acc, card) => {
      const game = extractGameFromCard(card) || "Unknown";
      acc[game] = (acc[game] || 0) + card.quantity;
      return acc;
    }, {} as { [game: string]: number }),
    conditionBreakdown: userCards.reduce((acc, card) => {
      const condition = card.condition || "Unknown";
      acc[condition] = (acc[condition] || 0) + card.quantity;
      return acc;
    }, {} as { [condition: string]: number }),
  };

  // Extract game from card data (you might want to enhance this logic)
  function extractGameFromCard(card: UserCard): string {
    if (card.cardName.toLowerCase().includes("pokemon") || card.cardName.toLowerCase().includes("pikachu")) {
      return "Pokemon";
    }
    if (card.cardName.toLowerCase().includes("magic") || card.cardName.toLowerCase().includes("mtg")) {
      return "Magic: The Gathering";
    }
    if (card.cardName.toLowerCase().includes("yugioh") || card.cardName.toLowerCase().includes("yu-gi-oh")) {
      return "Yu-Gi-Oh!";
    }
    return "Other";
  }

  // Filter and sort cards
  const filteredCards = userCards
    .filter(card => {
      const matchesSearch = card.cardName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           (card.cardNumber && card.cardNumber.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesGame = gameFilter === "all" || extractGameFromCard(card) === gameFilter;
      const matchesCondition = conditionFilter === "all" || card.condition === conditionFilter;
      
      return matchesSearch && matchesGame && matchesCondition;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "name":
          return a.cardName.localeCompare(b.cardName);
        case "value":
          return (b.estimatedValue || 0) - (a.estimatedValue || 0);
        case "quantity":
          return b.quantity - a.quantity;
        case "date":
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        default:
          return 0;
      }
    });

  const handleEditCard = (card: UserCard) => {
    setEditingCard(card);
    setIsDialogOpen(true);
  };

  const handleUpdateCard = (updates: Partial<UserCard>) => {
    if (editingCard) {
      updateCardMutation.mutate({ id: editingCard.id, updates });
    }
  };

  const handleDeleteCard = (id: number) => {
    if (confirm("Are you sure you want to remove this card from your collection?")) {
      deleteCardMutation.mutate(id);
    }
  };

  if (!isAuthenticated) {
    return null; // Will redirect to login
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 shadow-sm border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Package className="h-8 w-8 text-blue-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Collection</h1>
                <p className="text-gray-600 dark:text-gray-300">Manage your trading card inventory</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Button 
                variant="default" 
                size="sm"
                onClick={() => window.location.href = "/manage"}
              >
                <TrendingUp className="h-4 w-4 mr-2" />
                Seller Dashboard
              </Button>
              {user && (
                <div className="flex items-center space-x-2">
                  <User className="h-4 w-4" />
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    {user.firstName || user.email}
                  </span>
                </div>
              )}
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => window.location.href = "/api/logout"}
              >
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="overview">Collection Overview</TabsTrigger>
            <TabsTrigger value="cards">Card Management</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Collection Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Cards</CardTitle>
                  <Package className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{collectionStats.totalCards}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Estimated Value</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    ${(collectionStats.totalValue / 100).toFixed(2)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Unique Cards</CardTitle>
                  <Eye className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{userCards.length}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">For Trade</CardTitle>
                  <Package className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {userCards.filter(card => card.forTrade).length}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Game Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle>Games Breakdown</CardTitle>
                <CardDescription>Distribution of cards by game type</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {Object.entries(collectionStats.gameBreakdown).map(([game, count]) => (
                    <div key={game} className="flex items-center justify-between">
                      <span className="font-medium">{game}</span>
                      <div className="flex items-center space-x-2">
                        <Badge variant="secondary">{count} cards</Badge>
                        <div className="w-24 bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-blue-600 h-2 rounded-full" 
                            style={{ 
                              width: `${(count / collectionStats.totalCards) * 100}%` 
                            }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="cards" className="space-y-6">
            {/* Filters and Search */}
            <Card>
              <CardHeader>
                <CardTitle>Filter & Search</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="search">Search Cards</Label>
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="search"
                        placeholder="Search by name or number..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-8"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Game</Label>
                    <Select value={gameFilter} onValueChange={setGameFilter}>
                      <SelectTrigger>
                        <SelectValue placeholder="All Games" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Games</SelectItem>
                        {Object.keys(collectionStats.gameBreakdown).map(game => (
                          <SelectItem key={game} value={game}>{game}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Condition</Label>
                    <Select value={conditionFilter} onValueChange={setConditionFilter}>
                      <SelectTrigger>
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

                  <div className="space-y-2">
                    <Label>Sort By</Label>
                    <Select value={sortBy} onValueChange={setSortBy}>
                      <SelectTrigger>
                        <SelectValue placeholder="Sort by..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="name">Name</SelectItem>
                        <SelectItem value="value">Value</SelectItem>
                        <SelectItem value="quantity">Quantity</SelectItem>
                        <SelectItem value="date">Date Added</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Cards Grid */}
            {isLoading ? (
              <div className="text-center py-8">Loading your collection...</div>
            ) : filteredCards.length === 0 ? (
              <Card>
                <CardContent className="text-center py-8">
                  <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                    No cards found
                  </h3>
                  <p className="text-gray-600 dark:text-gray-300">
                    {userCards.length === 0 
                      ? "Start building your collection by analyzing card images" 
                      : "Try adjusting your filters to see more cards"}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredCards.map((card) => (
                  <Card key={card.id} className="overflow-hidden">
                    {card.cardImage && (
                      <div className="aspect-[3/4] overflow-hidden">
                        <img
                          src={`data:image/jpeg;base64,${card.cardImage}`}
                          alt={card.cardName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-sm">{card.cardName}</CardTitle>
                          {card.cardNumber && (
                            <CardDescription>#{card.cardNumber}</CardDescription>
                          )}
                        </div>
                        <div className="flex space-x-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditCard(card)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteCard(card.id)}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-600">Quantity</span>
                          <Badge variant="secondary">{card.quantity}</Badge>
                        </div>
                        {card.condition && (
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">Condition</span>
                            <Badge variant="outline">{card.condition}</Badge>
                          </div>
                        )}
                        {card.estimatedValue && (
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">Est. Value</span>
                            <span className="font-medium">
                              ${(card.estimatedValue / 100).toFixed(2)}
                            </span>
                          </div>
                        )}
                        <div className="flex space-x-2">
                          {card.forTrade && (
                            <Badge variant="default" className="text-xs">For Trade</Badge>
                          )}
                          {card.forSale && (
                            <Badge variant="destructive" className="text-xs">For Sale</Badge>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Edit Card Dialog */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Card</DialogTitle>
              <DialogDescription>
                Update your card details and preferences
              </DialogDescription>
            </DialogHeader>
            {editingCard && (
              <EditCardForm
                card={editingCard}
                onSave={handleUpdateCard}
                onCancel={() => setIsDialogOpen(false)}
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
  onCancel: () => void;
  isLoading: boolean;
}

function EditCardForm({ card, onSave, onCancel, isLoading }: EditCardFormProps) {
  const [quantity, setQuantity] = useState(card.quantity);
  const [personalNotes, setPersonalNotes] = useState(card.personalNotes || "");
  const [forTrade, setForTrade] = useState(card.forTrade);
  const [forSale, setForSale] = useState(card.forSale);

  const handleSave = () => {
    onSave({
      quantity,
      personalNotes,
      forTrade,
      forSale,
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="quantity">Quantity</Label>
        <Input
          id="quantity"
          type="number"
          min="1"
          value={quantity}
          onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">Personal Notes</Label>
        <Textarea
          id="notes"
          placeholder="Add your personal notes about this card..."
          value={personalNotes}
          onChange={(e) => setPersonalNotes(e.target.value)}
        />
      </div>

      <div className="space-y-4">
        <div className="flex items-center space-x-2">
          <Switch
            id="forTrade"
            checked={forTrade}
            onCheckedChange={setForTrade}
          />
          <Label htmlFor="forTrade">Available for trade</Label>
        </div>

        <div className="flex items-center space-x-2">
          <Switch
            id="forSale"
            checked={forSale}
            onCheckedChange={setForSale}
          />
          <Label htmlFor="forSale">Available for sale</Label>
        </div>
      </div>

      <div className="flex justify-end space-x-2">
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
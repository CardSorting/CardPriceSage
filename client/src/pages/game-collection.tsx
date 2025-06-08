import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

// UI Components
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

// Icons
import { 
  Package, 
  ShoppingCart, 
  ArrowLeft,
  AlertTriangle,
  CheckCircle,
  Filter,
  SortAsc,
  ChevronDown,
  ChevronUp,
  Edit,
  Save,
  X,
  DollarSign,
  Trash2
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

// Valid game types for routing
const VALID_GAMES = [
  'Pokemon',
  'Magic: The Gathering', 
  'Yu-Gi-Oh!',
  'Flesh and Blood',
  'Disney Lorcana',
  'One Piece',
  'Dragon Ball Super',
  'Digimon'
];

// Form schema for card editing
const cardEditSchema = z.object({
  quantity: z.number().min(1, "Quantity must be at least 1"),
  condition: z.string().min(1, "Condition is required"),
  salePrice: z.number().min(0, "Price must be positive").optional(),
  forSale: z.boolean(),
  personalNotes: z.string().optional(),
});

type CardEditForm = z.infer<typeof cardEditSchema>;

// Expandable Card Management Component
function HorizontalCardRow({ card, onToggleListing, onUpdateCard, onDeleteCard }: {
  card: UserCard;
  onToggleListing: (cardId: number, forSale: boolean) => void;
  onUpdateCard: (cardId: number, updates: Partial<UserCard>) => void;
  onDeleteCard: (cardId: number) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const { toast } = useToast();

  const form = useForm<CardEditForm>({
    resolver: zodResolver(cardEditSchema),
    defaultValues: {
      quantity: card.quantity,
      condition: card.condition,
      salePrice: card.salePrice ? card.salePrice / 100 : (card.estimatedValue ? card.estimatedValue / 100 : undefined),
      forSale: card.forSale,
      personalNotes: card.notes || '',
    },
  });

  // Reset form when card data changes
  useEffect(() => {
    form.reset({
      quantity: card.quantity,
      condition: card.condition,
      salePrice: card.salePrice ? card.salePrice / 100 : (card.estimatedValue ? card.estimatedValue / 100 : undefined),
      forSale: card.forSale,
      personalNotes: card.notes || '',
    });
  }, [card, form]);

  const handleSave = (data: CardEditForm) => {
    const updates = {
      quantity: data.quantity,
      condition: data.condition,
      salePrice: data.salePrice ? Math.round(data.salePrice * 100) : null,
      forSale: data.forSale,
      notes: data.personalNotes || null,
    };
    
    onUpdateCard(card.id, updates);
    setIsEditing(false);
    toast({ title: "Success", description: "Card updated successfully" });
  };

  const handleDelete = () => {
    if (confirm(`Are you sure you want to delete ${card.cardName}?`)) {
      onDeleteCard(card.id);
      toast({ title: "Success", description: "Card deleted successfully" });
    }
  };

  return (
    <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
      <Card className="overflow-hidden hover:shadow-md transition-all duration-200 border-l-4 border-l-blue-500">
        <CollapsibleTrigger asChild>
          <CardContent className="p-4 cursor-pointer">
            <div className="flex items-center space-x-4">
              {/* Card Image */}
              <div className="w-16 h-20 bg-gray-200 dark:bg-gray-700 rounded-lg flex-shrink-0 overflow-hidden">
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
              
              {/* Card Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-lg text-gray-900 dark:text-gray-100 truncate">
                      {card.cardName}
                    </h3>
                    <p className="text-sm text-gray-500 truncate">
                      {card.setName || 'Unknown Set'} • {card.condition}
                    </p>
                    <div className="flex items-center space-x-3 mt-1">
                      <span className="text-sm text-gray-600">Qty: {card.quantity}</span>
                      <Badge variant={card.forSale ? "default" : "secondary"} className="text-xs">
                        {card.forSale ? "Listed" : "Inventory"}
                      </Badge>
                      {card.quantity <= 2 && (
                        <Badge variant="destructive" className="text-xs">Low Stock</Badge>
                      )}
                    </div>
                  </div>
                  
                  {/* Price and Expand Icon */}
                  <div className="text-right ml-4 flex-shrink-0 flex items-center space-x-3">
                    <div>
                      <p className="text-xl font-bold text-green-600">
                        ${((card.estimatedValue || 0) / 100).toFixed(2)}
                      </p>
                      {card.forSale && card.salePrice && (
                        <p className="text-sm text-blue-600">
                          Listed: ${((card.salePrice || 0) / 100).toFixed(2)}
                        </p>
                      )}
                    </div>
                    {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="px-4 pb-4 pt-0 border-t bg-gray-50 dark:bg-gray-800">
            {isEditing ? (
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSave)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="quantity"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Quantity</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              {...field} 
                              onChange={e => field.onChange(parseInt(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="condition"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Condition</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select condition" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Near Mint">Near Mint</SelectItem>
                              <SelectItem value="Lightly Played">Lightly Played</SelectItem>
                              <SelectItem value="Moderately Played">Moderately Played</SelectItem>
                              <SelectItem value="Heavily Played">Heavily Played</SelectItem>
                              <SelectItem value="Damaged">Damaged</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="forSale"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                          <div className="space-y-0.5">
                            <FormLabel>List for Sale</FormLabel>
                            <div className="text-sm text-muted-foreground">
                              Make this card available on marketplace
                            </div>
                          </div>
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="salePrice"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sale Price ($)</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              step="0.01"
                              placeholder="0.00"
                              {...field} 
                              onChange={e => field.onChange(parseFloat(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="personalNotes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Personal Notes</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Add notes about this card..."
                            className="resize-none"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex items-center space-x-2">
                    <Button type="submit" size="sm">
                      <Save className="h-4 w-4 mr-2" />
                      Save Changes
                    </Button>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        setIsEditing(false);
                        form.reset();
                      }}
                    >
                      <X className="h-4 w-4 mr-2" />
                      Cancel
                    </Button>
                  </div>
                </form>
              </Form>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Estimated Value:</span> ${((card.estimatedValue || 0) / 100).toFixed(2)}
                  </div>
                  <div>
                    <span className="font-medium">Set:</span> {card.setName || 'Unknown'}
                  </div>
                  <div>
                    <span className="font-medium">Added:</span> {new Date(card.createdAt).toLocaleDateString()}
                  </div>
                  <div>
                    <span className="font-medium">Updated:</span> {new Date(card.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                
                {card.notes && (
                  <div>
                    <span className="font-medium text-sm">Notes:</span>
                    <p className="text-sm text-gray-600 mt-1">{card.notes}</p>
                  </div>
                )}

                <div className="flex items-center space-x-2 pt-2">
                  <Button
                    size="sm"
                    variant={card.forSale ? "destructive" : "default"}
                    onClick={(e) => {
                      e.preventDefault();
                      onToggleListing(card.id, !card.forSale);
                    }}
                  >
                    <DollarSign className="h-4 w-4 mr-2" />
                    {card.forSale ? "Unlist" : "List for Sale"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsEditing(true)}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={handleDelete}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

function GameCollection() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [location, navigate] = useLocation();
  const queryClient = useQueryClient();

  // Extract game from URL
  const getGameFromUrl = (): string => {
    const pathSegments = location.split('/');
    const gameParam = pathSegments[2]; // /game/Pokemon
    if (!gameParam) return 'Pokemon';
    
    // Decode the URL parameter
    let decodedGame = decodeURIComponent(gameParam);
    
    // Handle any remaining encoded characters that might not decode properly
    decodedGame = decodedGame
      .replace(/%20/g, ' ')
      .replace(/%3A/g, ':')
      .replace(/%21/g, '!');
    
    // Normalize to exact game names we support
    if (decodedGame.includes('Pokemon')) decodedGame = 'Pokemon';
    if (decodedGame.includes('Magic')) decodedGame = 'Magic: The Gathering';
    if (decodedGame.includes('Yu-Gi-Oh')) decodedGame = 'Yu-Gi-Oh!';
    
    return VALID_GAMES.includes(decodedGame) ? decodedGame : 'Pokemon';
  };

  const currentGame = getGameFromUrl();
  
  // UI States
  const [sortBy, setSortBy] = useState<string>('name');
  const [conditionFilter, setConditionFilter] = useState<string>('all');
  const [listingFilter, setListingFilter] = useState<string>('all');

  // Fetch cards for specific game only
  const { data: gameCards = [], isLoading } = useQuery<UserCard[]>({
    queryKey: ['/api/cards', 'game', currentGame],
    queryFn: async () => {
      const response = await fetch(`/api/cards?game=${encodeURIComponent(currentGame)}`);
      if (!response.ok) throw new Error('Failed to fetch cards');
      const allCards = await response.json();
      return allCards.filter((card: UserCard) => card.game === currentGame);
    },
    enabled: isAuthenticated
  });

  // Toggle listing mutation
  const toggleListingMutation = useMutation({
    mutationFn: async ({ cardId, forSale }: { cardId: number; forSale: boolean }) => {
      const card = gameCards.find(c => c.id === cardId);
      const updateData: any = { forSale };
      
      // When listing for sale, ensure we have a proper sale price
      if (forSale && card && !card.salePrice) {
        updateData.salePrice = card.estimatedValue || 0; // Keep in cents
      }
      
      const response = await fetch(`/api/cards/${cardId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      });
      if (!response.ok) throw new Error('Failed to update listing status');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards', 'game', currentGame] });
      toast({ title: 'Success', description: 'Listing status updated' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update listing status', variant: 'destructive' });
    }
  });

  // Update card mutation
  const updateCardMutation = useMutation({
    mutationFn: async ({ cardId, updates }: { cardId: number; updates: Partial<UserCard> }) => {
      const response = await fetch(`/api/cards/${cardId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (!response.ok) throw new Error('Failed to update card');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards', 'game', currentGame] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update card', variant: 'destructive' });
    }
  });

  // Delete card mutation
  const deleteCardMutation = useMutation({
    mutationFn: async (cardId: number) => {
      const response = await fetch(`/api/cards/${cardId}`, {
        method: 'DELETE'
      });
      if (!response.ok) throw new Error('Failed to delete card');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards', 'game', currentGame] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete card', variant: 'destructive' });
    }
  });

  // Get unique values for filters
  const conditions = Array.from(new Set(gameCards.map(card => card.condition).filter(Boolean))).sort();

  // Apply filters
  const filteredCards = gameCards.filter(card => {
    if (conditionFilter !== 'all' && card.condition !== conditionFilter) return false;
    if (listingFilter === 'listed' && !card.forSale) return false;
    if (listingFilter === 'unlisted' && card.forSale) return false;
    return true;
  });

  // Sort cards
  const sortedCards = [...filteredCards].sort((a, b) => {
    switch (sortBy) {
      case 'name':
        return a.cardName.localeCompare(b.cardName);
      case 'value':
        return (b.estimatedValue || 0) - (a.estimatedValue || 0);
      case 'quantity':
        return b.quantity - a.quantity;
      case 'condition':
        return a.condition.localeCompare(b.condition);
      case 'set':
        return (a.setName || '').localeCompare(b.setName || '');
      default:
        return a.cardName.localeCompare(b.cardName);
    }
  });

  // Calculate metrics
  const metrics = {
    totalCards: gameCards.reduce((sum, card) => sum + card.quantity, 0),
    totalValue: gameCards.reduce((sum, card) => sum + ((card.estimatedValue || 0) / 100) * card.quantity, 0),
    listedCards: gameCards.filter(card => card.forSale).reduce((sum, card) => sum + card.quantity, 0),
    listedValue: gameCards.filter(card => card.forSale).reduce((sum, card) => sum + (((card.salePrice || card.estimatedValue || 0) / 100) * card.quantity), 0),
    uniqueCards: gameCards.length,
    lowStockCards: gameCards.filter(card => card.quantity <= 2).length
  };

  const handleQuickToggleListing = (cardId: number, forSale: boolean) => {
    toggleListingMutation.mutate({ cardId, forSale });
  };

  const handleUpdateCard = (cardId: number, updates: Partial<UserCard>) => {
    updateCardMutation.mutate({ cardId, updates });
  };

  const handleDeleteCard = (cardId: number) => {
    deleteCardMutation.mutate(cardId);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-12">
            <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium mb-2">Authentication Required</h3>
            <p className="text-muted-foreground mb-4">Please log in to access your collection</p>
            <Button>Log In</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Native Mobile Header */}
      <div className="sticky top-0 z-50 bg-white/95 dark:bg-black/95 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-800/50 supports-[backdrop-filter]:bg-white/80 supports-[backdrop-filter]:dark:bg-black/80">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16">
            <div className="flex items-center space-x-3 sm:space-x-4">
              <Link href="/games">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="flex items-center space-x-2 -ml-2 w-auto h-10 rounded-full bg-gray-100/80 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all duration-200 active:scale-95 native-tap native-bounce"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Back to Games</span>
                  <span className="sm:hidden">Back</span>
                </Button>
              </Link>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                  {currentGame} Collection
                </h1>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 hidden sm:block">
                  {filteredCards.length} of {gameCards.length} cards
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-auto native-scroll">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">

          {/* Metrics Cards - Native Mobile Style */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 mb-6">
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-white/20 dark:border-gray-700/50 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-105 active:scale-95 touch-manipulation shadow-native">
              <div className="text-center">
                <p className="text-xs text-gray-500 dark:text-gray-400">Total Cards</p>
                <p className="text-lg font-bold text-gray-900 dark:text-white">{metrics.totalCards}</p>
              </div>
            </div>
            
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-white/20 dark:border-gray-700/50 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-105 active:scale-95 touch-manipulation shadow-native">
              <div className="text-center">
                <p className="text-xs text-gray-500 dark:text-gray-400">Total Value</p>
                <p className="text-lg font-bold text-green-600 dark:text-green-400">${metrics.totalValue.toFixed(2)}</p>
              </div>
            </div>
            
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-white/20 dark:border-gray-700/50 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-105 active:scale-95 touch-manipulation shadow-native">
              <div className="text-center">
                <p className="text-xs text-gray-500 dark:text-gray-400">Unique Cards</p>
                <p className="text-lg font-bold text-gray-900 dark:text-white">{metrics.uniqueCards}</p>
              </div>
            </div>
            
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-white/20 dark:border-gray-700/50 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-105 active:scale-95 touch-manipulation shadow-native">
              <div className="text-center">
                <p className="text-xs text-gray-500 dark:text-gray-400">Listed</p>
                <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{metrics.listedCards}</p>
              </div>
            </div>
            
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-white/20 dark:border-gray-700/50 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-105 active:scale-95 touch-manipulation shadow-native">
              <div className="text-center">
                <p className="text-xs text-gray-500 dark:text-gray-400">Listed Value</p>
                <p className="text-lg font-bold text-blue-600 dark:text-blue-400">${metrics.listedValue.toFixed(2)}</p>
              </div>
            </div>
            
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-white/20 dark:border-gray-700/50 transition-all duration-300 hover:bg-white/80 dark:hover:bg-gray-800/80 hover:scale-105 active:scale-95 touch-manipulation shadow-native">
              <div className="text-center">
                <p className="text-xs text-gray-500 dark:text-gray-400">Low Stock</p>
                <p className="text-lg font-bold text-red-600 dark:text-red-400">{metrics.lowStockCards}</p>
              </div>
            </div>
          </div>

          {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg mb-6">
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Condition</label>
            <select 
              value={conditionFilter} 
              onChange={(e) => setConditionFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Conditions</option>
              {conditions.map(condition => (
                <option key={condition} value={condition}>
                  {condition} ({gameCards.filter(card => card.condition === condition).length})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Listing Status</label>
            <select 
              value={listingFilter} 
              onChange={(e) => setListingFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Cards</option>
              <option value="listed">Listed for Sale ({gameCards.filter(card => card.forSale).length})</option>
              <option value="unlisted">Not Listed ({gameCards.filter(card => !card.forSale).length})</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Sort By</label>
            <select 
              value={sortBy} 
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 focus:ring-2 focus:ring-blue-500"
            >
              <option value="name">Card Name</option>
              <option value="value">Highest Value</option>
              <option value="quantity">Most Quantity</option>
              <option value="condition">Condition</option>
              <option value="set">Set Name</option>
            </select>
          </div>

          <div className="flex items-end">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => {
                setSortBy('name');
                setConditionFilter('all');
                setListingFilter('all');
              }}
              className="text-xs w-full"
            >
              Reset Filters
            </Button>
          </div>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <div className="text-sm text-gray-500">Loading {currentGame} cards...</div>
            </div>
          </div>
        ) : filteredCards.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              {gameCards.length === 0 ? (
                <>
                  <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">No {currentGame} cards yet</h3>
                  <p className="text-gray-500 dark:text-gray-400">
                    Scan some {currentGame} cards to get started.
                  </p>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">No cards match filters</h3>
                  <p className="text-gray-500 dark:text-gray-400">
                    Try adjusting your filter criteria to see more cards.
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {sortedCards.map((card) => (
              <HorizontalCardRow
                key={card.id}
                card={card}
                onToggleListing={handleQuickToggleListing}
                onUpdateCard={handleUpdateCard}
                onDeleteCard={handleDeleteCard}
              />
            ))}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

export default GameCollection;
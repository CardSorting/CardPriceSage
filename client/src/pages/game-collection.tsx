import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { parseGameSlug } from '@shared/utils';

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
  Trash2,
  RefreshCw,
  Camera,
  BarChart3
} from 'lucide-react';

interface UserCard {
  id: number;
  userId: string;
  cardName: string;
  setName: string | null;
  cardNumber: string | null;
  game: string;
  condition: string;
  quantity: number;
  estimatedValue: number | null;
  forSale: boolean;
  salePrice: number | null;
  personalNotes: string | null;
  cardImage: string | null;
  rarity: string | null;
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
  'Digimon',
  'Accessories'
];

// Form schema for card editing
const cardEditSchema = z.object({
  cardName: z.string().min(1, "Card name is required"),
  setName: z.string().min(1, "Set name is required"),
  cardNumber: z.string().optional(),
  rarity: z.string().optional(),
  quantity: z.number().min(1, "Quantity must be at least 1"),
  condition: z.string().min(1, "Condition is required"),
  salePrice: z.number().min(0, "Price must be positive").optional(),
  forSale: z.boolean(),
  personalNotes: z.string().optional(),
});

type CardEditForm = z.infer<typeof cardEditSchema>;

// Expandable Card Management Component
function HorizontalCardRow({ card, onToggleListing, onUpdateCard, onDeleteCard, isDeleting }: {
  card: UserCard;
  onToggleListing: (cardId: number, forSale: boolean) => void;
  onUpdateCard: (cardId: number, updates: Partial<UserCard>) => void;
  onDeleteCard: (cardId: number) => void;
  isDeleting?: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const { toast } = useToast();

  const form = useForm<CardEditForm>({
    resolver: zodResolver(cardEditSchema),
    defaultValues: {
      cardName: card.cardName,
      setName: card.setName || '',
      cardNumber: card.cardNumber || '',
      rarity: card.rarity || '',
      quantity: card.quantity,
      condition: card.condition,
      salePrice: card.salePrice ? card.salePrice / 100 : (card.estimatedValue ? card.estimatedValue / 100 : undefined),
      forSale: card.forSale,
      personalNotes: card.personalNotes || '',
    },
  });

  const onSubmit = (data: CardEditForm) => {
    const updates: Partial<UserCard> = {
      cardName: data.cardName,
      setName: data.setName,
      cardNumber: data.cardNumber || null,
      rarity: data.rarity || null,
      quantity: data.quantity,
      condition: data.condition,
      forSale: data.forSale,
      salePrice: data.salePrice ? Math.round(data.salePrice * 100) : null,
      personalNotes: data.personalNotes || null,
    };
    
    onUpdateCard(card.id, updates);
    setIsEditing(false);
  };

  return (
    <div className="relative p-4 sm:p-6">
      {/* Main Card Display */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4 flex-1">
          {/* Card Image Placeholder */}
          <div className="w-12 h-16 sm:w-16 sm:h-20 bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 rounded-lg flex items-center justify-center border border-gray-200/50 dark:border-gray-700/50 shadow-sm">
            {card.cardImage ? (
              <img 
                src={`/api/cards/${card.id}/image`} 
                alt={card.cardName}
                className="w-full h-full object-cover rounded-lg"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  e.currentTarget.nextElementSibling?.classList.remove('hidden');
                }}
              />
            ) : null}
            <Package className="h-6 w-6 text-gray-400" />
          </div>

          {/* Card Details */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white truncate">
                  {card.cardName}
                </h3>
                <div className="flex items-center space-x-2 mt-1">
                  {card.setName && (
                    <Badge variant="outline" className="text-xs bg-gray-50/80 dark:bg-gray-800/80">
                      {card.setName}
                    </Badge>
                  )}
                  <Badge 
                    variant={card.condition === 'Mint' ? 'default' : 'outline'}
                    className="text-xs"
                  >
                    {card.condition}
                  </Badge>
                </div>
              </div>

              {/* Value & Quantity */}
              <div className="text-right ml-4">
                <div className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                  ${card.estimatedValue ? (card.estimatedValue / 100).toFixed(2) : '0.00'}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  Qty: {card.quantity}
                </div>
              </div>
            </div>

            {/* Status Indicators */}
            <div className="flex items-center space-x-2 mt-2">
              {card.forSale && (
                <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 text-xs">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Listed
                </Badge>
              )}
              {card.quantity <= 2 && (
                <Badge variant="outline" className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300 text-xs">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  Low Stock
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2 ml-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Expanded Details */}
      <Collapsible open={isExpanded}>
        <CollapsibleContent className="mt-4 pt-4 border-t border-gray-200/50 dark:border-gray-700/50">
          {isEditing ? (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="cardName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Card Name</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="setName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Set Name</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="cardNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Card Number</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="e.g., 065/202" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="rarity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Rarity</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="e.g., Common, Rare" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="quantity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quantity</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} onChange={e => field.onChange(parseInt(e.target.value))} />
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
                            <SelectItem value="Mint">Mint</SelectItem>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="forSale"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <FormLabel>List for Sale</FormLabel>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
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
                        <Textarea {...field} rows={3} />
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
                    onClick={() => setIsEditing(false)}
                  >
                    <X className="h-4 w-4 mr-2" />
                    Cancel
                  </Button>
                </div>
              </form>
            </Form>
          ) : (
            <div className="space-y-4">
              {/* Quick Actions */}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  className="bg-white/50 dark:bg-gray-800/50"
                >
                  <Edit className="h-4 w-4 mr-2" />
                  Edit
                </Button>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onToggleListing(card.id, !card.forSale)}
                  className={card.forSale ? 
                    "bg-red-50 text-red-700 border-red-200 hover:bg-red-100" : 
                    "bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
                  }
                >
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  {card.forSale ? 'Remove from Sale' : 'List for Sale'}
                </Button>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onDeleteCard(card.id)}
                  disabled={isDeleting}
                  className="bg-red-50 text-red-700 border-red-200 hover:bg-red-100 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {isDeleting ? 'Deleting...' : 'Delete'}
                </Button>
              </div>

              {/* Card Notes */}
              {card.personalNotes && (
                <div className="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-1">Notes</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300">{card.personalNotes}</p>
                </div>
              )}
            </div>
          )}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

function GameCollection() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [location, navigate] = useLocation();
  const queryClient = useQueryClient();

  // Extract game from URL using clean slug parsing
  const getGameFromUrl = (): string => {
    const pathSegments = location.split('/');
    const gameSlug = pathSegments[2]; // /game/OnePiece
    if (!gameSlug) return 'Pokemon';
    
    // Parse the clean slug back to game name
    const gameName = parseGameSlug(gameSlug);
    
    return VALID_GAMES.includes(gameName) ? gameName : 'Pokemon';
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
      const timestamp = Date.now();
      const response = await fetch(`/api/cards?game=${encodeURIComponent(currentGame)}&_t=${timestamp}`, {
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch cards');
      const allCards = await response.json();
      return allCards.filter((card: UserCard) => card.game === currentGame);
    },
    enabled: isAuthenticated,
    staleTime: 0, // Always refetch
    cacheTime: 0  // Don't cache results
  });

  // Calculate metrics for this game
  const metrics = {
    totalCards: gameCards.reduce((sum, card) => sum + card.quantity, 0),
    totalValue: gameCards.reduce((sum, card) => sum + (card.estimatedValue || 0) * card.quantity, 0) / 100,
    uniqueCards: gameCards.length,
    listedCards: gameCards.filter(card => card.forSale).length,
    listedValue: gameCards.filter(card => card.forSale).reduce((sum, card) => sum + (card.salePrice || card.estimatedValue || 0) * card.quantity, 0) / 100,
    lowStockCards: gameCards.filter(card => card.quantity <= 2).length
  };

  // Get unique values for filters
  const conditions = Array.from(new Set(gameCards.map(card => card.condition).filter(Boolean))).sort();

  // Filter and sort cards
  const filteredCards = gameCards.filter(card => {
    if (conditionFilter !== 'all' && card.condition !== conditionFilter) return false;
    if (listingFilter === 'listed' && !card.forSale) return false;
    if (listingFilter === 'unlisted' && card.forSale) return false;
    return true;
  });

  const sortedCards = [...filteredCards].sort((a, b) => {
    switch (sortBy) {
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

  // Mutations and handlers would go here...
  const toggleListingMutation = useMutation({
    mutationFn: async ({ cardId, forSale }: { cardId: number; forSale: boolean }) => {
      const card = gameCards.find(c => c.id === cardId);
      const updateData: any = { forSale };
      
      if (forSale && card && !card.salePrice) {
        updateData.salePrice = card.estimatedValue || 0;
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
    }
  });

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
    }
  });

  const deleteCardMutation = useMutation({
    mutationFn: async (cardId: number) => {
      const response = await fetch(`/api/cards/${cardId}`, {
        method: 'DELETE',
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to delete card');
      return response.json();
    },
    onSuccess: () => {
      // Force immediate refetch by removing all cached data
      queryClient.removeQueries({ queryKey: ['/api/cards'] });
      queryClient.removeQueries({ queryKey: ['/api/marketplace'] });
      queryClient.removeQueries({ queryKey: ['/api/cart'] });
      
      // Invalidate to trigger fresh fetch
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      queryClient.invalidateQueries({ queryKey: ['/api/marketplace'] });
      
      // Force immediate refetch of current game cards
      queryClient.refetchQueries({ queryKey: ['/api/cards', 'game', currentGame] });
      
      toast({ 
        title: 'Success', 
        description: 'Card deleted successfully',
        duration: 2000
      });
    },
    onError: () => {
      toast({ 
        title: 'Error', 
        description: 'Failed to delete card', 
        variant: 'destructive',
        duration: 3000 
      });
    }
  });

  const handleQuickToggleListing = (cardId: number, forSale: boolean) => {
    toggleListingMutation.mutate({ cardId, forSale });
  };

  const handleUpdateCard = (cardId: number, updates: Partial<UserCard>) => {
    updateCardMutation.mutate({ cardId, updates });
  };

  const handleDeleteCard = (cardId: number) => {
    // Prevent multiple deletion attempts
    if (deleteCardMutation.isPending) {
      return;
    }
    
    if (confirm('Are you sure you want to delete this card? This action cannot be undone.')) {
      deleteCardMutation.mutate(cardId);
    }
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
              <Link href="/manage/games">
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

          {/* Enhanced Filtering System - Linear/Stripe Inspired */}
          <div className="relative overflow-hidden bg-gradient-to-br from-white via-gray-50/50 to-blue-50/30 dark:from-gray-900 dark:via-gray-800/50 dark:to-blue-950/20 rounded-2xl sm:rounded-3xl p-4 sm:p-6 mb-6 border border-gray-200/50 dark:border-gray-800/50 shadow-lg shadow-black/5 dark:shadow-black/20">
            {/* Premium Glass Overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-gray-50/30 dark:to-gray-800/30 opacity-60"></div>
            
            <div className="relative">
              {/* Filter Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-xl">
                    <Filter className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Smart Filtering</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Showing {filteredCards.length} of {gameCards.length} cards</p>
                  </div>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => {
                    setSortBy('name');
                    setConditionFilter('all');
                    setListingFilter('all');
                  }}
                  className="text-xs bg-gray-100/80 dark:bg-gray-800/80 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full px-4 py-2 transition-all duration-200 active:scale-95 native-tap"
                >
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Reset
                </Button>
              </div>

              {/* Filter Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                {/* Condition Filter */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">Condition</label>
                  <div className="relative">
                    <select 
                      value={conditionFilter} 
                      onChange={(e) => setConditionFilter(e.target.value)}
                      className="w-full appearance-none px-4 py-3 text-sm bg-white/80 dark:bg-gray-800/80 border border-gray-200/50 dark:border-gray-700/50 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200 backdrop-blur-sm native-tap"
                    >
                      <option value="all">All Conditions</option>
                      {conditions.map(condition => (
                        <option key={condition} value={condition}>
                          {condition} ({gameCards.filter(card => card.condition === condition).length})
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                  </div>
                </div>

                {/* Listing Status Filter */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">Status</label>
                  <div className="relative">
                    <select 
                      value={listingFilter} 
                      onChange={(e) => setListingFilter(e.target.value)}
                      className="w-full appearance-none px-4 py-3 text-sm bg-white/80 dark:bg-gray-800/80 border border-gray-200/50 dark:border-gray-700/50 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200 backdrop-blur-sm native-tap"
                    >
                      <option value="all">All Cards</option>
                      <option value="listed">Listed for Sale ({gameCards.filter(card => card.forSale).length})</option>
                      <option value="unlisted">Not Listed ({gameCards.filter(card => !card.forSale).length})</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                  </div>
                </div>

                {/* Sort Filter */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">Sort By</label>
                  <div className="relative">
                    <select 
                      value={sortBy} 
                      onChange={(e) => setSortBy(e.target.value)}
                      className="w-full appearance-none px-4 py-3 text-sm bg-white/80 dark:bg-gray-800/80 border border-gray-200/50 dark:border-gray-700/50 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200 backdrop-blur-sm native-tap"
                    >
                      <option value="name">Card Name A-Z</option>
                      <option value="value">Highest Value</option>
                      <option value="quantity">Most Quantity</option>
                      <option value="condition">By Condition</option>
                      <option value="set">By Set Name</option>
                    </select>
                    <SortAsc className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Quick Filter Tags */}
              <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-gray-200/50 dark:border-gray-700/50">
                <span className="text-xs text-gray-500 dark:text-gray-400 self-center">Quick filters:</span>
                {[
                  { label: 'High Value', action: () => setSortBy('value'), active: sortBy === 'value' },
                  { label: 'For Sale', action: () => setListingFilter('listed'), active: listingFilter === 'listed' },
                  { label: 'Low Stock', action: () => {}, active: false }
                ].map((filter, index) => (
                  <button
                    key={index}
                    onClick={filter.action}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all duration-200 active:scale-95 native-tap ${
                      filter.active 
                        ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800' 
                        : 'bg-gray-100/80 dark:bg-gray-800/80 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Enhanced Loading State - Apple Inspired */}
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="text-center">
                <div className="relative">
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-gray-200 dark:border-gray-700 border-t-blue-600 mx-auto mb-4"></div>
                  <div className="absolute inset-0 rounded-full bg-gradient-to-r from-blue-500/20 to-purple-500/20 animate-pulse"></div>
                </div>
                <div className="text-sm font-medium text-gray-900 dark:text-white mb-1">Loading {currentGame} collection</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Analyzing your cards...</div>
              </div>
            </div>
          ) : filteredCards.length === 0 ? (
            <div className="relative overflow-hidden bg-gradient-to-br from-white via-gray-50/50 to-blue-50/30 dark:from-gray-900 dark:via-gray-800/50 dark:to-blue-950/20 rounded-2xl sm:rounded-3xl p-8 sm:p-12 border border-gray-200/50 dark:border-gray-800/50 shadow-lg shadow-black/5 dark:shadow-black/20">
              <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-gray-50/30 dark:to-gray-800/30 opacity-60"></div>
              <div className="relative text-center">
                {gameCards.length === 0 ? (
                  <>
                    <div className="p-4 bg-blue-100 dark:bg-blue-900/30 rounded-2xl w-fit mx-auto mb-6">
                      <Package className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3">Start Your {currentGame} Collection</h3>
                    <p className="text-gray-600 dark:text-gray-300 mb-6 max-w-md mx-auto">
                      Begin building your collection by scanning {currentGame} cards. Our AI will automatically identify and value each card.
                    </p>
                    <Button className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-6 py-3 rounded-xl font-semibold transition-all duration-200 active:scale-95 native-tap">
                      <Camera className="h-4 w-4 mr-2" />
                      Scan First Card
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="p-4 bg-orange-100 dark:bg-orange-900/30 rounded-2xl w-fit mx-auto mb-6">
                      <AlertTriangle className="h-8 w-8 text-orange-600 dark:text-orange-400" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3">No Cards Match Your Filters</h3>
                    <p className="text-gray-600 dark:text-gray-300 mb-6 max-w-md mx-auto">
                      Try adjusting your filter criteria or reset all filters to see your complete {currentGame} collection.
                    </p>
                    <Button 
                      variant="outline"
                      onClick={() => {
                        setSortBy('name');
                        setConditionFilter('all');
                        setListingFilter('all');
                      }}
                      className="bg-white/80 dark:bg-gray-800/80 border-gray-200/50 dark:border-gray-700/50 px-6 py-3 rounded-xl font-semibold transition-all duration-200 active:scale-95 native-tap"
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Reset All Filters
                    </Button>
                  </>
                )}
              </div>
            </div>
          ) : (
            /* Enhanced Card Grid - Stripe/Linear Inspired */
            <div className="space-y-4">
              {/* Collection Summary Bar */}
              <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/20 dark:to-purple-950/20 rounded-xl border border-blue-200/50 dark:border-blue-800/50">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                    <BarChart3 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Collection Insights</h4>
                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      {filteredCards.length} cards • ${filteredCards.reduce((sum, card) => sum + (card.estimatedValue || 0), 0) / 100} total value
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge variant="outline" className="bg-white/50 dark:bg-gray-800/50">
                    {filteredCards.filter(card => card.forSale).length} listed
                  </Badge>
                  <Badge variant="outline" className="bg-white/50 dark:bg-gray-800/50">
                    {filteredCards.filter(card => card.quantity <= 2).length} low stock
                  </Badge>
                </div>
              </div>

              {/* Enhanced Card List */}
              <div className="space-y-3">
                {sortedCards.map((card, index) => (
                  <div
                    key={card.id}
                    className="group relative overflow-hidden bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm rounded-xl border border-gray-200/50 dark:border-gray-800/50 hover:border-gray-300 dark:hover:border-gray-700 transition-all duration-300 hover:shadow-lg hover:shadow-black/5 dark:hover:shadow-black/20 hover:-translate-y-0.5 native-tap"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    {/* Gradient Overlay for Premium Feel */}
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-gray-50/30 dark:to-gray-800/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                    
                    <HorizontalCardRow
                      card={card}
                      onToggleListing={handleQuickToggleListing}
                      onUpdateCard={handleUpdateCard}
                      onDeleteCard={handleDeleteCard}
                      isDeleting={deleteCardMutation.isPending}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default GameCollection;
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Link } from 'wouter';
import { createGameSlug } from '@shared/utils';

// UI Components
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

// Icons
import { 
  Package, 
  ShoppingCart, 
  ArrowRight,
  TrendingUp,
  Search,
  Filter,
  Star,
  DollarSign,
  BarChart3,
  Clock,
  ChevronRight,
  Menu,
  Settings,
  AlertTriangle,
  ChevronDown,
  Grid3X3,
  ArrowLeft,
  Home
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
  createdAt: string;
  updatedAt: string;
}

interface GameStats {
  game: string;
  totalCards: number;
  totalValue: number;
  listedCards: number;
  listedValue: number;
  topCard: { name: string; value: number } | null;
  lowStockCards: number;
  averageValue: number;
  trend: 'up' | 'down' | 'stable';
}

export default function GamesOverview() {
  const { isAuthenticated, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'value' | 'cards' | 'listed'>('value');

  // Fetch all user cards
  const { data: userCards = [], isLoading } = useQuery<UserCard[]>({
    queryKey: ['/api/cards'],
    enabled: isAuthenticated
  });

  // Process cards into game statistics
  const gameStats: GameStats[] = (() => {
    const sortedCards = userCards.filter(card => card.game && card.game !== '' && card.game !== 'Unknown');
    const gameGroups = sortedCards.reduce((groups, card) => {
      const game = card.game;
      if (!groups[game]) groups[game] = [];
      groups[game].push(card);
      return groups;
    }, {} as Record<string, UserCard[]>);

    let stats = Object.entries(gameGroups).map(([game, cards]) => {
      const totalCards = cards.reduce((sum, card) => sum + card.quantity, 0);
      const totalValue = cards.reduce((sum, card) => sum + ((card.estimatedValue || 0) / 100) * card.quantity, 0);
      const listedCards = cards.filter(card => card.forSale);
      const listedValue = listedCards.reduce((sum, card) => sum + (((card.salePrice || card.estimatedValue || 0) / 100) * card.quantity), 0);
      const lowStockCards = cards.filter(card => card.quantity <= 2).length;
      
      // Find highest value card
      const topCard = cards.reduce((highest, card) => {
        const cardValue = (card.estimatedValue || 0) / 100;
        return cardValue > (highest?.value || 0) ? { name: card.cardName, value: cardValue } : highest;
      }, null as { name: string; value: number } | null);

      return {
        game,
        totalCards,
        totalValue,
        listedCards: listedCards.length,
        listedValue,
        topCard,
        lowStockCards,
        averageValue: totalCards > 0 ? totalValue / totalCards : 0,
        trend: 'stable' as const
      };
    });

    // Filter by search query
    if (searchQuery) {
      stats = stats.filter(stat => 
        stat.game.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Sort the results
    switch (sortBy) {
      case 'cards':
        return stats.sort((a, b) => b.totalCards - a.totalCards);
      case 'listed':
        return stats.sort((a, b) => b.listedCards - a.listedCards);
      default:
        return stats.sort((a, b) => b.totalValue - a.totalValue);
    }
  })();

  // Calculate overall metrics
  const overallMetrics = {
    totalGames: gameStats.length,
    totalCards: gameStats.reduce((sum, game) => sum + game.totalCards, 0),
    totalValue: gameStats.reduce((sum, game) => sum + game.totalValue, 0),
    totalListed: gameStats.reduce((sum, game) => sum + game.listedCards, 0),
    totalListedValue: gameStats.reduce((sum, game) => sum + game.listedValue, 0)
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-12">
            <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium mb-2">Authentication Required</h3>
            <p className="text-muted-foreground mb-4">Please log in to access your game collection</p>
            <Button>Log In</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600">Loading game collections...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Games Overview Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Package className="h-5 w-5 text-blue-600" />
            <span className="text-sm text-gray-600">
              {overallMetrics.totalGames} game{overallMetrics.totalGames !== 1 ? 's' : ''} • {overallMetrics.totalCards} cards
            </span>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          {user?.storeName && (
            <Link href={`/seller/${user.storeName}-${user.id}`}>
              <Button
                variant="default"
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                <Package className="h-4 w-4 mr-2" />
                View My Store
                <ArrowRight className="h-3 w-3 ml-1" />
              </Button>
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSortBy(sortBy === "value" ? "cards" : sortBy === "cards" ? "listed" : "value")}
          >
            <BarChart3 className="h-4 w-4 mr-2" />
            Sort by {sortBy === "value" ? "Value" : sortBy === "cards" ? "Cards" : "Listed"}
          </Button>
        </div>
      </div>

      {/* Overall Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Games</p>
                <p className="text-2xl font-bold text-blue-600">{overallMetrics.totalGames}</p>
              </div>
              <Package className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Cards</p>
                <p className="text-2xl font-bold text-purple-600">{overallMetrics.totalCards}</p>
              </div>
              <Grid3X3 className="h-8 w-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Value</p>
                <p className="text-2xl font-bold text-green-600">${overallMetrics.totalValue.toFixed(2)}</p>
              </div>
              <DollarSign className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Listed for Sale</p>
                <p className="text-2xl font-bold text-orange-600">{overallMetrics.totalListed}</p>
              </div>
              <ShoppingCart className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filter */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search games..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Games Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {gameStats.length > 0 ? (
          gameStats.map((game) => (
            <Card key={game.game} className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">{game.game}</h3>
                  <Link href={`/game/${createGameSlug(game.game)}`}>
                    <Button variant="ghost" size="sm">
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
                
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Total Cards</span>
                    <span className="font-semibold">{game.totalCards}</span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Total Value</span>
                    <span className="font-semibold text-green-600">${game.totalValue.toFixed(2)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Listed for Sale</span>
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold">{game.listedCards}</span>
                      {game.listedCards > 0 && (
                        <Badge variant="secondary" className="text-xs">
                          ${game.listedValue.toFixed(2)}
                        </Badge>
                      )}
                    </div>
                  </div>
                  
                  {game.topCard && (
                    <div className="pt-2 border-t border-gray-200">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Top Card</span>
                        <div className="text-right">
                          <p className="text-xs font-medium text-gray-900 truncate max-w-32">
                            {game.topCard.name}
                          </p>
                          <p className="text-xs text-green-600">${game.topCard.value.toFixed(2)}</p>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  {game.lowStockCards > 0 && (
                    <div className="flex items-center space-x-2 text-amber-600">
                      <AlertTriangle className="h-4 w-4" />
                      <span className="text-sm">{game.lowStockCards} low stock cards</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <div className="col-span-full">
            <Card>
              <CardContent className="p-12 text-center">
                <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">No games found</h3>
                <p className="text-gray-600 mb-4">
                  {searchQuery 
                    ? "Try adjusting your search to find games."
                    : "Start by adding cards to your collection."
                  }
                </p>
                <Link href="/scanner">
                  <Button>
                    <Package className="h-4 w-4 mr-2" />
                    Add Cards
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
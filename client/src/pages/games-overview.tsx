import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { Link } from 'wouter';

// UI Components
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

// Icons
import { 
  Package, 
  ShoppingCart, 
  ArrowRight,
  TrendingUp,
  Eye,
  Grid3X3,
  List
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
  uniqueCards: number;
  totalValue: number;
  listedCards: number;
  listedValue: number;
  lowStockCards: number;
  topCard?: {
    name: string;
    value: number;
  };
}

function GamesOverview() {
  const { isAuthenticated } = useAuth();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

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

    return Object.entries(gameGroups).map(([game, cards]) => {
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
        uniqueCards: cards.length,
        totalValue,
        listedCards: listedCards.reduce((sum, card) => sum + card.quantity, 0),
        listedValue,
        lowStockCards,
        topCard: topCard || undefined
      };
    }).sort((a, b) => b.totalValue - a.totalValue); // Sort by total value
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

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              Game Collections
            </h1>
            <p className="text-sm text-gray-500">
              {overallMetrics.totalGames} games • {overallMetrics.totalCards} total cards
            </p>
          </div>
          <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} />
        </div>

        {/* Overall Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
          <Card>
            <div className="p-4">
              <div className="text-center">
                <p className="text-xs text-gray-500">Total Games</p>
                <p className="text-lg font-bold">{overallMetrics.totalGames}</p>
              </div>
            </div>
          </Card>
          
          <Card>
            <div className="p-4">
              <div className="text-center">
                <p className="text-xs text-gray-500">Total Cards</p>
                <p className="text-lg font-bold">{overallMetrics.totalCards}</p>
              </div>
            </div>
          </Card>
          
          <Card>
            <div className="p-4">
              <div className="text-center">
                <p className="text-xs text-gray-500">Total Value</p>
                <p className="text-lg font-bold text-green-600">${overallMetrics.totalValue.toFixed(2)}</p>
              </div>
            </div>
          </Card>
          
          <Card>
            <div className="p-4">
              <div className="text-center">
                <p className="text-xs text-gray-500">Listed Cards</p>
                <p className="text-lg font-bold text-blue-600">{overallMetrics.totalListed}</p>
              </div>
            </div>
          </Card>
          
          <Card>
            <div className="p-4">
              <div className="text-center">
                <p className="text-xs text-gray-500">Listed Value</p>
                <p className="text-lg font-bold text-blue-600">${overallMetrics.totalListedValue.toFixed(2)}</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <div className="text-sm text-gray-500">Loading game collections...</div>
            </div>
          </div>
        ) : gameStats.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">No game collections yet</h3>
              <p className="text-gray-500 dark:text-gray-400">
                Start scanning cards to build your game collections.
              </p>
            </CardContent>
          </Card>
        ) : (
          <GameStatsGrid gameStats={gameStats} viewMode={viewMode} />
        )}
      </div>
    </div>
  );
}

// Helper Components
function ViewModeToggle({ viewMode, setViewMode }: {
  viewMode: 'grid' | 'list';
  setViewMode: (mode: 'grid' | 'list') => void;
}) {
  return (
    <div className="flex items-center space-x-1 bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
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
  );
}

function GameStatsGrid({ gameStats, viewMode }: {
  gameStats: GameStats[];
  viewMode: 'grid' | 'list';
}) {
  return (
    <div className={`
      ${viewMode === 'grid' 
        ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6' 
        : 'space-y-4'
      }
    `}>
      {gameStats.map((game) => (
        <Link key={game.game} href={`/game/${encodeURIComponent(game.game)}`}>
          <Card className="overflow-hidden hover:shadow-lg transition-all duration-200 cursor-pointer group">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-semibold">{game.game}</CardTitle>
                <ArrowRight className="h-5 w-5 text-gray-400 group-hover:text-blue-600 transition-colors" />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {viewMode === 'grid' ? (
                <>
                  {/* Key Metrics */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-blue-600">{game.totalCards}</p>
                      <p className="text-xs text-gray-500">Total Cards</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-green-600">${game.totalValue.toFixed(0)}</p>
                      <p className="text-xs text-gray-500">Total Value</p>
                    </div>
                  </div>

                  {/* Additional Stats */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Unique Cards:</span>
                      <span className="font-medium">{game.uniqueCards}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Listed:</span>
                      <span className="font-medium">{game.listedCards}</span>
                    </div>
                    {game.topCard && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-500">Top Card:</span>
                        <span className="font-medium text-green-600">${game.topCard.value.toFixed(2)}</span>
                      </div>
                    )}
                  </div>

                  {/* Status Badges */}
                  <div className="flex items-center space-x-2">
                    {game.listedCards > 0 && (
                      <Badge variant="default" className="text-xs">
                        <ShoppingCart className="h-3 w-3 mr-1" />
                        {game.listedCards} Listed
                      </Badge>
                    )}
                    {game.lowStockCards > 0 && (
                      <Badge variant="destructive" className="text-xs">
                        {game.lowStockCards} Low Stock
                      </Badge>
                    )}
                    {game.totalValue > 100 && (
                      <Badge variant="secondary" className="text-xs">
                        <TrendingUp className="h-3 w-3 mr-1" />
                        High Value
                      </Badge>
                    )}
                  </div>
                </>
              ) : (
                // List View
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-4 text-sm">
                      <span><strong>{game.totalCards}</strong> cards</span>
                      <span><strong>{game.uniqueCards}</strong> unique</span>
                      <span><strong>{game.listedCards}</strong> listed</span>
                    </div>
                    {game.topCard && (
                      <p className="text-xs text-gray-500">
                        Top: {game.topCard.name} (${game.topCard.value.toFixed(2)})
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-green-600">${game.totalValue.toFixed(2)}</p>
                    <p className="text-xs text-gray-500">Total Value</p>
                  </div>
                </div>
              )}

              {/* View Collection Button */}
              <Button variant="outline" size="sm" className="w-full group-hover:bg-blue-50 group-hover:border-blue-200">
                <Eye className="h-4 w-4 mr-2" />
                View Collection
              </Button>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}

export default GamesOverview;
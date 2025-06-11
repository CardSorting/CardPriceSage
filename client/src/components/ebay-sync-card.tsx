import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { queryClient } from '@/lib/queryClient';
import { 
  ExternalLink, 
  RefreshCw, 
  DollarSign, 
  Package,
  CheckCircle,
  AlertCircle,
  Clock
} from 'lucide-react';

interface UserCard {
  id: number;
  cardName: string;
  setName: string | null;
  game: string;
  condition: string;
  quantity: number;
  salePrice: number | null;
  forSale: boolean;
  ebayListingId: string | null;
  ebayListingUrl: string | null;
  ebayPrice: number | null;
  ebayQuantity: number | null;
  ebayStatus: string | null;
  ebayLastSync: string | null;
  ebayAutoSync: boolean;
  ebayError: string | null;
  cardImage: string | null;
}

interface EbaySyncCardProps {
  card: UserCard;
  ebayConnected: boolean;
}

export default function EbaySyncCard({ card, ebayConnected }: EbaySyncCardProps) {
  const { toast } = useToast();
  const [isExpanded, setIsExpanded] = useState(false);

  // Sync individual card mutation
  const syncCardMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/ebay/sync-card/${card.id}`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      queryClient.invalidateQueries({ queryKey: ['/api/ebay/sync-logs'] });
      toast({
        title: 'Sync Successful',
        description: data.message,
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Sync Failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const getSyncStatus = () => {
    if (!card.forSale) {
      return { label: 'Not Listed', color: 'gray', icon: Package };
    }
    if (!ebayConnected) {
      return { label: 'eBay Not Connected', color: 'yellow', icon: AlertCircle };
    }
    if (card.ebayError) {
      return { label: 'Sync Error', color: 'red', icon: AlertCircle };
    }
    if (card.ebayListingId) {
      return { label: 'Synced', color: 'green', icon: CheckCircle };
    }
    return { label: 'Ready to Sync', color: 'blue', icon: Clock };
  };

  const status = getSyncStatus();
  const StatusIcon = status.icon;

  const formatPrice = (price: number | null) => {
    if (!price) return 'N/A';
    return `$${(price / 100).toFixed(2)}`;
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleString();
  };

  const getBadgeVariant = (color: string) => {
    switch (color) {
      case 'green': return 'default';
      case 'red': return 'destructive';
      case 'yellow': return 'secondary';
      default: return 'outline';
    }
  };

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-lg font-semibold truncate">
              {card.cardName}
            </CardTitle>
            <div className="flex items-center gap-2 mt-1 text-sm text-gray-600">
              <span>{card.setName || 'Unknown Set'}</span>
              <span>•</span>
              <span>{card.game}</span>
              <span>•</span>
              <span>{card.condition}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 ml-4">
            <Badge 
              variant={getBadgeVariant(status.color)}
              className="flex items-center gap-1"
            >
              <StatusIcon className="h-3 w-3" />
              {status.label}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Basic Card Info */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-600">Quantity:</span>
            <span className="ml-2 font-medium">{card.quantity}</span>
          </div>
          <div>
            <span className="text-gray-600">Listed for Sale:</span>
            <span className="ml-2 font-medium">{card.forSale ? 'Yes' : 'No'}</span>
          </div>
          <div>
            <span className="text-gray-600">Local Price:</span>
            <span className="ml-2 font-medium">{formatPrice(card.salePrice)}</span>
          </div>
          <div>
            <span className="text-gray-600">eBay Price:</span>
            <span className="ml-2 font-medium">{formatPrice(card.ebayPrice)}</span>
          </div>
        </div>

        {/* eBay Sync Information */}
        {card.forSale && (
          <>
            <Separator />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-sm">eBay Synchronization</h4>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsExpanded(!isExpanded)}
                >
                  {isExpanded ? 'Hide Details' : 'Show Details'}
                </Button>
              </div>

              {isExpanded && (
                <div className="space-y-3 p-3 bg-gray-50 rounded-lg">
                  <div className="grid grid-cols-1 gap-2 text-sm">
                    {card.ebayListingId && (
                      <div className="flex items-center justify-between">
                        <span className="text-gray-600">eBay Listing ID:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs bg-white px-2 py-1 rounded">
                            {card.ebayListingId}
                          </span>
                          {card.ebayListingUrl && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => window.open(card.ebayListingUrl!, '_blank')}
                              className="p-1 h-auto"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">eBay Status:</span>
                      <span className="font-medium">{card.ebayStatus || 'Not synced'}</span>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">eBay Quantity:</span>
                      <span className="font-medium">{card.ebayQuantity || 'N/A'}</span>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">Auto Sync:</span>
                      <span className="font-medium">{card.ebayAutoSync ? 'Enabled' : 'Disabled'}</span>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">Last Sync:</span>
                      <span className="font-medium text-xs">{formatDate(card.ebayLastSync)}</span>
                    </div>

                    {card.ebayError && (
                      <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
                          <div>
                            <div className="text-sm font-medium text-red-900">Sync Error</div>
                            <div className="text-xs text-red-700 mt-1">{card.ebayError}</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Action Buttons */}
        <Separator />
        <div className="flex items-center justify-between">
          <div className="text-xs text-gray-500">
            {card.forSale ? 'Ready for eBay sync' : 'List for sale to enable eBay sync'}
          </div>
          <div className="flex items-center gap-2">
            {card.forSale && ebayConnected && (
              <Button
                size="sm"
                onClick={() => syncCardMutation.mutate()}
                disabled={syncCardMutation.isPending}
                className="flex items-center gap-2"
              >
                {syncCardMutation.isPending ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                {card.ebayListingId ? 'Update on eBay' : 'Sync to eBay'}
              </Button>
            )}
            
            {card.ebayListingUrl && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(card.ebayListingUrl!, '_blank')}
                className="flex items-center gap-2"
              >
                <ExternalLink className="h-4 w-4" />
                View on eBay
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
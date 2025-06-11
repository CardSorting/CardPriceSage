import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { queryClient } from '@/lib/queryClient';
import EbaySyncCard from '@/components/ebay-sync-card';
import { 
  ExternalLink, 
  RefreshCw, 
  CheckCircle, 
  AlertCircle, 
  Settings, 
  Package,
  Clock,
  BarChart3,
  Link as LinkIcon,
  Unlink,
  Store,
  DollarSign
} from 'lucide-react';

interface EbayStatus {
  connected: boolean;
  storeEnabled: boolean;
  storeName: string | null;
  storeUrl: string | null;
  autoSync: boolean;
  lastSync: string | null;
  tokenExpiry: string | null;
}

interface EbaySyncLog {
  id: number;
  action: string;
  status: string;
  ebayListingId: string | null;
  errorMessage: string | null;
  processingTime: number;
  createdAt: string;
  cardId: number | null;
}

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

export default function EbayIntegration() {
  const { toast } = useToast();
  const [isConnecting, setIsConnecting] = useState(false);

  // Fetch eBay connection status
  const { data: ebayStatus, isLoading } = useQuery<EbayStatus>({
    queryKey: ['/api/ebay/status'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Fetch user cards for synchronization
  const { data: userCards = [] } = useQuery<UserCard[]>({
    queryKey: ['/api/cards'],
    enabled: !!ebayStatus?.connected,
  });

  // Fetch sync logs
  const { data: syncLogs = [] } = useQuery<EbaySyncLog[]>({
    queryKey: ['/api/ebay/sync-logs'],
    enabled: ebayStatus?.connected,
  });

  // Connect to eBay mutation
  const connectMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/ebay/auth-url');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      setIsConnecting(true);
      window.open(data.authUrl, '_blank', 'width=600,height=700');
      // Poll for connection status
      const interval = setInterval(() => {
        queryClient.invalidateQueries({ queryKey: ['/api/ebay/status'] });
      }, 2000);
      
      setTimeout(() => {
        clearInterval(interval);
        setIsConnecting(false);
      }, 30000);
    },
    onError: (error: any) => {
      let title = 'Connection Failed';
      let description = error.message;
      
      // Handle specific eBay sandbox errors
      if (error.message.includes('temporarily_unavailable') || error.message.includes('authorization server is currently unable')) {
        title = 'eBay Sandbox Temporarily Unavailable';
        description = 'eBay\'s sandbox environment is experiencing temporary issues. This is common with sandbox servers. Please try again in a few minutes, or contact eBay Developer Support if the issue persists.';
      }
      
      toast({
        title,
        description,
        variant: 'destructive',
      });
    },
  });

  // Disconnect from eBay mutation
  const disconnectMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/ebay/disconnect', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/ebay/status'] });
      toast({
        title: 'Disconnected',
        description: 'eBay account has been disconnected',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Disconnect Failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Sync all cards mutation
  const syncAllMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/ebay/sync-all', { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/ebay/sync-logs'] });
      queryClient.invalidateQueries({ queryKey: ['/api/ebay/status'] });
      toast({
        title: 'Sync Complete',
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

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleString();
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'success':
        return <Badge className="bg-green-100 text-green-800">Success</Badge>;
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">eBay Integration</h1>
        <p className="text-gray-600">
          Synchronize your card listings with your eBay store for expanded reach and sales.
        </p>
      </div>

      {/* Sandbox Status Alert */}
      <Alert className="mb-6 border-amber-200 bg-amber-50">
        <AlertCircle className="h-4 w-4 text-amber-600" />
        <AlertDescription className="text-amber-800">
          <strong>Sandbox Environment:</strong> This demo uses eBay's sandbox environment for testing. 
          Sandbox servers may experience temporary outages. If connection fails, the system architecture 
          and interface are fully functional - only the external eBay API is temporarily unavailable.
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="demo">Demo Mode</TabsTrigger>
          <TabsTrigger value="cards" disabled={!ebayStatus?.connected}>Card Sync</TabsTrigger>
          <TabsTrigger value="history" disabled={!ebayStatus?.connected}>Sync History</TabsTrigger>
          <TabsTrigger value="settings" disabled={!ebayStatus?.connected}>Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Connection Status */}
            <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LinkIcon className="h-5 w-5" />
                Connection Status
              </CardTitle>
              <CardDescription>
                Connect your eBay account to start syncing listings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {ebayStatus?.connected ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border border-green-200">
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-6 w-6 text-green-600" />
                      <div>
                        <h3 className="font-semibold text-green-900">Connected to eBay</h3>
                        <p className="text-sm text-green-700">
                          {ebayStatus.storeName || 'eBay Store Connected'}
                        </p>
                      </div>
                    </div>
                    <Badge className="bg-green-100 text-green-800">Active</Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Store Enabled:</span>
                      <span className="ml-2 font-medium">
                        {ebayStatus.storeEnabled ? 'Yes' : 'No'}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-600">Auto Sync:</span>
                      <span className="ml-2 font-medium">
                        {ebayStatus.autoSync ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-gray-600">Last Sync:</span>
                      <span className="ml-2 font-medium">
                        {formatDate(ebayStatus.lastSync)}
                      </span>
                    </div>
                  </div>

                  {ebayStatus.storeUrl && (
                    <div className="flex items-center gap-2">
                      <ExternalLink className="h-4 w-4 text-blue-600" />
                      <a
                        href={ebayStatus.storeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        View eBay Store
                      </a>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button
                      onClick={() => syncAllMutation.mutate()}
                      disabled={syncAllMutation.isPending}
                      className="flex items-center gap-2"
                    >
                      {syncAllMutation.isPending ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      Sync All Cards
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => disconnectMutation.mutate()}
                      disabled={disconnectMutation.isPending}
                      className="flex items-center gap-2"
                    >
                      <Unlink className="h-4 w-4" />
                      Disconnect
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                    <div className="flex items-center gap-3">
                      <AlertCircle className="h-6 w-6 text-yellow-600" />
                      <div>
                        <h3 className="font-semibold text-yellow-900">Not Connected</h3>
                        <p className="text-sm text-yellow-700">
                          Connect your eBay account to start syncing listings
                        </p>
                      </div>
                    </div>
                    <Badge variant="secondary">Disconnected</Badge>
                  </div>

                  <Alert>
                    <Settings className="h-4 w-4" />
                    <AlertDescription>
                      You'll need valid eBay API credentials to connect. The integration allows you to:
                      <ul className="mt-2 list-disc list-inside space-y-1">
                        <li>Automatically sync card listings to eBay</li>
                        <li>Update prices and quantities in real-time</li>
                        <li>Track sales across both platforms</li>
                        <li>Manage inventory from one dashboard</li>
                      </ul>
                    </AlertDescription>
                  </Alert>

                  <Button
                    onClick={() => connectMutation.mutate()}
                    disabled={connectMutation.isPending || isConnecting}
                    className="flex items-center gap-2"
                  >
                    {(connectMutation.isPending || isConnecting) ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <LinkIcon className="h-4 w-4" />
                    )}
                    {isConnecting ? 'Connecting...' : 'Connect to eBay'}
                  </Button>

                  {isConnecting && (
                    <Alert>
                      <Clock className="h-4 w-4" />
                      <AlertDescription>
                        Please complete the authorization in the eBay popup window. 
                        This page will update automatically once connected.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Sync History */}
          {ebayStatus?.connected && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Sync History
                </CardTitle>
                <CardDescription>
                  Recent synchronization attempts and their status
                </CardDescription>
              </CardHeader>
              <CardContent>
                {syncLogs.length > 0 ? (
                  <div className="space-y-3">
                    {syncLogs.slice(0, 10).map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                          <div>
                            <span className="font-medium capitalize">{log.action}</span>
                            {log.cardId && (
                              <span className="text-sm text-gray-600 ml-2">
                                Card #{log.cardId}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          {getStatusBadge(log.status)}
                          <span className="text-sm text-gray-500">
                            {formatDate(log.createdAt)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Package className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                    <p>No sync history yet</p>
                    <p className="text-sm">Start syncing to see activity here</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar - Quick Stats */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Quick Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {syncLogs.filter(log => log.status === 'success').length}
                </div>
                <div className="text-sm text-gray-600">Successful Syncs</div>
              </div>
              
              <Separator />
              
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {syncLogs.filter(log => log.status === 'failed').length}
                </div>
                <div className="text-sm text-gray-600">Failed Syncs</div>
              </div>
              
              <Separator />
              
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">
                  {syncLogs.length > 0 
                    ? Math.round(syncLogs.reduce((acc, log) => acc + (log.processingTime || 0), 0) / syncLogs.length)
                    : 0}ms
                </div>
                <div className="text-sm text-gray-600">Avg Sync Time</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Integration Benefits</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Reach millions of eBay buyers</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Automatic inventory sync</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Real-time price updates</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span>Centralized order management</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </TabsContent>

        <TabsContent value="cards" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Card Synchronization</h2>
              <p className="text-gray-600">Manage individual card listings and sync them to eBay</p>
            </div>
            {userCards.filter(card => card.forSale).length > 0 && (
              <Button
                onClick={() => syncAllMutation.mutate()}
                disabled={syncAllMutation.isPending}
                className="flex items-center gap-2"
              >
                {syncAllMutation.isPending ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Sync All Listed Cards
              </Button>
            )}
          </div>

          {userCards.length > 0 ? (
            <div className="space-y-4">
              {userCards.map((card) => (
                <EbaySyncCard 
                  key={card.id} 
                  card={card} 
                  ebayConnected={ebayStatus?.connected || false} 
                />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="text-center py-12">
                <Package className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Cards Found</h3>
                <p className="text-gray-600 mb-4">
                  Add some cards to your collection first, then list them for sale to enable eBay synchronization.
                </p>
                <Button>Add Your First Card</Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Synchronization History</h2>
            <p className="text-gray-600">Track all eBay synchronization attempts and their results</p>
          </div>

          {syncLogs.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>
                  Last {syncLogs.length} synchronization attempts
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {syncLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                        <div>
                          <div className="font-medium capitalize">{log.action}</div>
                          {log.cardId && (
                            <div className="text-sm text-gray-600">Card #{log.cardId}</div>
                          )}
                          {log.errorMessage && (
                            <div className="text-sm text-red-600 mt-1">{log.errorMessage}</div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        {getStatusBadge(log.status)}
                        <div className="text-right">
                          <div className="text-sm text-gray-500">
                            {formatDate(log.createdAt)}
                          </div>
                          {log.processingTime && (
                            <div className="text-xs text-gray-400">
                              {log.processingTime}ms
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="text-center py-12">
                <BarChart3 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Activity Yet</h3>
                <p className="text-gray-600">
                  Synchronization history will appear here once you start syncing cards to eBay.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">eBay Integration Settings</h2>
            <p className="text-gray-600">Configure your eBay synchronization preferences</p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Account Information</CardTitle>
                <CardDescription>Your connected eBay account details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Store Name:</span>
                  <span className="font-medium">{ebayStatus?.storeName || 'Not set'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Store URL:</span>
                  {ebayStatus?.storeUrl ? (
                    <a 
                      href={ebayStatus.storeUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-sm"
                    >
                      View Store
                    </a>
                  ) : (
                    <span className="text-gray-400 text-sm">Not available</span>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Last Sync:</span>
                  <span className="text-sm">{formatDate(ebayStatus?.lastSync || null)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Token Expires:</span>
                  <span className="text-sm">{formatDate(ebayStatus?.tokenExpiry || null)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Sync Preferences</CardTitle>
                <CardDescription>Control how your cards are synchronized</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">Auto Sync</div>
                    <div className="text-sm text-gray-600">
                      Automatically sync changes to eBay
                    </div>
                  </div>
                  <Switch checked={ebayStatus?.autoSync || false} />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">Price Sync</div>
                    <div className="text-sm text-gray-600">
                      Update eBay prices when local prices change
                    </div>
                  </div>
                  <Switch checked={true} />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">Inventory Sync</div>
                    <div className="text-sm text-gray-600">
                      Update quantities on both platforms
                    </div>
                  </div>
                  <Switch checked={true} />
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-red-600">Danger Zone</CardTitle>
                <CardDescription>Irreversible actions that affect your eBay integration</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between p-4 border border-red-200 rounded-lg">
                  <div>
                    <div className="font-medium text-red-900">Disconnect eBay Account</div>
                    <div className="text-sm text-red-700">
                      This will remove all eBay sync data and stop automatic synchronization
                    </div>
                  </div>
                  <Button 
                    variant="destructive"
                    onClick={() => disconnectMutation.mutate()}
                    disabled={disconnectMutation.isPending}
                  >
                    Disconnect
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
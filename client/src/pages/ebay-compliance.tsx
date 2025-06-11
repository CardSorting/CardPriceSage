import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, CheckCircle, Clock, XCircle, Settings, Shield } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { queryClient } from '@/lib/queryClient';

interface EbayDeletionNotification {
  id: number;
  notificationId: string;
  ebayUserId: string;
  ebayUsername: string;
  eventDate: string;
  publishDate: string;
  publishAttemptCount: number;
  processed: boolean;
  processedAt: string | null;
  deletedUserId: string | null;
  processingError: string | null;
  createdAt: string;
}

interface EbayWebhookConfig {
  id: number;
  appId: string;
  endpointUrl: string;
  alertEmail: string;
  isActive: boolean;
  subscriptionStatus: string;
  lastChallengeAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function EbayCompliance() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [configForm, setConfigForm] = useState({
    appId: 'WilliamC-PlayMore-PRD-f47259a7e-e4c9015a',
    endpointUrl: '',
    verificationToken: '',
    alertEmail: ''
  });

  // Fetch deletion notifications
  const { data: notifications = [], isLoading: notificationsLoading } = useQuery<EbayDeletionNotification[]>({
    queryKey: ['/api/ebay/deletion-notifications'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Configure webhook mutation
  const configureWebhookMutation = useMutation({
    mutationFn: async (config: typeof configForm) => {
      const response = await fetch('/api/ebay/webhook/configure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/ebay/deletion-notifications'] });
      toast({
        title: 'Webhook Configured',
        description: 'eBay webhook configuration has been saved successfully',
      });
      setConfigForm({ appId: '', endpointUrl: '', verificationToken: '', alertEmail: '' });
    },
    onError: (error: any) => {
      toast({
        title: 'Configuration Failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-green-100 text-green-800"><CheckCircle className="w-3 h-3 mr-1" />Active</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      case 'failed':
        return <Badge className="bg-red-100 text-red-800"><XCircle className="w-3 h-3 mr-1" />Failed</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>;
    }
  };

  const processedNotifications = notifications.filter(n => n.processed);
  const unprocessedNotifications = notifications.filter(n => !n.processed);
  const successfulDeletions = processedNotifications.filter(n => n.deletedUserId && !n.processingError);
  const failedDeletions = processedNotifications.filter(n => n.processingError);

  const generateEndpointUrl = () => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/api/ebay/webhook/deletion`;
  };

  const generateChallengeUrl = () => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/api/ebay/webhook/challenge`;
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex items-center gap-3 mb-8">
        <Shield className="w-8 h-8 text-blue-600" />
        <div>
          <h1 className="text-3xl font-bold">eBay GDPR Compliance</h1>
          <p className="text-gray-600">Marketplace Account Deletion Notification Management</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="configuration">Configuration</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Notifications</CardTitle>
                <AlertCircle className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{notifications.length}</div>
                <p className="text-xs text-muted-foreground">
                  All deletion requests received
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Processed</CardTitle>
                <CheckCircle className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{processedNotifications.length}</div>
                <p className="text-xs text-muted-foreground">
                  Successfully handled
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending</CardTitle>
                <Clock className="h-4 w-4 text-yellow-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-600">{unprocessedNotifications.length}</div>
                <p className="text-xs text-muted-foreground">
                  Awaiting processing
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Data Deleted</CardTitle>
                <Shield className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">{successfulDeletions.length}</div>
                <p className="text-xs text-muted-foreground">
                  User accounts removed
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Compliance Status</CardTitle>
              <CardDescription>
                eBay requires all developers to handle marketplace account deletion notifications
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <h4 className="font-medium">Webhook Endpoint</h4>
                  <p className="text-sm text-gray-600">Configured to receive deletion notifications</p>
                </div>
                {getStatusBadge('active')}
              </div>
              
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <h4 className="font-medium">Challenge Verification</h4>
                  <p className="text-sm text-gray-600">eBay endpoint ownership verification</p>
                </div>
                {getStatusBadge('active')}
              </div>
              
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <h4 className="font-medium">Data Deletion Process</h4>
                  <p className="text-sm text-gray-600">GDPR-compliant user data removal</p>
                </div>
                {getStatusBadge('active')}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Deletion Notifications</CardTitle>
              <CardDescription>
                Track all eBay marketplace account deletion requests and processing status
              </CardDescription>
            </CardHeader>
            <CardContent>
              {notificationsLoading ? (
                <div className="text-center py-8">Loading notifications...</div>
              ) : notifications.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No deletion notifications received yet
                </div>
              ) : (
                <div className="space-y-4">
                  {notifications.map((notification) => (
                    <div key={notification.id} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium">eBay User: {notification.ebayUsername}</h4>
                            {notification.processed ? (
                              notification.processingError ? (
                                <Badge className="bg-red-100 text-red-800">
                                  <XCircle className="w-3 h-3 mr-1" />Failed
                                </Badge>
                              ) : (
                                <Badge className="bg-green-100 text-green-800">
                                  <CheckCircle className="w-3 h-3 mr-1" />Processed
                                </Badge>
                              )
                            ) : (
                              <Badge className="bg-yellow-100 text-yellow-800">
                                <Clock className="w-3 h-3 mr-1" />Pending
                              </Badge>
                            )}
                          </div>
                          <div className="text-sm text-gray-600 space-y-1">
                            <p><strong>eBay User ID:</strong> {notification.ebayUserId}</p>
                            <p><strong>Event Date:</strong> {new Date(notification.eventDate).toLocaleString()}</p>
                            <p><strong>Received:</strong> {new Date(notification.createdAt).toLocaleString()}</p>
                            {notification.processedAt && (
                              <p><strong>Processed:</strong> {new Date(notification.processedAt).toLocaleString()}</p>
                            )}
                            {notification.deletedUserId && (
                              <p><strong>Deleted User ID:</strong> {notification.deletedUserId}</p>
                            )}
                            {notification.processingError && (
                              <p className="text-red-600"><strong>Error:</strong> {notification.processingError}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="configuration" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Webhook Configuration</CardTitle>
              <CardDescription>
                Configure eBay webhook endpoints for marketplace account deletion notifications
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="appId">eBay App ID</Label>
                    <Input
                      id="appId"
                      value={configForm.appId}
                      onChange={(e) => setConfigForm(prev => ({ ...prev, appId: e.target.value }))}
                      placeholder="Your eBay App ID"
                    />
                  </div>

                  <div>
                    <Label htmlFor="endpointUrl">Notification Endpoint URL</Label>
                    <Input
                      id="endpointUrl"
                      value={configForm.endpointUrl || generateEndpointUrl()}
                      onChange={(e) => setConfigForm(prev => ({ ...prev, endpointUrl: e.target.value }))}
                      placeholder="https://your-app.com/api/ebay/webhook/deletion"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      This endpoint will receive deletion notifications
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="verificationToken">Verification Token</Label>
                    <Input
                      id="verificationToken"
                      value={configForm.verificationToken}
                      onChange={(e) => setConfigForm(prev => ({ ...prev, verificationToken: e.target.value }))}
                      placeholder="32-80 character token (alphanumeric, _, -)"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Used for webhook challenge verification
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="alertEmail">Alert Email</Label>
                    <Input
                      id="alertEmail"
                      type="email"
                      value={configForm.alertEmail}
                      onChange={(e) => setConfigForm(prev => ({ ...prev, alertEmail: e.target.value }))}
                      placeholder="admin@yourcompany.com"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      eBay will send alerts if webhook endpoint is unreachable
                    </p>
                  </div>

                  <Button 
                    onClick={() => configureWebhookMutation.mutate(configForm)}
                    disabled={configureWebhookMutation.isPending}
                    className="w-full"
                  >
                    {configureWebhookMutation.isPending ? 'Saving...' : 'Save Configuration'}
                  </Button>
                </div>

                <div className="space-y-4">
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <h4 className="font-medium text-blue-900 mb-2">Setup Instructions</h4>
                    <ol className="text-sm text-blue-800 space-y-2 list-decimal list-inside">
                      <li>Configure your webhook settings using the form</li>
                      <li>Copy the endpoint URLs below</li>
                      <li>Register them in eBay Developer Portal</li>
                      <li>eBay will send a challenge code to verify ownership</li>
                      <li>Start receiving deletion notifications</li>
                    </ol>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <Label>Challenge Endpoint</Label>
                      <div className="p-2 bg-gray-50 rounded text-sm font-mono break-all">
                        {generateChallengeUrl()}
                      </div>
                    </div>

                    <div>
                      <Label>Notification Endpoint</Label>
                      <div className="p-2 bg-gray-50 rounded text-sm font-mono break-all">
                        {generateEndpointUrl()}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-amber-50 rounded-lg">
                    <h4 className="font-medium text-amber-900 mb-2">Important Notes</h4>
                    <ul className="text-sm text-amber-800 space-y-1 list-disc list-inside">
                      <li>Endpoints must use HTTPS protocol</li>
                      <li>Verification token: 32-80 chars, alphanumeric + _ -</li>
                      <li>eBay requires compliance by all developers</li>
                      <li>Non-compliance may result in API access termination</li>
                    </ul>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
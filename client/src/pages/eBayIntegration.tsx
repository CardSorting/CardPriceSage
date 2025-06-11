import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { ExternalLink, RefreshCw, Link, Unlink, CheckCircle, AlertCircle } from "lucide-react";

interface EbayStatus {
  connected: boolean;
  ebayUserId: string | null;
  ebayStoreName: string | null;
  ebayStoreUrl: string | null;
  ebayStoreEnabled: boolean;
  ebayAutoSync: boolean;
  lastSync: string | null;
  tokenValid: boolean;
}

export default function EbayIntegration() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: ebayStatus, isLoading, refetch } = useQuery<EbayStatus>({
    queryKey: ["/api/ebay/status"],
  });

  const loginMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("/api/ebay/oauth/login");
      return response;
    },
    onSuccess: (data) => {
      if (data.authUrl) {
        window.location.href = data.authUrl;
      }
    },
    onError: (error) => {
      toast({
        title: "eBay Connection Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("/api/ebay/sync", {
        method: "POST",
      });
    },
    onSuccess: (data) => {
      toast({
        title: "eBay Sync Complete",
        description: `Successfully synced ${data.itemCount} listings`,
      });
      refetch();
    },
    onError: (error) => {
      toast({
        title: "Sync Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("/api/ebay/disconnect", {
        method: "POST",
      });
    },
    onSuccess: () => {
      toast({
        title: "eBay Disconnected",
        description: "Your eBay account has been disconnected",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/ebay/status"] });
    },
    onError: (error) => {
      toast({
        title: "Disconnect Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    // Check for OAuth callback success/error in URL
    const urlParams = new URLSearchParams(window.location.search);
    const success = urlParams.get('success');
    const error = urlParams.get('error');
    
    if (success === 'ebay_connected') {
      toast({
        title: "eBay Connected",
        description: "Your eBay account has been successfully connected",
      });
      refetch();
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (error) {
      const errorMessage = urlParams.get('message') || 'Unknown error occurred';
      toast({
        title: "eBay Connection Failed",
        description: decodeURIComponent(errorMessage),
        variant: "destructive",
      });
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [toast, refetch]);

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">eBay Integration</h1>
        <p className="text-muted-foreground">
          Connect your eBay account to sync listings and manage your inventory across platforms
        </p>
      </div>

      <div className="grid gap-6">
        {/* Connection Status */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link className="h-5 w-5" />
              Connection Status
            </CardTitle>
            <CardDescription>
              Your eBay account connection and authentication status
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {ebayStatus?.connected ? (
                  <>
                    <CheckCircle className="h-5 w-5 text-green-500" />
                    <div>
                      <p className="font-medium">Connected to eBay</p>
                      <p className="text-sm text-muted-foreground">
                        User ID: {ebayStatus.ebayUserId}
                      </p>
                      {ebayStatus.ebayStoreName && (
                        <p className="text-sm text-muted-foreground">
                          Store: {ebayStatus.ebayStoreName}
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-5 w-5 text-gray-500" />
                    <div>
                      <p className="font-medium">Not Connected</p>
                      <p className="text-sm text-muted-foreground">
                        Connect your eBay account to sync listings
                      </p>
                    </div>
                  </>
                )}
              </div>
              
              <div className="flex gap-2">
                {ebayStatus?.connected ? (
                  <>
                    <Badge variant={ebayStatus.tokenValid ? "default" : "destructive"}>
                      {ebayStatus.tokenValid ? "Active" : "Token Expired"}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => disconnectMutation.mutate()}
                      disabled={disconnectMutation.isPending}
                    >
                      <Unlink className="h-4 w-4 mr-2" />
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => loginMutation.mutate()}
                    disabled={loginMutation.isPending}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Connect eBay Account
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Sync Management */}
        {ebayStatus?.connected && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RefreshCw className="h-5 w-5" />
                Listing Synchronization
              </CardTitle>
              <CardDescription>
                Sync your eBay listings with PlayMoreTCG inventory
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Manual Sync</p>
                    <p className="text-sm text-muted-foreground">
                      Manually import your latest eBay listings
                    </p>
                    {ebayStatus.lastSync && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Last sync: {new Date(ebayStatus.lastSync).toLocaleString()}
                      </p>
                    )}
                  </div>
                  <Button
                    onClick={() => syncMutation.mutate()}
                    disabled={syncMutation.isPending || !ebayStatus.tokenValid}
                  >
                    {syncMutation.isPending ? (
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4 mr-2" />
                    )}
                    Sync Now
                  </Button>
                </div>

                <Separator />

                <div className="bg-blue-50 p-4 rounded-lg">
                  <h4 className="font-medium text-blue-900 mb-2">How eBay Sync Works</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• Imports your active eBay listings</li>
                    <li>• Matches listings with existing PlayMoreTCG inventory</li>
                    <li>• Creates new card entries for unmatched items</li>
                    <li>• Synchronizes pricing and availability</li>
                    <li>• Maintains separate tracking for each platform</li>
                  </ul>
                </div>

                {!ebayStatus.tokenValid && (
                  <div className="bg-yellow-50 p-4 rounded-lg">
                    <p className="text-yellow-800 text-sm">
                      <AlertCircle className="h-4 w-4 inline mr-2" />
                      Your eBay token has expired. Please reconnect your account to enable syncing.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Store Information */}
        {ebayStatus?.connected && ebayStatus.ebayStoreUrl && (
          <Card>
            <CardHeader>
              <CardTitle>eBay Store</CardTitle>
              <CardDescription>Your connected eBay store information</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{ebayStatus.ebayStoreName}</p>
                  <p className="text-sm text-muted-foreground">
                    Store enabled: {ebayStatus.ebayStoreEnabled ? "Yes" : "No"}
                  </p>
                </div>
                <Button variant="outline" asChild>
                  <a
                    href={ebayStatus.ebayStoreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    View Store
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
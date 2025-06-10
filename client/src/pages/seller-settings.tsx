import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { 
  Settings, 
  User, 
  Store, 
  Shield, 
  Save,
  CheckCircle,
  XCircle,
  Loader2,
  Eye,
  EyeOff,
  AlertCircle,
  Info
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";

const storeNameSchema = z.object({
  storeName: z.string()
    .min(3, "Store name must be at least 3 characters")
    .max(30, "Store name must be less than 30 characters")
    .regex(/^[a-zA-Z0-9_-]+$/, "Store name can only contain letters, numbers, hyphens, and underscores")
    .refine((val) => val.trim() === val, "Store name cannot have leading or trailing spaces"),
});

type StoreNameFormData = z.infer<typeof storeNameSchema>;

export default function SellerSettings() {
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [availabilityStatus, setAvailabilityStatus] = useState<'available' | 'taken' | 'checking' | null>(null);
  const [checkTimeout, setCheckTimeout] = useState<NodeJS.Timeout | null>(null);

  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<StoreNameFormData>({
    resolver: zodResolver(storeNameSchema),
    defaultValues: {
      storeName: user?.storeName || "",
    },
  });

  // Update form when user data changes
  useEffect(() => {
    if (user?.storeName) {
      form.reset({ storeName: user.storeName });
    }
  }, [user?.storeName, form]);

  const watchedStoreName = form.watch("storeName");

  // Update store name mutation
  const updateStoreNameMutation = useMutation({
    mutationFn: async (data: StoreNameFormData) => {
      const response = await apiRequest("PATCH", "/api/user/store-name", data);
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Store Name Set Successfully",
        description: (
          <div className="space-y-2">
            <p>Your store name has been set successfully.</p>
            <div className="flex items-center space-x-2">
              <span className="text-sm">Visit your store at:</span>
              <a 
                href={`/store/${data.user.storeName}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-800 underline text-sm"
              >
                /store/{data.user.storeName}
              </a>
            </div>
          </div>
        ),
      });
      
      // Clear form state
      setAvailabilityStatus(null);
      form.reset({ storeName: data.user.storeName });
      
      // Force refresh the user data across all components with more aggressive invalidation
      queryClient.removeQueries({ queryKey: ["/api/auth/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      
      // Refetch immediately and again after a delay to ensure UI updates
      queryClient.refetchQueries({ queryKey: ["/api/auth/user"] });
      setTimeout(() => {
        queryClient.refetchQueries({ queryKey: ["/api/auth/user"] });
      }, 500);
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update store name",
        variant: "destructive",
      });
    },
  });

  // Check store name availability
  const checkAvailability = async (storeName: string) => {
    if (!storeName || storeName.length < 3) {
      setAvailabilityStatus(null);
      return;
    }

    // If the store name is the same as current user's store name, don't check
    if (storeName === user?.storeName) {
      setAvailabilityStatus(null);
      return;
    }

    setCheckingAvailability(true);
    setAvailabilityStatus('checking');

    try {
      const response = await apiRequest("GET", `/api/user/store-name/check?storeName=${encodeURIComponent(storeName)}`);
      const data = await response.json();
      
      setAvailabilityStatus(data.available ? 'available' : 'taken');
    } catch (error) {
      console.error("Error checking availability:", error);
      setAvailabilityStatus(null);
    } finally {
      setCheckingAvailability(false);
    }
  };

  // Debounced availability check
  useEffect(() => {
    if (checkTimeout) {
      clearTimeout(checkTimeout);
    }

    if (watchedStoreName && watchedStoreName !== user?.storeName) {
      const timeout = setTimeout(() => {
        checkAvailability(watchedStoreName);
      }, 500);
      setCheckTimeout(timeout);
    } else {
      setAvailabilityStatus(null);
    }

    return () => {
      if (checkTimeout) {
        clearTimeout(checkTimeout);
      }
    };
  }, [watchedStoreName, user?.storeName]);

  const onSubmit = async (data: StoreNameFormData) => {
    // Prevent submission if mutation is already pending
    if (updateStoreNameMutation.isPending) {
      return;
    }

    // If the store name is the same as current, don't submit
    if (data.storeName === user?.storeName) {
      return;
    }

    // Check availability one more time before submitting
    if (availabilityStatus === 'taken') {
      toast({
        title: "Store Name Unavailable",
        description: "Please choose a different store name.",
        variant: "destructive",
      });
      return;
    }

    // Do a final availability check to prevent race conditions
    try {
      const response = await apiRequest("GET", `/api/user/store-name/check?storeName=${encodeURIComponent(data.storeName)}`);
      const availabilityCheck = await response.json();
      
      if (!availabilityCheck.available) {
        toast({
          title: "Store Name Unavailable",
          description: "This store name was just taken by another user. Please choose a different one.",
          variant: "destructive",
        });
        setAvailabilityStatus('taken');
        return;
      }
    } catch (error) {
      console.error("Final availability check failed:", error);
    }

    updateStoreNameMutation.mutate(data);
  };

  const getAvailabilityIcon = () => {
    switch (availabilityStatus) {
      case 'checking':
        return <Loader2 className="h-4 w-4 animate-spin text-gray-500" />;
      case 'available':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'taken':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  const getAvailabilityMessage = () => {
    switch (availabilityStatus) {
      case 'checking':
        return "Checking availability...";
      case 'available':
        return "Store name is available!";
      case 'taken':
        return "Store name is already taken";
      default:
        return null;
    }
  };

  const isFormValid = form.formState.isValid && 
    (availabilityStatus === 'available' || (!availabilityStatus && watchedStoreName && watchedStoreName.length >= 3)) &&
    watchedStoreName !== user?.storeName;

  return (
    <div>
      {/* Settings Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Settings className="h-5 w-5 text-blue-600" />
            <span className="text-sm text-gray-600">Seller Settings</span>
          </div>
        </div>
      </div>

      {/* Settings Sections */}
      <div className="space-y-6">
        {/* Store Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Store className="h-5 w-5" />
              <span>Store Information</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                {user?.storeName 
                  ? "Your store name has been set and cannot be changed. This ensures customers can always find your store at the same URL."
                  : "Your store name will be visible to customers and used in your store URL. Choose wisely as you can only set it once."
                }
              </AlertDescription>
            </Alert>

            {user?.storeName ? (
              // Show read-only store information when store name is already set
              <div className="space-y-4">
                <div className="p-6 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-semibold text-green-900">Store Name Set</h3>
                        <p className="text-sm text-green-700">Your store is ready for customers</p>
                      </div>
                      <CheckCircle className="h-8 w-8 text-green-600" />
                    </div>
                    
                    <div className="flex items-center justify-between p-3 bg-white rounded-lg border border-green-200">
                      <div className="space-y-1">
                        <div className="text-sm text-gray-600">Store Name</div>
                        <div className="font-mono text-lg font-semibold text-gray-900">{user.storeName}</div>
                      </div>
                      <Badge variant="secondary" className="bg-green-100 text-green-800">
                        Active
                      </Badge>
                    </div>
                    
                    <div className="flex items-center justify-between p-3 bg-white rounded-lg border border-green-200">
                      <div className="space-y-1">
                        <div className="text-sm text-gray-600">Store URL</div>
                        <div className="font-mono text-blue-600">/store/{user.storeName}</div>
                      </div>
                      <a 
                        href={`/store/${user.storeName}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center space-x-2 px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm"
                      >
                        <Eye className="h-4 w-4" />
                        <span>Visit Store</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              // Show editable form for users who haven't set their store name
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="storeName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Store Name</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              placeholder="Enter your store name"
                              {...field}
                              className="pr-10"
                            />
                            <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                              {getAvailabilityIcon()}
                            </div>
                          </div>
                        </FormControl>
                        <FormDescription>
                          3-30 characters. Letters, numbers, hyphens, and underscores only.
                        </FormDescription>
                        {availabilityStatus && (
                          <div className={`text-sm ${
                            availabilityStatus === 'available' ? 'text-green-600' :
                            availabilityStatus === 'taken' ? 'text-red-600' :
                            'text-gray-600'
                          }`}>
                            {getAvailabilityMessage()}
                          </div>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    disabled={!isFormValid || updateStoreNameMutation.isPending}
                    className="w-full sm:w-auto"
                  >
                    {updateStoreNameMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Setting Store Name...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" />
                        Set Store Name
                      </>
                    )}
                  </Button>
                </form>
              </Form>
            )}
          </CardContent>
        </Card>

        {/* Store URL Preview */}
        {user?.storeName && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Store className="h-5 w-5" />
                <span>Store URL</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-600">Your store is available at:</span>
                </div>
                <div className="mt-2 p-3 bg-white rounded border font-mono text-sm">
                  {window.location.origin}/seller/{user.storeName}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
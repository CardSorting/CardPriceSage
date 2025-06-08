import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { 
  CreditCard, 
  MapPin, 
  Package, 
  ShoppingCart, 
  Truck,
  Shield,
  CheckCircle,
  Loader2
} from "lucide-react";

const shippingAddressSchema = z.object({
  name: z.string().min(1, "Name is required"),
  address1: z.string().min(1, "Address is required"),
  address2: z.string().optional(),
  city: z.string().min(1, "City is required"),
  state: z.string().min(1, "State is required"),
  zipCode: z.string().min(5, "Valid ZIP code is required"),
  country: z.string().min(1, "Country is required"),
});

const purchaseSchema = z.object({
  quantity: z.number().min(1, "Quantity must be at least 1"),
  shippingAddress: shippingAddressSchema,
});

type PurchaseFormData = z.infer<typeof purchaseSchema>;

interface UserCard {
  id: number;
  userId: string;
  cardName: string;
  setName: string | null;
  game: string;
  condition: string;
  quantity: number;
  salePrice: number | null;
  forSale: boolean;
  cardImage: string | null;
}

interface PurchaseFlowProps {
  card: UserCard;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (purchaseId: number) => void;
}

export function PurchaseFlow({ card, isOpen, onClose, onSuccess }: PurchaseFlowProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<'details' | 'shipping' | 'review' | 'processing' | 'success'>('details');

  const form = useForm<PurchaseFormData>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      quantity: 1,
      shippingAddress: {
        name: "",
        address1: "",
        address2: "",
        city: "",
        state: "",
        zipCode: "",
        country: "United States",
      },
    },
  });

  const purchaseMutation = useMutation({
    mutationFn: async (data: PurchaseFormData) => {
      const response = await apiRequest("POST", "/api/purchases", {
        cardId: card.id,
        quantity: data.quantity,
        shippingAddress: data.shippingAddress,
      });
      return response;
    },
    onSuccess: (purchase) => {
      setStep('success');
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ["/api/buyer/orders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/marketplace"] });
      
      setTimeout(() => {
        onSuccess(purchase.id);
        onClose();
        resetFlow();
      }, 2000);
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
        title: "Purchase Failed",
        description: error.message || "Failed to complete purchase",
        variant: "destructive",
      });
      setStep('review');
    },
  });

  const resetFlow = () => {
    setStep('details');
    form.reset();
  };

  const handleClose = () => {
    onClose();
    resetFlow();
  };

  const handleNext = () => {
    if (step === 'details') {
      const quantity = form.getValues('quantity');
      if (quantity > 0 && quantity <= card.quantity) {
        setStep('shipping');
      } else {
        form.setError('quantity', { message: 'Invalid quantity' });
      }
    } else if (step === 'shipping') {
      form.trigger('shippingAddress').then((isValid) => {
        if (isValid) {
          setStep('review');
        }
      });
    }
  };

  const handlePrevious = () => {
    if (step === 'shipping') {
      setStep('details');
    } else if (step === 'review') {
      setStep('shipping');
    }
  };

  const handlePurchase = async () => {
    const isValid = await form.trigger();
    if (isValid) {
      setStep('processing');
      purchaseMutation.mutate(form.getValues());
    }
  };

  const formatPrice = (price: number | null) => {
    return price ? `$${(price / 100).toFixed(2)}` : 'N/A';
  };

  const getTotalPrice = () => {
    const quantity = form.watch('quantity');
    const unitPrice = card.salePrice || 0;
    return quantity * unitPrice;
  };

  const renderStepContent = () => {
    switch (step) {
      case 'details':
        return (
          <div className="space-y-6">
            <div className="flex items-start space-x-4">
              {card.cardImage && (
                <img
                  src={card.cardImage}
                  alt={card.cardName}
                  className="w-24 h-32 object-cover rounded-lg border"
                />
              )}
              <div className="flex-1">
                <h3 className="font-semibold text-lg">{card.cardName}</h3>
                {card.setName && (
                  <p className="text-sm text-gray-600">{card.setName}</p>
                )}
                <p className="text-sm text-gray-500">{card.game} • {card.condition}</p>
                <p className="text-lg font-bold text-green-600 mt-2">
                  {formatPrice(card.salePrice)} each
                </p>
                <p className="text-sm text-gray-500">
                  {card.quantity} available
                </p>
              </div>
            </div>

            <div>
              <Label htmlFor="quantity">Quantity</Label>
              <div className="flex items-center space-x-2 mt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const current = form.getValues('quantity');
                    if (current > 1) {
                      form.setValue('quantity', current - 1);
                    }
                  }}
                  disabled={form.watch('quantity') <= 1}
                >
                  -
                </Button>
                <Input
                  id="quantity"
                  type="number"
                  min="1"
                  max={card.quantity}
                  className="w-20 text-center"
                  {...form.register('quantity', { valueAsNumber: true })}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const current = form.getValues('quantity');
                    if (current < card.quantity) {
                      form.setValue('quantity', current + 1);
                    }
                  }}
                  disabled={form.watch('quantity') >= card.quantity}
                >
                  +
                </Button>
              </div>
              {form.formState.errors.quantity && (
                <p className="text-sm text-red-500 mt-1">
                  {form.formState.errors.quantity.message}
                </p>
              )}
            </div>

            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-medium">Total:</span>
                <span className="text-xl font-bold">{formatPrice(getTotalPrice())}</span>
              </div>
            </div>
          </div>
        );

      case 'shipping':
        return (
          <Form {...form}>
            <div className="space-y-4">
              <div className="flex items-center space-x-2 mb-4">
                <MapPin className="h-5 w-5 text-blue-600" />
                <h3 className="font-semibold">Shipping Address</h3>
              </div>

              <FormField
                control={form.control}
                name="shippingAddress.name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Name</FormLabel>
                    <FormControl>
                      <Input placeholder="John Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="shippingAddress.address1"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address Line 1</FormLabel>
                    <FormControl>
                      <Input placeholder="123 Main Street" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="shippingAddress.address2"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address Line 2 (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Apt, Suite, etc." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="shippingAddress.city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input placeholder="New York" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="shippingAddress.state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>State</FormLabel>
                      <FormControl>
                        <Input placeholder="NY" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="shippingAddress.zipCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ZIP Code</FormLabel>
                      <FormControl>
                        <Input placeholder="10001" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="shippingAddress.country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select country" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="United States">United States</SelectItem>
                          <SelectItem value="Canada">Canada</SelectItem>
                          <SelectItem value="United Kingdom">United Kingdom</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
          </Form>
        );

      case 'review':
        const formData = form.getValues();
        return (
          <div className="space-y-6">
            <div className="flex items-center space-x-2 mb-4">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <h3 className="font-semibold">Review Your Order</h3>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between">
                  <span>{card.cardName}</span>
                  <span>{formatPrice(card.salePrice)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Quantity</span>
                  <span>×{formData.quantity}</span>
                </div>
                <div className="flex justify-between">
                  <span>Condition</span>
                  <span>{card.condition}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-semibold text-lg">
                  <span>Total</span>
                  <span>{formatPrice(getTotalPrice())}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Shipping Address</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-1 text-sm">
                  <p className="font-medium">{formData.shippingAddress.name}</p>
                  <p>{formData.shippingAddress.address1}</p>
                  {formData.shippingAddress.address2 && <p>{formData.shippingAddress.address2}</p>}
                  <p>
                    {formData.shippingAddress.city}, {formData.shippingAddress.state} {formData.shippingAddress.zipCode}
                  </p>
                  <p>{formData.shippingAddress.country}</p>
                </div>
              </CardContent>
            </Card>

            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-start space-x-3">
                <Shield className="h-5 w-5 text-blue-600 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-blue-900">Secure Purchase</p>
                  <p className="text-blue-700">
                    Your order will be processed securely. You'll receive tracking information once shipped.
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      case 'processing':
        return (
          <div className="text-center py-8">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-blue-600 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Processing Your Order</h3>
            <p className="text-gray-600">Please wait while we process your purchase...</p>
          </div>
        );

      case 'success':
        return (
          <div className="text-center py-8">
            <CheckCircle className="h-16 w-16 mx-auto text-green-600 mb-4" />
            <h3 className="text-xl font-semibold mb-2">Order Placed Successfully!</h3>
            <p className="text-gray-600 mb-4">
              You'll receive a confirmation email shortly and can track your order in the Orders section.
            </p>
          </div>
        );

      default:
        return null;
    }
  };

  const getStepTitle = () => {
    switch (step) {
      case 'details': return 'Purchase Details';
      case 'shipping': return 'Shipping Information';
      case 'review': return 'Review Order';
      case 'processing': return 'Processing';
      case 'success': return 'Success';
      default: return 'Purchase';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{getStepTitle()}</DialogTitle>
        </DialogHeader>

        <div className="py-4">
          {renderStepContent()}
        </div>

        {step !== 'processing' && step !== 'success' && (
          <DialogFooter className="flex justify-between">
            <div>
              {step !== 'details' && (
                <Button variant="outline" onClick={handlePrevious}>
                  Previous
                </Button>
              )}
            </div>
            <div className="space-x-2">
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              {step === 'review' ? (
                <Button onClick={handlePurchase} disabled={purchaseMutation.isPending}>
                  {purchaseMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <CreditCard className="h-4 w-4 mr-2" />
                      Complete Purchase
                    </>
                  )}
                </Button>
              ) : (
                <Button onClick={handleNext}>
                  Next
                </Button>
              )}
            </div>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
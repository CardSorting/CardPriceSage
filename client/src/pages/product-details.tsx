import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, Link, useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { 
  ArrowLeft, 
  Edit3, 
  Save, 
  X, 
  Package, 
  DollarSign, 
  Calendar,
  Tag,
  Image as ImageIcon,
  TrendingUp
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { type UserCard } from "@shared/schema";

export default function ProductDetails() {
  const [location, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Extract card ID from URL - wouter useParams needs the route pattern to match
  // Since we're using /manage/product/:id, let's extract manually from location
  const pathSegments = location.split('/');
  const cardId = pathSegments[3]; // /manage/product/123 -> index 3
  
  console.log('Product Details - Location:', location);
  console.log('Product Details - Path segments:', pathSegments);
  console.log('Product Details - Card ID:', cardId);
  
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    cardName: '',
    salePrice: '',
    quantity: '',
    condition: '',
    description: '',
    personalNotes: '',
    forSale: false,
    forTrade: false
  });

  // Fetch card details
  const { data: card, isLoading } = useQuery<UserCard>({
    queryKey: [`/api/cards/${cardId}`],
    enabled: !!cardId && isAuthenticated
  });

  // Update card mutation
  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<UserCard>) => {
      const response = await fetch(`/api/cards/${cardId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (!response.ok) throw new Error('Failed to update card');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      setIsEditing(false);
      toast({
        title: "Product Updated",
        description: "Changes saved successfully"
      });
    },
    onError: (error) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Initialize edit form when card data loads
  const initializeEditForm = () => {
    if (card) {
      setEditForm({
        cardName: card.cardName || '',
        salePrice: ((card.salePrice || card.estimatedValue || 0) / 100).toFixed(2),
        quantity: card.quantity.toString(),
        condition: card.condition || '',
        description: card.description || '',
        personalNotes: card.personalNotes || '',
        forSale: card.forSale || false,
        forTrade: card.forTrade || false
      });
    }
  };

  const handleEdit = () => {
    initializeEditForm();
    setIsEditing(true);
  };

  const handleSave = () => {
    const updates = {
      cardName: editForm.cardName,
      salePrice: Math.round(parseFloat(editForm.salePrice) * 100), // Convert dollars to cents for storage
      quantity: parseInt(editForm.quantity),
      condition: editForm.condition,
      description: editForm.description,
      personalNotes: editForm.personalNotes,
      forSale: editForm.forSale,
      forTrade: editForm.forTrade
    };
    updateMutation.mutate(updates);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditForm({
      cardName: '',
      salePrice: '',
      quantity: '',
      condition: '',
      description: '',
      personalNotes: '',
      forSale: false,
      forTrade: false
    });
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="text-center py-8">
            <h2 className="text-xl font-semibold mb-2">Access Required</h2>
            <p className="text-muted-foreground mb-4">Please sign in to view product details</p>
            <Button onClick={() => window.location.href = "/api/login"}>
              Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 pb-20 md:pb-0">
        <div className="max-w-4xl mx-auto p-4">
          <div className="animate-pulse space-y-6">
            <div className="h-8 bg-gray-200 rounded w-1/4"></div>
            <div className="h-64 bg-gray-200 rounded"></div>
            <div className="h-32 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!card) {
    return (
      <div className="min-h-screen bg-slate-50 pb-20 md:pb-0">
        <div className="max-w-4xl mx-auto p-4">
          <Card>
            <CardContent className="text-center py-12">
              <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <h2 className="text-xl font-semibold mb-2">Product Not Found</h2>
              <p className="text-muted-foreground mb-4">The requested product could not be found</p>
              <Link href="/manage">
                <Button>
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-0">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-40">
        <div className="max-w-4xl mx-auto p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link href="/manage">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
              <div>
                <h1 className="text-xl font-semibold truncate">{card.cardName}</h1>
                <p className="text-sm text-muted-foreground">
                  {card.game} • {card.setName} • #{card.cardNumber}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {!isEditing ? (
                <Button onClick={handleEdit} size="sm">
                  <Edit3 className="h-4 w-4 mr-2" />
                  Edit
                </Button>
              ) : (
                <>
                  <Button 
                    onClick={handleSave} 
                    size="sm"
                    disabled={updateMutation.isPending}
                  >
                    <Save className="h-4 w-4 mr-2" />
                    Save
                  </Button>
                  <Button 
                    onClick={handleCancel} 
                    variant="outline" 
                    size="sm"
                  >
                    <X className="h-4 w-4 mr-2" />
                    Cancel
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto p-4 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card Image & Basic Info */}
          <div className="lg:col-span-1">
            <Card>
              <CardContent className="p-6">
                {card.cardImage ? (
                  <div className="aspect-[3/4] bg-gray-100 rounded-lg mb-4 overflow-hidden">
                    <img 
                      src={`data:image/jpeg;base64,${card.cardImage}`}
                      alt={card.cardName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="aspect-[3/4] bg-gray-100 rounded-lg mb-4 flex items-center justify-center">
                    <ImageIcon className="h-12 w-12 text-gray-400" />
                  </div>
                )}
                
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant={card.forSale ? "default" : "secondary"}>
                      {card.forSale ? "Listed for Sale" : "In Inventory"}
                    </Badge>
                    {card.forTrade && (
                      <Badge variant="outline">
                        Available for Trade
                      </Badge>
                    )}
                  </div>
                  
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Condition:</span>
                      <span className="font-medium">{card.condition || 'Not specified'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Rarity:</span>
                      <span className="font-medium">{card.rarity || 'Unknown'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Quantity:</span>
                      <span className="font-medium">{card.quantity}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Details & Pricing */}
          <div className="lg:col-span-2 space-y-6">
            {/* Pricing Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <DollarSign className="h-5 w-5 mr-2" />
                  Pricing
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {isEditing ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="salePrice">Sale Price ($)</Label>
                      <Input
                        id="salePrice"
                        type="number"
                        step="0.01"
                        value={editForm.salePrice}
                        onChange={(e) => setEditForm(prev => ({ ...prev, salePrice: e.target.value }))}
                        className="mt-1"
                      />
                    </div>
                    <div className="flex items-center space-x-2 pt-6">
                      <Switch
                        checked={editForm.forSale}
                        onCheckedChange={(checked) => setEditForm(prev => ({ ...prev, forSale: checked }))}
                      />
                      <Label>List for sale</Label>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center p-4 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-600">
                        ${((card.salePrice || card.estimatedValue || 0) / 100).toFixed(2)}
                      </div>
                      <div className="text-sm text-muted-foreground">Current Price</div>
                    </div>
                    <div className="text-center p-4 bg-blue-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-600">
                        ${((card.estimatedValue || 0) / 100).toFixed(2)}
                      </div>
                      <div className="text-sm text-muted-foreground">Market Value</div>
                    </div>
                    <div className="text-center p-4 bg-purple-50 rounded-lg">
                      <div className="text-2xl font-bold text-purple-600">
                        ${(((card.salePrice || card.estimatedValue || 0) / 100) * card.quantity).toFixed(2)}
                      </div>
                      <div className="text-sm text-muted-foreground">Total Value</div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Product Details */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Package className="h-5 w-5 mr-2" />
                  Product Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {isEditing ? (
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="cardName">Card Name</Label>
                      <Input
                        id="cardName"
                        value={editForm.cardName}
                        onChange={(e) => setEditForm(prev => ({ ...prev, cardName: e.target.value }))}
                        className="mt-1"
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="quantity">Quantity</Label>
                        <Input
                          id="quantity"
                          type="number"
                          min="0"
                          value={editForm.quantity}
                          onChange={(e) => setEditForm(prev => ({ ...prev, quantity: e.target.value }))}
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <Label htmlFor="condition">Condition</Label>
                        <Input
                          id="condition"
                          value={editForm.condition}
                          onChange={(e) => setEditForm(prev => ({ ...prev, condition: e.target.value }))}
                          className="mt-1"
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        value={editForm.description}
                        onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                        className="mt-1"
                        rows={3}
                      />
                    </div>
                    <div>
                      <Label htmlFor="personalNotes">Personal Notes</Label>
                      <Textarea
                        id="personalNotes"
                        value={editForm.personalNotes}
                        onChange={(e) => setEditForm(prev => ({ ...prev, personalNotes: e.target.value }))}
                        className="mt-1"
                        rows={3}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Game:</span>
                        <p className="font-medium">{card.game || 'Not specified'}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Set:</span>
                        <p className="font-medium">{card.setName || 'Unknown'}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Card Number:</span>
                        <p className="font-medium">{card.cardNumber || 'Unknown'}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Condition:</span>
                        <p className="font-medium">{card.condition || 'Not specified'}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Added:</span>
                        <p className="font-medium">
                          {card.createdAt ? new Date(card.createdAt).toLocaleDateString() : 'Unknown'}
                        </p>
                      </div>
                    </div>
                    
                    {card.description && (
                      <>
                        <Separator />
                        <div>
                          <span className="text-muted-foreground text-sm">Description:</span>
                          <p className="mt-1">{card.description}</p>
                        </div>
                      </>
                    )}
                    
                    {card.personalNotes && (
                      <>
                        <Separator />
                        <div>
                          <span className="text-muted-foreground text-sm">Personal Notes:</span>
                          <p className="mt-1">{card.personalNotes}</p>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
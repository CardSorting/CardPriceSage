import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRoute } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  ArrowLeft, 
  Save, 
  Eye, 
  Package, 
  DollarSign, 
  BarChart3, 
  Settings, 
  Camera, 
  Upload,
  X,
  Plus,
  Minus,
  AlertTriangle,
  CheckCircle,
  Info,
  Star,
  TrendingUp,
  ShoppingCart,
  Tag,
  Globe,
  Search
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

// Enhanced product schema with SEO and additional fields
const productEditSchema = z.object({
  // Basic Information
  cardName: z.string().min(1, "Product title is required"),
  setName: z.string().optional(),
  game: z.string().min(1, "Game is required"),
  condition: z.string().min(1, "Condition is required"),
  rarity: z.string().optional(),
  cardNumber: z.string().optional(),
  
  // Inventory & Pricing
  quantity: z.number().min(0, "Quantity cannot be negative"),
  estimatedValue: z.number().optional(),
  salePrice: z.number().optional(),
  compareAtPrice: z.number().optional(), // Was price / MSRP
  costPrice: z.number().optional(), // Cost basis
  trackQuantity: z.boolean().default(true),
  continueSellingWhenOutOfStock: z.boolean().default(false),
  
  // Sales & Visibility
  forSale: z.boolean().default(false),
  isActive: z.boolean().default(true),
  featuredProduct: z.boolean().default(false),
  allowBackorders: z.boolean().default(false),
  
  // Product Details
  description: z.string().optional(),
  notes: z.string().optional(),
  personalNotes: z.string().optional(),
  
  // SEO & Marketing
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  searchKeywords: z.string().optional(),
  
  // Categorization
  categoryId: z.number().optional(),
  tags: z.array(z.string()).default([]),
  
  // Shipping & Fulfillment
  requiresShipping: z.boolean().default(true),
  weight: z.number().optional(),
  dimensions: z.object({
    length: z.number().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
  }).optional(),
  
  // Advanced Settings
  allowReviews: z.boolean().default(true),
  showInSearch: z.boolean().default(true),
  minimumQuantity: z.number().min(1).default(1),
  maximumQuantity: z.number().optional(),
});

type ProductEditForm = z.infer<typeof productEditSchema>;

const CONDITION_OPTIONS = [
  { value: "Mint", label: "Mint (M)" },
  { value: "Near Mint", label: "Near Mint (NM)" },
  { value: "Excellent", label: "Excellent (EX)" },
  { value: "Good", label: "Good (G)" },
  { value: "Light Play", label: "Light Play (LP)" },
  { value: "Moderate Play", label: "Moderate Play (MP)" },
  { value: "Heavy Play", label: "Heavy Play (HP)" },
  { value: "Damaged", label: "Damaged (D)" },
];

const GAME_OPTIONS = [
  "Pokemon",
  "Magic: The Gathering",
  "Yu-Gi-Oh!",
  "Dragon Ball Super",
  "One Piece",
  "Digimon",
  "Flesh and Blood",
  "Lorcana",
  "Other"
];

const RARITY_OPTIONS = [
  "Common",
  "Uncommon", 
  "Rare",
  "Super Rare",
  "Ultra Rare",
  "Secret Rare",
  "Mythic Rare",
  "Legendary",
  "Promo",
  "Error/Misprint"
];

export default function AdminProductEdit() {
  const [match, params] = useRoute("/admin/product/edit/:productId");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("general");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");

  const productId = params?.productId;

  // Fetch product data
  const { data: product, isLoading: productLoading } = useQuery({
    queryKey: ['/api/admin/products', productId],
    enabled: !!productId,
  });

  // Fetch categories for dropdown
  const { data: categories = [] } = useQuery({
    queryKey: ['/api/categories'],
  });

  // Fetch users for owner info
  const { data: users = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/users'],
  });

  const form = useForm<ProductEditForm>({
    resolver: zodResolver(productEditSchema),
    defaultValues: {
      cardName: "",
      setName: "",
      game: "",
      condition: "Near Mint",
      quantity: 1,
      estimatedValue: 0,
      forSale: false,
      isActive: true,
      featuredProduct: false,
      trackQuantity: true,
      continueSellingWhenOutOfStock: false,
      allowBackorders: false,
      description: "",
      notes: "",
      personalNotes: "",
      requiresShipping: true,
      allowReviews: true,
      showInSearch: true,
      minimumQuantity: 1,
      tags: [],
    },
  });

  // Set form values when product data loads
  useEffect(() => {
    if (product) {
      const productData = Array.isArray(product) ? product[0] : product;
      if (productData && typeof productData === 'object') {
        form.reset({
          cardName: productData.cardName || "",
          setName: productData.setName || "",
          game: productData.game || "",
          condition: productData.condition || "Near Mint",
          rarity: productData.rarity || "",
          cardNumber: productData.cardNumber || "",
          quantity: productData.quantity || 1,
          estimatedValue: productData.estimatedValue ? productData.estimatedValue / 100 : 0,
          salePrice: productData.salePrice ? productData.salePrice / 100 : 0,
          forSale: productData.forSale || false,
          isActive: true,
          featuredProduct: false,
          trackQuantity: true,
          continueSellingWhenOutOfStock: false,
          allowBackorders: false,
          description: productData.description || "",
          notes: productData.notes || "",
          personalNotes: productData.personalNotes || "",
          requiresShipping: true,
          allowReviews: true,
          showInSearch: true,
          minimumQuantity: 1,
          tags: [],
        });
        
        if (productData.cardImage) {
          setImagePreview(productData.cardImage);
        }
      }
    }
  }, [product, form]);

  const updateProductMutation = useMutation({
    mutationFn: async (data: ProductEditForm) => {
      const response = await fetch(`/api/admin/products/${productId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          salePrice: data.salePrice ? Math.round(data.salePrice * 100) : null,
          estimatedValue: data.estimatedValue ? Math.round(data.estimatedValue * 100) : null,
          compareAtPrice: data.compareAtPrice ? Math.round(data.compareAtPrice * 100) : null,
          costPrice: data.costPrice ? Math.round(data.costPrice * 100) : null,
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to update product');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product updated successfully!" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/products'] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error updating product", 
        description: error.message, 
        variant: "destructive" 
      });
    },
  });

  const onSubmit = (data: ProductEditForm) => {
    updateProductMutation.mutate({ ...data, tags });
  };

  const addTag = () => {
    if (newTag.trim() && !tags.includes(newTag.trim())) {
      setTags([...tags, newTag.trim()]);
      setNewTag("");
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  if (productLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg">Loading product...</div>
        </div>
      </div>
    );
  }

  if (!product || (Array.isArray(product) && product.length === 0)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <div className="text-lg">Product not found</div>
          <Button 
            variant="outline" 
            onClick={() => window.history.back()}
            className="mt-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  const productData = Array.isArray(product) ? product[0] : product;
  const productOwner = users.find((u: any) => u.id === productData.userId);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.history.back()}
                className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <div>
                <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                  Edit Product
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {productData.cardName} • {productOwner?.email || 'Unknown User'}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(`/product/${productId}`, '_blank')}
              >
                <Eye className="h-4 w-4 mr-2" />
                Preview
              </Button>
              <Button
                type="submit"
                form="product-edit-form"
                disabled={updateProductMutation.isPending}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Save className="h-4 w-4 mr-2" />
                {updateProductMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-3">
            <Form {...form}>
              <form id="product-edit-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <TabsList className="grid w-full grid-cols-5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                    <TabsTrigger value="general" className="flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      General
                    </TabsTrigger>
                    <TabsTrigger value="pricing" className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Pricing
                    </TabsTrigger>
                    <TabsTrigger value="inventory" className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4" />
                      Inventory
                    </TabsTrigger>
                    <TabsTrigger value="seo" className="flex items-center gap-2">
                      <Search className="h-4 w-4" />
                      SEO
                    </TabsTrigger>
                    <TabsTrigger value="advanced" className="flex items-center gap-2">
                      <Settings className="h-4 w-4" />
                      Advanced
                    </TabsTrigger>
                  </TabsList>

                  {/* General Tab */}
                  <TabsContent value="general" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Product Information</CardTitle>
                        <CardDescription>
                          Basic details about your trading card
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <FormField
                            control={form.control}
                            name="cardName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Product Title *</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Enter card name" 
                                    {...field} 
                                    className="font-medium"
                                  />
                                </FormControl>
                                <FormDescription>
                                  This is the main name customers will see
                                </FormDescription>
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
                                  <Input placeholder="Enter set name" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <FormField
                            control={form.control}
                            name="game"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Game *</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select game" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {GAME_OPTIONS.map((game) => (
                                      <SelectItem key={game} value={game}>
                                        {game}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="condition"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Condition *</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select condition" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {CONDITION_OPTIONS.map((condition) => (
                                      <SelectItem key={condition.value} value={condition.value}>
                                        {condition.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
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
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl>
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select rarity" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {RARITY_OPTIONS.map((rarity) => (
                                      <SelectItem key={rarity} value={rarity}>
                                        {rarity}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <FormField
                          control={form.control}
                          name="cardNumber"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Card Number</FormLabel>
                              <FormControl>
                                <Input placeholder="e.g., 001/264" {...field} />
                              </FormControl>
                              <FormDescription>
                                Card number from the set (if applicable)
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="description"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Product Description</FormLabel>
                              <FormControl>
                                <Textarea 
                                  placeholder="Describe the card's features, condition details, or any special notes..."
                                  rows={4}
                                  {...field} 
                                />
                              </FormControl>
                              <FormDescription>
                                This description will be visible to customers
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Tags */}
                        <div className="space-y-3">
                          <Label>Product Tags</Label>
                          <div className="flex flex-wrap gap-2 mb-3">
                            {tags.map((tag) => (
                              <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                                {tag}
                                <button
                                  type="button"
                                  onClick={() => removeTag(tag)}
                                  className="ml-1 hover:text-red-500"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </Badge>
                            ))}
                          </div>
                          <div className="flex gap-2">
                            <Input
                              placeholder="Add a tag..."
                              value={newTag}
                              onChange={(e) => setNewTag(e.target.value)}
                              onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                            />
                            <Button type="button" onClick={addTag} variant="outline">
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                          <p className="text-sm text-gray-500">
                            Add tags to help customers find your product
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* Pricing Tab */}
                  <TabsContent value="pricing" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Pricing</CardTitle>
                        <CardDescription>
                          Set your product pricing and cost information
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <FormField
                            control={form.control}
                            name="salePrice"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Sale Price</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <DollarSign className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                    <Input 
                                      type="number" 
                                      step="0.01" 
                                      placeholder="0.00"
                                      className="pl-10"
                                      {...field}
                                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                    />
                                  </div>
                                </FormControl>
                                <FormDescription>
                                  The price customers will pay
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="compareAtPrice"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Compare at Price</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <DollarSign className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                    <Input 
                                      type="number" 
                                      step="0.01" 
                                      placeholder="0.00"
                                      className="pl-10"
                                      {...field}
                                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                    />
                                  </div>
                                </FormControl>
                                <FormDescription>
                                  Show savings (original/MSRP price)
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <FormField
                            control={form.control}
                            name="costPrice"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Cost per Item</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <DollarSign className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                    <Input 
                                      type="number" 
                                      step="0.01" 
                                      placeholder="0.00"
                                      className="pl-10"
                                      {...field}
                                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                    />
                                  </div>
                                </FormControl>
                                <FormDescription>
                                  Your cost basis for profit calculations
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="estimatedValue"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Market Value</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <DollarSign className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                    <Input 
                                      type="number" 
                                      step="0.01" 
                                      placeholder="0.00"
                                      className="pl-10"
                                      {...field}
                                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                    />
                                  </div>
                                </FormControl>
                                <FormDescription>
                                  Estimated market value for reference
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        {/* Profit Margin Calculator */}
                        {form.watch("salePrice") && form.watch("costPrice") && (
                          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                            <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2">
                              Profit Analysis
                            </h4>
                            <div className="grid grid-cols-3 gap-4 text-sm">
                              <div>
                                <p className="text-gray-600 dark:text-gray-400">Profit</p>
                                <p className="font-medium text-green-600">
                                  ${((form.watch("salePrice") || 0) - (form.watch("costPrice") || 0)).toFixed(2)}
                                </p>
                              </div>
                              <div>
                                <p className="text-gray-600 dark:text-gray-400">Margin</p>
                                <p className="font-medium">
                                  {form.watch("salePrice") ? 
                                    ((((form.watch("salePrice") || 0) - (form.watch("costPrice") || 0)) / (form.watch("salePrice") || 1)) * 100).toFixed(1) + '%'
                                    : '0%'
                                  }
                                </p>
                              </div>
                              <div>
                                <p className="text-gray-600 dark:text-gray-400">Markup</p>
                                <p className="font-medium">
                                  {(form.watch("costPrice") && form.watch("costPrice") > 0) ? 
                                    (((form.watch("salePrice") || 0) - form.watch("costPrice")!) / form.watch("costPrice")! * 100).toFixed(1) + '%'
                                    : '0%'
                                  }
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* Inventory Tab */}
                  <TabsContent value="inventory" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Inventory Tracking</CardTitle>
                        <CardDescription>
                          Manage stock levels and inventory settings
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <FormField
                            control={form.control}
                            name="quantity"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Quantity in Stock</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="number" 
                                    min="0"
                                    {...field}
                                    onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <div className="space-y-4">
                            <FormField
                              control={form.control}
                              name="trackQuantity"
                              render={({ field }) => (
                                <FormItem className="flex items-center justify-between">
                                  <div>
                                    <FormLabel>Track Quantity</FormLabel>
                                    <FormDescription>
                                      Monitor stock levels automatically
                                    </FormDescription>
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
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <FormField
                            control={form.control}
                            name="minimumQuantity"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Minimum Purchase Quantity</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="number" 
                                    min="1"
                                    {...field}
                                    onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                                  />
                                </FormControl>
                                <FormDescription>
                                  Minimum quantity customers can buy
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="maximumQuantity"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Maximum Purchase Quantity</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="number" 
                                    min="1"
                                    placeholder="No limit"
                                    {...field}
                                    onChange={(e) => field.onChange(parseInt(e.target.value) || undefined)}
                                  />
                                </FormControl>
                                <FormDescription>
                                  Maximum quantity customers can buy
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <Separator />

                        <div className="space-y-4">
                          <h4 className="font-medium">When Out of Stock</h4>
                          
                          <FormField
                            control={form.control}
                            name="continueSellingWhenOutOfStock"
                            render={({ field }) => (
                              <FormItem className="flex items-center justify-between">
                                <div>
                                  <FormLabel>Continue Selling</FormLabel>
                                  <FormDescription>
                                    Allow sales when quantity reaches zero
                                  </FormDescription>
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
                            name="allowBackorders"
                            render={({ field }) => (
                              <FormItem className="flex items-center justify-between">
                                <div>
                                  <FormLabel>Allow Backorders</FormLabel>
                                  <FormDescription>
                                    Accept orders for out-of-stock items
                                  </FormDescription>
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
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* SEO Tab */}
                  <TabsContent value="seo" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Search Engine Optimization</CardTitle>
                        <CardDescription>
                          Improve your product's visibility in search results
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <FormField
                          control={form.control}
                          name="seoTitle"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>SEO Title</FormLabel>
                              <FormControl>
                                <Input 
                                  placeholder="Custom title for search engines"
                                  {...field} 
                                />
                              </FormControl>
                              <FormDescription>
                                {field.value?.length || 0}/60 characters. Leave blank to use product title.
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="seoDescription"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>SEO Description</FormLabel>
                              <FormControl>
                                <Textarea 
                                  placeholder="Brief description for search engines..."
                                  rows={3}
                                  {...field} 
                                />
                              </FormControl>
                              <FormDescription>
                                {field.value?.length || 0}/160 characters. Used in search result snippets.
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="searchKeywords"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Search Keywords</FormLabel>
                              <FormControl>
                                <Input 
                                  placeholder="pokemon, charizard, holographic, vintage"
                                  {...field} 
                                />
                              </FormControl>
                              <FormDescription>
                                Comma-separated keywords to help customers find this product
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <div className="space-y-4">
                          <FormField
                            control={form.control}
                            name="showInSearch"
                            render={({ field }) => (
                              <FormItem className="flex items-center justify-between">
                                <div>
                                  <FormLabel>Show in Search Results</FormLabel>
                                  <FormDescription>
                                    Include this product in search results
                                  </FormDescription>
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
                        </div>

                        {/* SEO Preview */}
                        <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                          <h4 className="font-medium mb-3 text-sm text-gray-600 dark:text-gray-400">
                            Search Preview
                          </h4>
                          <div className="space-y-1">
                            <div className="text-blue-600 dark:text-blue-400 text-lg font-medium truncate">
                              {form.watch("seoTitle") || form.watch("cardName") || "Product Title"}
                            </div>
                            <div className="text-green-600 text-sm">
                              yourstore.com/product/{productId}
                            </div>
                            <div className="text-gray-600 dark:text-gray-400 text-sm">
                              {form.watch("seoDescription") || form.watch("description") || "Product description will appear here..."}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* Advanced Tab */}
                  <TabsContent value="advanced" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Product Settings</CardTitle>
                        <CardDescription>
                          Advanced product configuration options
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-4">
                            <h4 className="font-medium">Visibility</h4>
                            
                            <FormField
                              control={form.control}
                              name="isActive"
                              render={({ field }) => (
                                <FormItem className="flex items-center justify-between">
                                  <div>
                                    <FormLabel>Product Status</FormLabel>
                                    <FormDescription>
                                      Make product visible to customers
                                    </FormDescription>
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
                              name="featuredProduct"
                              render={({ field }) => (
                                <FormItem className="flex items-center justify-between">
                                  <div>
                                    <FormLabel>Featured Product</FormLabel>
                                    <FormDescription>
                                      Highlight in featured sections
                                    </FormDescription>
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
                          </div>

                          <div className="space-y-4">
                            <h4 className="font-medium">Customer Features</h4>
                            
                            <FormField
                              control={form.control}
                              name="allowReviews"
                              render={({ field }) => (
                                <FormItem className="flex items-center justify-between">
                                  <div>
                                    <FormLabel>Allow Reviews</FormLabel>
                                    <FormDescription>
                                      Let customers leave reviews
                                    </FormDescription>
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
                          </div>
                        </div>

                        <Separator />

                        <div className="space-y-4">
                          <h4 className="font-medium">Shipping</h4>
                          
                          <FormField
                            control={form.control}
                            name="requiresShipping"
                            render={({ field }) => (
                              <FormItem className="flex items-center justify-between">
                                <div>
                                  <FormLabel>Requires Shipping</FormLabel>
                                  <FormDescription>
                                    Physical product that needs shipping
                                  </FormDescription>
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

                          {form.watch("requiresShipping") && (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                              <FormField
                                control={form.control}
                                name="weight"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Weight (oz)</FormLabel>
                                    <FormControl>
                                      <Input 
                                        type="number" 
                                        step="0.1" 
                                        placeholder="0.0"
                                        {...field}
                                        onChange={(e) => field.onChange(parseFloat(e.target.value) || undefined)}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name="dimensions.length"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Length (in)</FormLabel>
                                    <FormControl>
                                      <Input 
                                        type="number" 
                                        step="0.1" 
                                        placeholder="0.0"
                                        {...field}
                                        onChange={(e) => field.onChange(parseFloat(e.target.value) || undefined)}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name="dimensions.width"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Width (in)</FormLabel>
                                    <FormControl>
                                      <Input 
                                        type="number" 
                                        step="0.1" 
                                        placeholder="0.0"
                                        {...field}
                                        onChange={(e) => field.onChange(parseFloat(e.target.value) || undefined)}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name="dimensions.height"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Height (in)</FormLabel>
                                    <FormControl>
                                      <Input 
                                        type="number" 
                                        step="0.1" 
                                        placeholder="0.0"
                                        {...field}
                                        onChange={(e) => field.onChange(parseFloat(e.target.value) || undefined)}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />
                            </div>
                          )}
                        </div>

                        <Separator />

                        <div className="space-y-4">
                          <h4 className="font-medium">Internal Notes</h4>
                          
                          <FormField
                            control={form.control}
                            name="notes"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Public Notes</FormLabel>
                                <FormControl>
                                  <Textarea 
                                    placeholder="Additional notes visible to customers..."
                                    rows={3}
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="personalNotes"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Private Notes</FormLabel>
                                <FormControl>
                                  <Textarea 
                                    placeholder="Internal notes only visible to you..."
                                    rows={3}
                                    {...field} 
                                  />
                                </FormControl>
                                <FormDescription>
                                  These notes are only visible to you and other admins
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
              </form>
            </Form>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="space-y-6">
              {/* Product Status */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Product Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Status</span>
                    <Badge variant={form.watch("isActive") ? "default" : "secondary"}>
                      {form.watch("isActive") ? "Active" : "Draft"}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Listed for Sale</span>
                    <Badge variant={form.watch("forSale") ? "default" : "outline"}>
                      {form.watch("forSale") ? "Yes" : "No"}
                    </Badge>
                  </div>

                  <FormField
                    control={form.control}
                    name="forSale"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between">
                        <FormLabel className="text-sm font-normal">List for Sale</FormLabel>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              {/* Product Image */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Product Image</CardTitle>
                </CardHeader>
                <CardContent>
                  {imagePreview ? (
                    <div className="space-y-3">
                      <div className="aspect-square bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden">
                        <img 
                          src={imagePreview} 
                          alt="Product" 
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <Button variant="outline" size="sm" className="w-full">
                        <Upload className="h-4 w-4 mr-2" />
                        Change Image
                      </Button>
                    </div>
                  ) : (
                    <div className="aspect-square bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-center">
                      <div className="text-center">
                        <Camera className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                        <p className="text-sm text-gray-500">No image</p>
                        <Button variant="outline" size="sm" className="mt-2">
                          <Upload className="h-4 w-4 mr-2" />
                          Upload
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Quick Stats */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Quick Stats</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Created</span>
                    <span>{new Date(productData.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Last Updated</span>
                    <span>{new Date(productData.updatedAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Owner</span>
                    <span className="truncate">{productOwner?.email?.split('@')[0] || 'Unknown'}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
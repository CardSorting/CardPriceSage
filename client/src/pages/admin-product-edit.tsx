import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { 
  ArrowLeft, 
  Save, 
  Eye, 
  Upload, 
  Camera, 
  Plus, 
  X,
  DollarSign,
  Package,
  Search,
  Settings,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Info
} from "lucide-react";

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
  "Special",
  "Promo"
];

const productEditSchema = z.object({
  cardName: z.string().min(1, "Card name is required"),
  setName: z.string().min(1, "Set name is required"),
  game: z.string().min(1, "Game is required"),
  condition: z.string().min(1, "Condition is required"),
  rarity: z.string().optional(),
  cardNumber: z.string().optional(),
  description: z.string().optional(),
  quantity: z.number().min(1, "Quantity must be at least 1"),
  salePrice: z.number().min(0.01, "Price must be greater than 0"),
  compareAtPrice: z.number().optional(),
  costBasis: z.number().optional(),
  forSale: z.boolean().default(true),
  trackInventory: z.boolean().default(true),
  continueSellingWhenOutOfStock: z.boolean().default(false),
  metaTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  searchEngineHandle: z.string().optional(),
  weight: z.number().optional(),
  length: z.number().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  internalNotes: z.string().optional(),
  allowBackorders: z.boolean().default(false),
  lowStockThreshold: z.number().optional(),
});

type ProductEditForm = z.infer<typeof productEditSchema>;

export default function AdminProductEdit() {
  const [match, params] = useRoute("/admin/product/edit/:productId");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [activeTab, setActiveTab] = useState("general");

  const productId = params?.productId ? parseInt(params.productId) : null;

  const { data: product, isLoading } = useQuery({
    queryKey: ["/api/admin/products", productId],
    enabled: !!productId,
  });

  const form = useForm<ProductEditForm>({
    resolver: zodResolver(productEditSchema),
    defaultValues: {
      cardName: "",
      setName: "",
      game: "",
      condition: "",
      rarity: "",
      cardNumber: "",
      description: "",
      quantity: 1,
      salePrice: 0,
      compareAtPrice: 0,
      costBasis: 0,
      forSale: true,
      trackInventory: true,
      continueSellingWhenOutOfStock: false,
      metaTitle: "",
      metaDescription: "",
      searchEngineHandle: "",
      weight: 0,
      length: 0,
      width: 0,
      height: 0,
      internalNotes: "",
      allowBackorders: false,
      lowStockThreshold: 5,
    },
  });

  useEffect(() => {
    if (product) {
      form.reset({
        cardName: product.cardName || "",
        setName: product.setName || "",
        game: product.game || "",
        condition: product.condition || "",
        rarity: product.rarity || "",
        cardNumber: product.cardNumber || "",
        description: product.notes || "",
        quantity: product.quantity || 1,
        salePrice: product.salePrice || 0,
        compareAtPrice: product.compareAtPrice || 0,
        costBasis: product.costBasis || 0,
        forSale: product.forSale ?? true,
        trackInventory: true,
        continueSellingWhenOutOfStock: false,
        metaTitle: product.metaTitle || "",
        metaDescription: product.metaDescription || "",
        searchEngineHandle: product.searchEngineHandle || "",
        weight: product.weight || 0,
        length: product.length || 0,
        width: product.width || 0,
        height: product.height || 0,
        internalNotes: product.internalNotes || "",
        allowBackorders: false,
        lowStockThreshold: 5,
      });
    }
  }, [product, form]);

  const updateMutation = useMutation({
    mutationFn: async (data: ProductEditForm) => {
      return apiRequest(`/api/admin/products/${productId}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      toast({
        title: "Product Updated",
        description: "The product has been updated successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/products"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update product",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ProductEditForm) => {
    updateMutation.mutate(data);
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

  const calculateProfitMargin = () => {
    const salePrice = form.watch("salePrice") || 0;
    const costBasis = form.watch("costBasis") || 0;
    if (salePrice > 0 && costBasis > 0) {
      return ((salePrice - costBasis) / salePrice * 100).toFixed(1);
    }
    return "0";
  };

  const calculateProfit = () => {
    const salePrice = form.watch("salePrice") || 0;
    const costBasis = form.watch("costBasis") || 0;
    return (salePrice - costBasis).toFixed(2);
  };

  const getSEOScore = () => {
    const title = form.watch("metaTitle") || "";
    const description = form.watch("metaDescription") || "";
    const handle = form.watch("searchEngineHandle") || "";
    
    let score = 0;
    if (title.length >= 30 && title.length <= 60) score += 40;
    else if (title.length > 0) score += 20;
    
    if (description.length >= 120 && description.length <= 160) score += 40;
    else if (description.length > 0) score += 20;
    
    if (handle.length > 3) score += 20;
    
    return score;
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">Product Not Found</h1>
          <p className="text-gray-600 mt-2">The product you're looking for doesn't exist.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Products
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{product.cardName}</h1>
                <p className="text-sm text-gray-500">{product.setName} • {product.game}</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Button variant="outline" size="sm">
                <Eye className="h-4 w-4 mr-2" />
                Preview
              </Button>
              <Button 
                onClick={form.handleSubmit(onSubmit)}
                disabled={updateMutation.isPending}
                size="sm"
              >
                <Save className="h-4 w-4 mr-2" />
                {updateMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-3">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <TabsList className="grid w-full grid-cols-5">
                    <TabsTrigger value="general" className="flex items-center space-x-2">
                      <Info className="h-4 w-4" />
                      <span>General</span>
                    </TabsTrigger>
                    <TabsTrigger value="pricing" className="flex items-center space-x-2">
                      <DollarSign className="h-4 w-4" />
                      <span>Pricing</span>
                    </TabsTrigger>
                    <TabsTrigger value="inventory" className="flex items-center space-x-2">
                      <Package className="h-4 w-4" />
                      <span>Inventory</span>
                    </TabsTrigger>
                    <TabsTrigger value="seo" className="flex items-center space-x-2">
                      <Search className="h-4 w-4" />
                      <span>SEO</span>
                    </TabsTrigger>
                    <TabsTrigger value="advanced" className="flex items-center space-x-2">
                      <Settings className="h-4 w-4" />
                      <span>Advanced</span>
                    </TabsTrigger>
                  </TabsList>

                  {/* General Tab */}
                  <TabsContent value="general" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Basic Information</CardTitle>
                        <CardDescription>
                          Essential product details and specifications
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="cardName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Card Name</FormLabel>
                                <FormControl>
                                  <Input
                                    placeholder="Enter card name"
                                    {...field}
                                  />
                                </FormControl>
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
                                  <Input
                                    placeholder="Enter set name"
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="game"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Game</FormLabel>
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
                                <FormLabel>Condition</FormLabel>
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

                          <FormField
                            control={form.control}
                            name="cardNumber"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Card Number</FormLabel>
                                <FormControl>
                                  <Input
                                    placeholder="e.g., 001/264"
                                    {...field}
                                  />
                                </FormControl>
                                <FormDescription>
                                  Include set number if available
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <FormField
                          control={form.control}
                          name="description"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Description</FormLabel>
                              <FormControl>
                                <Textarea
                                  placeholder="Describe the card condition, notable features, or defects..."
                                  className="min-h-[100px]"
                                  {...field}
                                />
                              </FormControl>
                              <FormDescription>
                                Provide detailed information about the card's condition and any notable features
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Tags Section */}
                        <div className="space-y-2">
                          <Label>Product Tags</Label>
                          <div className="flex flex-wrap gap-2 mb-2">
                            {tags.map((tag) => (
                              <Badge key={tag} variant="secondary" className="flex items-center space-x-1">
                                <span>{tag}</span>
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
                          <div className="flex space-x-2">
                            <Input
                              placeholder="Add a tag"
                              value={newTag}
                              onChange={(e) => setNewTag(e.target.value)}
                              onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                            />
                            <Button type="button" onClick={addTag} variant="outline" size="sm">
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* Pricing Tab */}
                  <TabsContent value="pricing" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Pricing & Profit Analysis</CardTitle>
                        <CardDescription>
                          Set competitive pricing and track profitability
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                                      min="0"
                                      className="pl-9"
                                      placeholder="0.00"
                                      {...field}
                                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                    />
                                  </div>
                                </FormControl>
                                <FormDescription>
                                  Current selling price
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
                                <FormLabel>Compare At Price</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <DollarSign className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                    <Input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      className="pl-9"
                                      placeholder="0.00"
                                      {...field}
                                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                    />
                                  </div>
                                </FormControl>
                                <FormDescription>
                                  Original or MSRP price for reference
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="costBasis"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Cost Basis</FormLabel>
                                <FormControl>
                                  <div className="relative">
                                    <DollarSign className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                    <Input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      className="pl-9"
                                      placeholder="0.00"
                                      {...field}
                                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                    />
                                  </div>
                                </FormControl>
                                <FormDescription>
                                  What you paid for this card
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        {/* Profit Analysis */}
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <h4 className="font-medium text-gray-900 mb-3 flex items-center">
                            <TrendingUp className="h-4 w-4 mr-2" />
                            Profit Analysis
                          </h4>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-sm text-gray-600">Profit Margin</p>
                              <p className="text-2xl font-bold text-green-600">{calculateProfitMargin()}%</p>
                            </div>
                            <div>
                              <p className="text-sm text-gray-600">Profit per Unit</p>
                              <p className="text-2xl font-bold text-green-600">${calculateProfit()}</p>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* Inventory Tab */}
                  <TabsContent value="inventory" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>Inventory Management</CardTitle>
                        <CardDescription>
                          Track stock levels and inventory settings
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <FormField
                            control={form.control}
                            name="quantity"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Stock Quantity</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    min="0"
                                    placeholder="0"
                                    {...field}
                                    onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                                  />
                                </FormControl>
                                <FormDescription>
                                  Current inventory count
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="lowStockThreshold"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Low Stock Alert</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    min="0"
                                    placeholder="5"
                                    {...field}
                                    onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                                  />
                                </FormControl>
                                <FormDescription>
                                  Get notified when stock falls below this level
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <Separator />

                        <div className="space-y-4">
                          <FormField
                            control={form.control}
                            name="trackInventory"
                            render={({ field }) => (
                              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                                <div className="space-y-0.5">
                                  <FormLabel className="text-base">Track Inventory</FormLabel>
                                  <FormDescription>
                                    Enable automatic inventory tracking for this product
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
                            name="continueSellingWhenOutOfStock"
                            render={({ field }) => (
                              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                                <div className="space-y-0.5">
                                  <FormLabel className="text-base">Continue selling when out of stock</FormLabel>
                                  <FormDescription>
                                    Allow customers to purchase this product when inventory reaches zero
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
                              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                                <div className="space-y-0.5">
                                  <FormLabel className="text-base">Allow Backorders</FormLabel>
                                  <FormDescription>
                                    Accept orders for items that are temporarily out of stock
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
                        <CardTitle className="flex items-center justify-between">
                          <span>Search Engine Optimization</span>
                          <div className="flex items-center space-x-2">
                            <span className="text-sm text-gray-600">SEO Score:</span>
                            <Badge variant={getSEOScore() >= 80 ? "success" : getSEOScore() >= 60 ? "warning" : "destructive"}>
                              {getSEOScore()}/100
                            </Badge>
                          </div>
                        </CardTitle>
                        <CardDescription>
                          Optimize your product for search engines and improve visibility
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <FormField
                          control={form.control}
                          name="metaTitle"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center justify-between">
                                <span>Page Title</span>
                                <span className="text-xs text-gray-500">{field.value?.length || 0}/60</span>
                              </FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Enter SEO-friendly page title"
                                  {...field}
                                />
                              </FormControl>
                              <FormDescription>
                                Appears in search results and browser tabs (30-60 characters recommended)
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="metaDescription"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center justify-between">
                                <span>Meta Description</span>
                                <span className="text-xs text-gray-500">{field.value?.length || 0}/160</span>
                              </FormLabel>
                              <FormControl>
                                <Textarea
                                  placeholder="Write a compelling description for search results"
                                  className="min-h-[80px]"
                                  {...field}
                                />
                              </FormControl>
                              <FormDescription>
                                Shows up in search results below the title (120-160 characters recommended)
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="searchEngineHandle"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>URL Handle</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="product-url-slug"
                                  {...field}
                                />
                              </FormControl>
                              <FormDescription>
                                Custom URL path for this product (use hyphens, no spaces)
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* SEO Preview */}
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <h4 className="font-medium text-gray-900 mb-3">Search Preview</h4>
                          <div className="space-y-1">
                            <div className="text-blue-600 hover:underline cursor-pointer text-lg">
                              {form.watch("metaTitle") || product.cardName || "Product Title"}
                            </div>
                            <div className="text-green-700 text-sm">
                              yourstore.com/products/{form.watch("searchEngineHandle") || "product-handle"}
                            </div>
                            <div className="text-gray-600 text-sm">
                              {form.watch("metaDescription") || "Product description will appear here..."}
                            </div>
                          </div>
                        </div>

                        {/* SEO Health Check */}
                        <div className="bg-blue-50 p-4 rounded-lg">
                          <h4 className="font-medium text-blue-900 mb-3 flex items-center">
                            <CheckCircle className="h-4 w-4 mr-2" />
                            SEO Health Check
                          </h4>
                          <div className="space-y-2 text-sm">
                            <div className="flex items-center space-x-2">
                              {form.watch("metaTitle")?.length >= 30 && form.watch("metaTitle")?.length <= 60 ? 
                                <CheckCircle className="h-4 w-4 text-green-500" /> : 
                                <AlertCircle className="h-4 w-4 text-yellow-500" />
                              }
                              <span>Page title length (30-60 characters)</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              {form.watch("metaDescription")?.length >= 120 && form.watch("metaDescription")?.length <= 160 ? 
                                <CheckCircle className="h-4 w-4 text-green-500" /> : 
                                <AlertCircle className="h-4 w-4 text-yellow-500" />
                              }
                              <span>Meta description length (120-160 characters)</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              {form.watch("searchEngineHandle")?.length > 3 ? 
                                <CheckCircle className="h-4 w-4 text-green-500" /> : 
                                <AlertCircle className="h-4 w-4 text-yellow-500" />
                              }
                              <span>URL handle is defined</span>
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
                        <CardTitle>Shipping & Dimensions</CardTitle>
                        <CardDescription>
                          Physical properties for accurate shipping calculations
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <FormField
                            control={form.control}
                            name="weight"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Weight (oz)</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    placeholder="0.0"
                                    {...field}
                                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="length"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Length (in)</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    placeholder="0.0"
                                    {...field}
                                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="width"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Width (in)</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    placeholder="0.0"
                                    {...field}
                                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="height"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Height (in)</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    placeholder="0.0"
                                    {...field}
                                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle>Internal Notes</CardTitle>
                        <CardDescription>
                          Private notes for internal use only
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <FormField
                          control={form.control}
                          name="internalNotes"
                          render={({ field }) => (
                            <FormItem>
                              <FormControl>
                                <Textarea
                                  placeholder="Add internal notes, purchase history, or other private information..."
                                  className="min-h-[100px]"
                                  {...field}
                                />
                              </FormControl>
                              <FormDescription>
                                These notes are only visible to you and other administrators
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
              </form>
            </Form>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Status Card */}
            <Card>
              <CardHeader>
                <CardTitle>Product Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="forSale"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                      <div className="space-y-0.5">
                        <FormLabel className="text-sm">Available for Sale</FormLabel>
                        <FormDescription className="text-xs">
                          Product is visible in marketplace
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
              </CardContent>
            </Card>

            {/* Image Management */}
            <Card>
              <CardHeader>
                <CardTitle>Product Images</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {product.cardImage && (
                  <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                    <img 
                      src={product.cardImage} 
                      alt={product.cardName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" size="sm" className="flex-1">
                    <Upload className="h-4 w-4 mr-2" />
                    Upload
                  </Button>
                  <Button variant="outline" size="sm" className="flex-1">
                    <Camera className="h-4 w-4 mr-2" />
                    Camera
                  </Button>
                </div>
                <Button variant="outline" size="sm" className="w-full">
                  <Upload className="h-4 w-4 mr-2" />
                  Add More Images
                </Button>
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <Card>
              <CardHeader>
                <CardTitle>Quick Stats</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Current Price:</span>
                  <span className="font-medium">${form.watch("salePrice") || 0}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Stock Level:</span>
                  <span className="font-medium">{form.watch("quantity") || 0} units</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Profit Margin:</span>
                  <span className="font-medium text-green-600">{calculateProfitMargin()}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">SEO Score:</span>
                  <span className="font-medium">{getSEOScore()}/100</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
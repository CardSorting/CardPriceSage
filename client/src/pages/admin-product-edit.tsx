import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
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
import { ProductImageGallery } from "@/components/admin/ProductImageGallery";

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
  cardName: z.string().min(1, "Product name is required"),
  setName: z.string().optional(),
  game: z.string().optional(),
  condition: z.string().optional(),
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
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [productImages, setProductImages] = useState<any[]>([]);

  const productId = params?.productId ? parseInt(params.productId) : null;

  const { data: product, isLoading } = useQuery({
    queryKey: [`/api/admin/products/${productId}`],
    enabled: !!productId,
  });

  const productData = product as any;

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

  // Determine if this is a trading card based on existing data or game category
  const isCard = productData?.game && GAME_OPTIONS.includes(productData.game);

  useEffect(() => {
    if (productData) {
      form.reset({
        cardName: productData.cardName || "",
        setName: productData.setName || "",
        game: productData.game || "",
        condition: productData.condition || "",
        rarity: productData.rarity || "",
        cardNumber: productData.cardNumber || "",
        description: productData.notes || productData.description || "",
        quantity: productData.quantity || 1,
        salePrice: productData.salePrice || 0,
        compareAtPrice: productData.compareAtPrice || 0,
        costBasis: productData.costBasis || 0,
        forSale: productData.forSale ?? true,
        trackInventory: true,
        continueSellingWhenOutOfStock: false,
        metaTitle: productData.metaTitle || "",
        metaDescription: productData.metaDescription || "",
        searchEngineHandle: productData.searchEngineHandle || "",
        weight: productData.weight || 0,
        length: productData.length || 0,
        width: productData.width || 0,
        height: productData.height || 0,
        internalNotes: productData.internalNotes || "",
        allowBackorders: false,
        lowStockThreshold: 5,
      });

      // Initialize product images from existing data
      if (productData.cardImage) {
        const existingImages = [{
          id: 'existing-image',
          url: `/api/cards/${productData.id}/image`,
          alt: productData.cardName || 'Product image',
          isPrimary: true,
          position: 0
        }];
        setProductImages(existingImages);
      } else {
        // Clear images if no cardImage in product data
        setProductImages([]);
      }
    }
  }, [productData, form]);

  const updateMutation = useMutation({
    mutationFn: async (data: ProductEditForm) => {
      return apiRequest("PATCH", `/api/admin/products/${productId}`, data);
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
    // Include image data in the submission
    const formDataWithImages = {
      ...data,
      images: productImages,
      primaryImage: productImages.find(img => img.isPrimary)?.url || productImages[0]?.url || null
    };
    updateMutation.mutate(formDataWithImages);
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

  const getBackNavigationPath = () => {
    if (productData?.userId && productData?.game) {
      // Navigate to the specific store and category
      return `/admin/store/${productData.userId}/category/${encodeURIComponent(productData.game)}`;
    }
    // Fallback to general admin dashboard
    return '/admin';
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

  if (!productData) {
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
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setLocation(getBackNavigationPath())}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Products
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{productData?.cardName || "Product"}</h1>
                <p className="text-sm text-gray-500">{productData?.setName || ""} • {productData?.game || ""}</p>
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
                {/* Product Images Section */}
                <ProductImageGallery
                  productId={productId || undefined}
                  images={productImages}
                  onImagesChange={setProductImages}
                  maxImages={10}
                  maxFileSize={10}
                />

                {/* Basic Information Section */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Info className="h-5 w-5 mr-2" />
                      Basic Information
                    </CardTitle>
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
                            <FormLabel>{isCard ? "Card Name" : "Product Name"}</FormLabel>
                            <FormControl>
                              <Input placeholder={isCard ? "Enter card name" : "Enter product name"} {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {isCard && (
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
                      )}

                      {isCard && (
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
                      )}

                      {isCard && (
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
                      )}

                      {isCard && (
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
                      )}

                      {isCard && (
                        <FormField
                          control={form.control}
                          name="cardNumber"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Card Number</FormLabel>
                              <FormControl>
                                <Input placeholder="Enter card number" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}

                      <FormField
                        control={form.control}
                        name="quantity"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Quantity</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                min="1" 
                                {...field} 
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem className="md:col-span-2">
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Enter product description"
                                className="min-h-[100px]"
                                {...field} 
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Pricing Section */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <DollarSign className="h-5 w-5 mr-2" />
                      Pricing & Financial
                    </CardTitle>
                    <CardDescription>
                      Set pricing, costs, and profit margins
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <FormField
                        control={form.control}
                        name="salePrice"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Sale Price</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                step="0.01" 
                                min="0" 
                                placeholder="0.00"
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
                        name="compareAtPrice"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Compare At Price</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                step="0.01" 
                                min="0" 
                                placeholder="0.00"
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
                        name="costBasis"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Cost Basis</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                step="0.01" 
                                min="0" 
                                placeholder="0.00"
                                {...field} 
                                onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Profit Summary */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
                      <div>
                        <Label className="text-sm font-medium text-gray-600">Profit Margin</Label>
                        <p className="text-2xl font-bold text-green-600">{calculateProfitMargin()}%</p>
                      </div>
                      <div>
                        <Label className="text-sm font-medium text-gray-600">Profit Amount</Label>
                        <p className="text-2xl font-bold text-green-600">${calculateProfit()}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Inventory & Fulfillment */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Package className="h-5 w-5 mr-2" />
                      Inventory & Fulfillment
                    </CardTitle>
                    <CardDescription>
                      Manage inventory tracking and fulfillment options
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <FormField
                          control={form.control}
                          name="forSale"
                          render={({ field }) => (
                            <FormItem className="flex items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Available for Sale</FormLabel>
                                <FormDescription>
                                  Make this product available for customers to purchase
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
                          name="trackInventory"
                          render={({ field }) => (
                            <FormItem className="flex items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Track Inventory</FormLabel>
                                <FormDescription>
                                  Keep track of inventory levels for this product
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
                            <FormItem className="flex items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Continue Selling When Out of Stock</FormLabel>
                                <FormDescription>
                                  Allow customers to purchase even when inventory is 0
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
                        <FormField
                          control={form.control}
                          name="allowBackorders"
                          render={({ field }) => (
                            <FormItem className="flex items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Allow Backorders</FormLabel>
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

                        <FormField
                          control={form.control}
                          name="lowStockThreshold"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Low Stock Threshold</FormLabel>
                              <FormControl>
                                <Input 
                                  type="number" 
                                  min="0" 
                                  placeholder="5"
                                  {...field} 
                                  onChange={(e) => field.onChange(parseInt(e.target.value) || 5)}
                                />
                              </FormControl>
                              <FormDescription>
                                Get notified when inventory falls below this number
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* SEO & Metadata */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <div className="flex items-center">
                        <Search className="h-5 w-5 mr-2" />
                        SEO & Search Engine Optimization
                      </div>
                      <Badge variant={getSEOScore() >= 80 ? "default" : getSEOScore() >= 50 ? "secondary" : "destructive"}>
                        SEO Score: {getSEOScore()}/100
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      Optimize your product for search engines and social media
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 gap-4">
                      <FormField
                        control={form.control}
                        name="metaTitle"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Meta Title</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter SEO title (30-60 characters)" {...field} />
                            </FormControl>
                            <FormDescription>
                              {field.value?.length || 0}/60 characters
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
                            <FormLabel>Meta Description</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Enter SEO description (120-160 characters)"
                                className="min-h-[80px]"
                                {...field} 
                              />
                            </FormControl>
                            <FormDescription>
                              {field.value?.length || 0}/160 characters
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
                            <FormLabel>Search Engine Handle</FormLabel>
                            <FormControl>
                              <Input placeholder="product-url-handle" {...field} />
                            </FormControl>
                            <FormDescription>
                              URL-friendly version of product name
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Shipping & Dimensions */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Package className="h-5 w-5 mr-2" />
                      Shipping & Dimensions
                    </CardTitle>
                    <CardDescription>
                      Physical specifications for shipping calculations
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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

                {/* Internal Notes */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Settings className="h-5 w-5 mr-2" />
                      Internal Notes
                    </CardTitle>
                    <CardDescription>
                      Private notes visible only to administrators
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <FormField
                      control={form.control}
                      name="internalNotes"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Internal Notes</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Enter internal notes, supplier info, special handling instructions..."
                              className="min-h-[100px]"
                              {...field} 
                            />
                          </FormControl>
                          <FormDescription>
                            These notes are only visible to administrators and will not be shown to customers
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </CardContent>
                </Card>
              </form>
            </Form>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button 
                  variant="outline" 
                  className="w-full justify-start"
                  onClick={() => window.open(`/product/${productId}`, '_blank')}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  Preview Product
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  <Upload className="h-4 w-4 mr-2" />
                  Upload Image
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  <TrendingUp className="h-4 w-4 mr-2" />
                  View Analytics
                </Button>
              </CardContent>
            </Card>

            {/* Product Status */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Product Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Status</span>
                  <Badge variant={productData?.forSale ? "default" : "secondary"}>
                    {productData?.forSale ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Created</span>
                  <span className="text-sm font-medium">
                    {productData?.createdAt ? new Date(productData.createdAt).toLocaleDateString() : "Unknown"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Last Updated</span>
                  <span className="text-sm font-medium">
                    {productData?.updatedAt ? new Date(productData.updatedAt).toLocaleDateString() : "Unknown"}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Tags */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Tags</CardTitle>
                <CardDescription>Add tags to organize and categorize this product</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                      {tag}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-auto p-0 text-gray-500 hover:text-gray-700"
                        onClick={() => removeTag(tag)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add tag..."
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && addTag()}
                  />
                  <Button onClick={addTag} size="sm">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { 
  ArrowLeft, 
  Save, 
  Eye, 
  Upload, 
  Plus, 
  X,
  DollarSign,
  Package,
  Search,
  Settings,
  TrendingUp,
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

export default function AdminProductEditDemo() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [tags, setTags] = useState<string[]>(['Trading Card', 'Pokemon', 'Collectible']);
  const [newTag, setNewTag] = useState("");
  const [productImages, setProductImages] = useState<any[]>([]);

  // Mock product data for demonstration
  const mockProductData = {
    id: 18,
    cardName: "Charizard ex",
    setName: "Base Set",
    game: "Pokemon",
    condition: "Near Mint",
    rarity: "Ultra Rare",
    cardNumber: "150/165",
    description: "Powerful Fire-type Pokemon card in excellent condition",
    quantity: 1,
    salePrice: 89.99,
    compareAtPrice: 120.00,
    costBasis: 45.00,
    forSale: true,
    cardImage: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
  };

  const form = useForm<ProductEditForm>({
    resolver: zodResolver(productEditSchema),
    defaultValues: {
      cardName: mockProductData.cardName,
      setName: mockProductData.setName,
      game: mockProductData.game,
      condition: mockProductData.condition,
      rarity: mockProductData.rarity,
      cardNumber: mockProductData.cardNumber,
      description: mockProductData.description,
      quantity: mockProductData.quantity,
      salePrice: mockProductData.salePrice,
      compareAtPrice: mockProductData.compareAtPrice,
      costBasis: mockProductData.costBasis,
      forSale: mockProductData.forSale,
      trackInventory: true,
      continueSellingWhenOutOfStock: false,
      metaTitle: `${mockProductData.cardName} - ${mockProductData.setName}`,
      metaDescription: `Buy ${mockProductData.cardName} from ${mockProductData.setName} in ${mockProductData.condition} condition`,
      searchEngineHandle: "charizard-ex-base-set",
      weight: 0.1,
      length: 3.5,
      width: 2.5,
      height: 0.1,
      internalNotes: "High-value card, handle with care",
      allowBackorders: false,
      lowStockThreshold: 1,
    },
  });

  // Initialize with existing image
  useEffect(() => {
    if (mockProductData.cardImage) {
      const existingImages = [{
        id: 'existing-image',
        url: mockProductData.cardImage,
        alt: mockProductData.cardName,
        isPrimary: true,
        position: 0
      }];
      setProductImages(existingImages);
    }
  }, []);

  const isCard = mockProductData.game && GAME_OPTIONS.includes(mockProductData.game);

  const onSubmit = (data: ProductEditForm) => {
    const formDataWithImages = {
      ...data,
      images: productImages,
      primaryImage: productImages.find(img => img.isPrimary)?.url || productImages[0]?.url || null
    };
    
    toast({
      title: "Product Updated",
      description: "The product has been updated successfully (Demo Mode)",
    });
    
    console.log("Form data with images:", formDataWithImages);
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
                onClick={() => setLocation('/admin')}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Products
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{mockProductData.cardName}</h1>
                <p className="text-sm text-gray-500">{mockProductData.setName} • {mockProductData.game}</p>
                <Badge variant="outline" className="mt-1">Demo Mode</Badge>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Button variant="outline" size="sm">
                <Eye className="h-4 w-4 mr-2" />
                Preview
              </Button>
              <Button 
                onClick={form.handleSubmit(onSubmit)}
                size="sm"
              >
                <Save className="h-4 w-4 mr-2" />
                Save Changes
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
                  productId={mockProductData.id}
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
                        <p className="text-sm font-medium text-gray-600">Profit Margin</p>
                        <p className="text-2xl font-bold text-green-600">{calculateProfitMargin()}%</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-600">Profit Amount</p>
                        <p className="text-2xl font-bold text-green-600">${calculateProfit()}</p>
                      </div>
                    </div>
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
                <Button variant="outline" className="w-full justify-start">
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
                  <Badge variant="default">Active</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Created</span>
                  <span className="text-sm font-medium">Dec 15, 2024</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Last Updated</span>
                  <span className="text-sm font-medium">Dec 22, 2024</span>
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
import { UseFormReturn } from "react-hook-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";

interface SEOTabProps {
  form: UseFormReturn<any>;
  productId: string;
}

export function SEOTab({ form, productId }: SEOTabProps) {
  const seoTitle = form.watch("seoTitle");
  const seoDescription = form.watch("seoDescription");
  const cardName = form.watch("cardName");
  const description = form.watch("description");

  return (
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
                  maxLength={60}
                  {...field} 
                />
              </FormControl>
              <FormDescription>
                <span className={field.value?.length > 50 ? 'text-orange-600' : 'text-gray-500'}>
                  {field.value?.length || 0}/60 characters.
                </span> Leave blank to use product title.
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
                  maxLength={160}
                  {...field} 
                />
              </FormControl>
              <FormDescription>
                <span className={field.value?.length > 140 ? 'text-orange-600' : 'text-gray-500'}>
                  {field.value?.length || 0}/160 characters.
                </span> Used in search result snippets.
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
              {seoTitle || cardName || "Product Title"}
            </div>
            <div className="text-green-600 text-sm">
              yourstore.com/product/{productId}
            </div>
            <div className="text-gray-600 dark:text-gray-400 text-sm line-clamp-2">
              {seoDescription || description || "Product description will appear here..."}
            </div>
          </div>
        </div>

        {/* SEO Score */}
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-3">
            SEO Health Score
          </h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Title Length</span>
              <span className={`font-medium ${
                (seoTitle || cardName)?.length >= 30 && (seoTitle || cardName)?.length <= 60 
                  ? 'text-green-600' : 'text-orange-600'
              }`}>
                {(seoTitle || cardName)?.length >= 30 && (seoTitle || cardName)?.length <= 60 ? 'Good' : 'Needs Work'}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span>Description Length</span>
              <span className={`font-medium ${
                (seoDescription || description)?.length >= 120 && (seoDescription || description)?.length <= 160 
                  ? 'text-green-600' : 'text-orange-600'
              }`}>
                {(seoDescription || description)?.length >= 120 && (seoDescription || description)?.length <= 160 ? 'Good' : 'Needs Work'}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span>Keywords Provided</span>
              <span className={`font-medium ${
                form.watch("searchKeywords")?.length > 0 ? 'text-green-600' : 'text-orange-600'
              }`}>
                {form.watch("searchKeywords")?.length > 0 ? 'Good' : 'Missing'}
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
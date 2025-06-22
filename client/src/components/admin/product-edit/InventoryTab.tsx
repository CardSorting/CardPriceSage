import { UseFormReturn } from "react-hook-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";

interface InventoryTabProps {
  form: UseFormReturn<any>;
}

export function InventoryTab({ form }: InventoryTabProps) {
  const quantity = form.watch("quantity") || 0;
  const trackQuantity = form.watch("trackQuantity");

  return (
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
                <FormDescription>
                  Current available inventory count
                </FormDescription>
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

        {/* Stock Status Indicator */}
        {trackQuantity && (
          <div className="p-4 rounded-lg border">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Stock Status</span>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${
                  quantity > 10 ? 'bg-green-500' :
                  quantity > 5 ? 'bg-yellow-500' :
                  quantity > 0 ? 'bg-orange-500' : 'bg-red-500'
                }`} />
                <span className="text-sm">
                  {quantity > 10 ? 'In Stock' :
                   quantity > 5 ? 'Low Stock' :
                   quantity > 0 ? 'Very Low' : 'Out of Stock'}
                </span>
              </div>
            </div>
          </div>
        )}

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

        {/* Inventory Insights */}
        {trackQuantity && (
          <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-3">
              Inventory Insights
            </h4>
            <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
              {quantity === 0 && (
                <p className="text-red-600">
                  ⚠ Product is out of stock. Consider restocking soon.
                </p>
              )}
              {quantity > 0 && quantity <= 5 && (
                <p className="text-orange-600">
                  ⚠ Low inventory. Consider reordering when stock drops below 5 units.
                </p>
              )}
              {quantity > 20 && (
                <p className="text-blue-600">
                  💡 High inventory level. Monitor for slow-moving stock.
                </p>
              )}
              {form.watch("maximumQuantity") && form.watch("maximumQuantity") < quantity && (
                <p className="text-amber-600">
                  ⚠ Maximum purchase quantity is less than available stock.
                </p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
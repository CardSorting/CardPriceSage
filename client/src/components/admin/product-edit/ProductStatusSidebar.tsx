import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { FormField, FormItem, FormLabel, FormControl } from "@/components/ui/form";
import { UseFormReturn } from "react-hook-form";

interface ProductStatusSidebarProps {
  form: UseFormReturn<any>;
  productData: any;
  ownerEmail: string;
}

export function ProductStatusSidebar({ form, productData, ownerEmail }: ProductStatusSidebarProps) {
  return (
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
            <span className="truncate">{ownerEmail?.split('@')[0] || 'Unknown'}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
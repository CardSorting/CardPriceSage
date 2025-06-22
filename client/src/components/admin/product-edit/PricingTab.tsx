import { UseFormReturn } from "react-hook-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { DollarSign } from "lucide-react";

interface PricingTabProps {
  form: UseFormReturn<any>;
}

export function PricingTab({ form }: PricingTabProps) {
  const salePrice = form.watch("salePrice") || 0;
  const costPrice = form.watch("costPrice") || 0;
  const compareAtPrice = form.watch("compareAtPrice") || 0;

  const profit = salePrice - costPrice;
  const margin = salePrice > 0 ? ((profit / salePrice) * 100) : 0;
  const markup = costPrice > 0 ? ((profit / costPrice) * 100) : 0;
  const savings = compareAtPrice > salePrice ? compareAtPrice - salePrice : 0;
  const savingsPercent = compareAtPrice > 0 ? ((savings / compareAtPrice) * 100) : 0;

  return (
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

        {/* Pricing Analysis */}
        {salePrice > 0 && (
          <div className="space-y-4">
            {/* Profit Analysis */}
            {costPrice > 0 && (
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-3">
                  Profit Analysis
                </h4>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600 dark:text-gray-400">Profit</p>
                    <p className={`font-medium ${profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      ${profit.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600 dark:text-gray-400">Margin</p>
                    <p className="font-medium">
                      {margin.toFixed(1)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600 dark:text-gray-400">Markup</p>
                    <p className="font-medium">
                      {markup.toFixed(1)}%
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Savings Display */}
            {compareAtPrice > salePrice && (
              <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <h4 className="font-medium text-green-900 dark:text-green-100 mb-3">
                  Customer Savings
                </h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600 dark:text-gray-400">Savings Amount</p>
                    <p className="font-medium text-green-600">
                      ${savings.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600 dark:text-gray-400">Discount</p>
                    <p className="font-medium text-green-600">
                      {savingsPercent.toFixed(1)}% off
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Pricing Recommendations */}
            <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-3">
                Pricing Insights
              </h4>
              <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                {margin < 20 && costPrice > 0 && (
                  <p className="text-amber-600">
                    ⚠ Low profit margin. Consider increasing the sale price.
                  </p>
                )}
                {margin >= 50 && (
                  <p className="text-green-600">
                    ✓ Healthy profit margin for sustainable business.
                  </p>
                )}
                {compareAtPrice > 0 && savingsPercent > 30 && (
                  <p className="text-blue-600">
                    💡 High discount may attract more customers.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { TrendingUp, Store, Download, RotateCcw, AlertCircle, Package } from "lucide-react";
import { type PriceData } from "@shared/schema";
import { cn } from "@/lib/utils";
import { Link } from "wouter";

interface PriceAnalysisProps {
  pricing?: PriceData;
  onExport?: () => void;
  onReset?: () => void;
  className?: string;
}

export function PriceAnalysis({ pricing, onExport, onReset, className }: PriceAnalysisProps) {
  if (!pricing) {
    return null;
  }

  // Check if pricing data indicates API access is needed
  if (pricing.current === 0 && pricing.sources?.[0]?.platform?.includes('API Required')) {
    return (
      <Card className={cn("p-6", className)}>
        <div className="text-center">
          <AlertCircle className="h-12 w-12 mx-auto mb-4 text-orange-500" />
          <h3 className="text-lg font-semibold mb-2">Authentic Pricing Unavailable</h3>
          <p className="text-muted-foreground mb-4">
            Real-time pricing requires direct access to TCGPlayer's pricing database.
          </p>
          <div className="text-sm text-muted-foreground space-y-1">
            <p>Search results contain product URLs but not pricing data.</p>
            <p>TCGPlayer API credentials needed for authentic pricing.</p>
          </div>
          {onReset && (
            <Button onClick={onReset} variant="outline" className="mt-4">
              <RotateCcw className="h-4 w-4 mr-2" />
              Try Another Card
            </Button>
          )}
        </div>
      </Card>
    );
  }

  const formatPrice = (price: number) => `$${price.toFixed(2)}`;

  return (
    <Card className={className}>
      <CardContent className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <TrendingUp className="text-blue-600 mr-2" size={20} />
          Market Price Analysis
        </h3>

        {/* Current Market Price */}
        <div className="bg-gradient-to-r from-green-500 to-emerald-600 rounded-xl p-6 text-white mb-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-100">Current Market Value</p>
              <div className="flex items-baseline space-x-2">
                <span className="text-4xl font-bold">{formatPrice(pricing.current)}</span>
                <span className="text-green-200">USD</span>
              </div>
            </div>
            <div className="text-right">
              <div className="flex items-center text-green-100">
                <TrendingUp size={16} className="mr-1" />
                <span>Market Rate</span>
              </div>
              <p className="text-sm text-green-200">Live pricing</p>
            </div>
          </div>
        </div>

        {/* Price Range */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="text-center p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-500 mb-1">Low</p>
            <p className="text-lg font-bold text-gray-900">{formatPrice(pricing.range.low)}</p>
          </div>
          <div className="text-center p-4 bg-blue-50 rounded-lg border-2 border-blue-200">
            <p className="text-sm text-blue-600 mb-1">Average</p>
            <p className="text-lg font-bold text-blue-600">{formatPrice(pricing.current)}</p>
          </div>
          <div className="text-center p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-500 mb-1">High</p>
            <p className="text-lg font-bold text-gray-900">{formatPrice(pricing.range.high)}</p>
          </div>
        </div>

        {/* Price Sources */}
        <div className="space-y-3 mb-6">
          <h4 className="font-medium text-gray-900">Recent Sales Data</h4>
          <div className="space-y-2">
            {pricing.sources.map((source, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <Store className="text-gray-400" size={16} />
                  <div>
                    <p className="font-medium text-gray-900">{source.platform}</p>
                    <p className="text-sm text-gray-500">{source.date}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-gray-900">{formatPrice(source.price)}</p>
                  <p className="text-xs text-gray-500">{source.condition}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Confidence Score */}
        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium text-blue-900">Price Confidence</span>
            <span className="font-bold text-blue-900">{pricing.confidence}%</span>
          </div>
          <Progress value={pricing.confidence} className="w-full mb-2" />
          <p className="text-sm text-blue-700">
            Based on {pricing.sources.length} source{pricing.sources.length !== 1 ? 's' : ''} and market data
          </p>
        </div>

        {/* Inventory Notice */}
        <div className="p-4 bg-green-50 rounded-lg border border-green-200 mb-6">
          <div className="flex items-center space-x-2">
            <TrendingUp className="text-green-600" size={16} />
            <span className="font-medium text-green-900">Card listed for sale</span>
          </div>
          <p className="text-sm text-green-700 mt-1">
            This card has been automatically added to your seller inventory and listed at market price.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Link href="/manage">
            <Button className="w-full bg-blue-600 text-white hover:bg-blue-700">
              <TrendingUp size={16} className="mr-2" />
              View in Seller Dashboard
            </Button>
          </Link>
          <Button 
            onClick={onExport}
            variant="outline"
            className="w-full"
          >
            <Download size={16} className="mr-2" />
            Export Report
          </Button>
          <Button 
            onClick={onReset}
            variant="outline"
            className="w-full"
          >
            <RotateCcw size={16} className="mr-2" />
            Analyze Another
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

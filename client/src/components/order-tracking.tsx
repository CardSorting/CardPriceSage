import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { 
  Package, 
  Truck, 
  CheckCircle, 
  Clock, 
  MapPin,
  Calendar,
  Star,
  MessageSquare,
  Copy,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  User,
  ShieldCheck,
  Zap
} from "lucide-react";

interface OrderTrackingProps {
  order: {
    id: number;
    status: string;
    trackingNumber?: string;
    estimatedDelivery?: string;
    createdAt: string;
    updatedAt: string;
    shippingAddress?: {
      name: string;
      address1: string;
      city: string;
      state: string;
      zipCode: string;
    };
    sellerName?: string;
    sellerRating?: number;
  };
  className?: string;
}

const trackingSteps = [
  {
    key: 'pending',
    title: 'Order Placed',
    description: 'Your order has been received and is being processed',
    icon: Clock,
    color: 'text-amber-600',
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200'
  },
  {
    key: 'confirmed',
    title: 'Order Confirmed',
    description: 'Seller has confirmed your order and is preparing shipment',
    icon: CheckCircle,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200'
  },
  {
    key: 'shipped',
    title: 'Shipped',
    description: 'Your order is on its way to you',
    icon: Truck,
    color: 'text-purple-600',
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-200'
  },
  {
    key: 'delivered',
    title: 'Delivered',
    description: 'Your order has been successfully delivered',
    icon: Package,
    color: 'text-emerald-600',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200'
  }
];

export function OrderTracking({ order, className = "" }: OrderTrackingProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [animationProgress, setAnimationProgress] = useState(0);

  useEffect(() => {
    const stepIndex = trackingSteps.findIndex(step => step.key === order.status);
    setCurrentStepIndex(stepIndex >= 0 ? stepIndex : 0);
    
    // Animate progress bar
    const timer = setTimeout(() => {
      const progress = stepIndex >= 0 ? ((stepIndex + 1) / trackingSteps.length) * 100 : 25;
      setAnimationProgress(progress);
    }, 300);

    return () => clearTimeout(timer);
  }, [order.status]);

  const copyTrackingNumber = () => {
    if (order.trackingNumber) {
      navigator.clipboard.writeText(order.trackingNumber);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <Card className={`overflow-hidden border-0 shadow-xl bg-white/95 dark:bg-slate-800/95 backdrop-blur-xl ${className}`}>
      <CardHeader className="bg-gradient-to-r from-slate-50/80 to-blue-50/80 dark:from-slate-700/50 dark:to-slate-600/50 border-b border-slate-200/50 dark:border-slate-700/50 pb-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <CardTitle className="text-2xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 dark:from-white dark:to-blue-200 bg-clip-text text-transparent">
              Order Tracking
            </CardTitle>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Real-time updates for Order #{order.id}
            </p>
          </div>
          
          {order.trackingNumber && (
            <div className="flex items-center gap-3">
              <div className="bg-white/80 dark:bg-slate-800/80 rounded-xl px-4 py-2 border border-slate-200/50 dark:border-slate-700/50">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Tracking Number</div>
                <div className="text-sm font-mono font-semibold text-slate-900 dark:text-white">
                  {order.trackingNumber}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={copyTrackingNumber}
                className="bg-white/50 dark:bg-slate-800/50"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-8">
        <div className="space-y-8">
          {/* Progress Overview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Delivery Progress
              </span>
              <span className="text-sm text-slate-500 dark:text-slate-400">
                {Math.round(animationProgress)}% Complete
              </span>
            </div>
            <div className="relative">
              <Progress 
                value={animationProgress} 
                className="h-3 bg-slate-100 dark:bg-slate-700"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-emerald-500 rounded-full opacity-20 animate-pulse" />
            </div>
          </div>

          {/* Tracking Steps */}
          <div className="space-y-6">
            {trackingSteps.map((step, index) => {
              const isActive = index === currentStepIndex;
              const isCompleted = index < currentStepIndex;
              const isPending = index > currentStepIndex;
              const Icon = step.icon;

              return (
                <div
                  key={step.key}
                  className={`relative flex items-start gap-4 p-4 rounded-2xl transition-all duration-500 ${
                    isActive 
                      ? `${step.bgColor} ${step.borderColor} border-2 scale-[1.02] shadow-lg` 
                      : isCompleted
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700/50'
                      : 'bg-slate-50/50 dark:bg-slate-700/30 border border-slate-200/50 dark:border-slate-700/50'
                  }`}
                >
                  {/* Step Icon */}
                  <div className={`relative flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg transition-all duration-500 ${
                    isActive
                      ? `${step.bgColor} ${step.color} scale-110`
                      : isCompleted
                      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-800/50 dark:text-emerald-400'
                      : 'bg-slate-200 text-slate-400 dark:bg-slate-600 dark:text-slate-500'
                  }`}>
                    <Icon className="w-6 h-6" />
                    {isActive && (
                      <div className="absolute inset-0 rounded-2xl bg-current opacity-20 animate-pulse" />
                    )}
                    {isCompleted && (
                      <div className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center">
                        <CheckCircle2 className="w-3 h-3 text-white" />
                      </div>
                    )}
                  </div>

                  {/* Step Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className={`font-semibold transition-colors duration-300 ${
                        isActive 
                          ? step.color 
                          : isCompleted
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}>
                        {step.title}
                      </h4>
                      {isActive && (
                        <Badge className={`${step.bgColor} ${step.color} border-0 animate-pulse`}>
                          Current
                        </Badge>
                      )}
                      {isCompleted && (
                        <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-800/50 dark:text-emerald-400 border-0">
                          Completed
                        </Badge>
                      )}
                    </div>
                    <p className={`text-sm transition-colors duration-300 ${
                      isActive || isCompleted
                        ? 'text-slate-600 dark:text-slate-300'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}>
                      {step.description}
                    </p>
                    
                    {/* Show timestamp for completed or active steps */}
                    {(isActive || isCompleted) && (
                      <div className="flex items-center gap-2 mt-3 text-xs text-slate-500 dark:text-slate-400">
                        <Calendar className="w-3 h-3" />
                        <span>
                          {isActive ? `Updated ${formatDate(order.updatedAt)}` : `Completed ${formatDate(order.updatedAt)}`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Connection Line */}
                  {index < trackingSteps.length - 1 && (
                    <div className={`absolute left-10 top-16 w-0.5 h-8 transition-colors duration-500 ${
                      index < currentStepIndex 
                        ? 'bg-emerald-400 dark:bg-emerald-500' 
                        : 'bg-slate-200 dark:bg-slate-600'
                    }`} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Shipping Information */}
          {order.shippingAddress && (
            <div className="bg-gradient-to-r from-blue-50/50 to-indigo-50/50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl p-6 border border-blue-200/50 dark:border-blue-700/50">
              <h4 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-600" />
                Delivery Address
              </h4>
              <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
                <p className="font-medium text-slate-900 dark:text-white">{order.shippingAddress.name}</p>
                <p>{order.shippingAddress.address1}</p>
                <p>{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.zipCode}</p>
              </div>
              
              {order.estimatedDelivery && (
                <div className="mt-4 pt-4 border-t border-blue-200/50 dark:border-blue-700/50">
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="w-4 h-4 text-blue-600" />
                    <span className="text-slate-600 dark:text-slate-400">Estimated Delivery:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatDate(order.estimatedDelivery)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Seller Information */}
          {order.sellerName && (
            <div className="bg-gradient-to-r from-slate-50/50 to-gray-50/50 dark:from-slate-700/30 dark:to-slate-600/30 rounded-2xl p-6 border border-slate-200/50 dark:border-slate-700/50">
              <h4 className="font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <User className="w-5 h-5 text-slate-600" />
                Seller Information
              </h4>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                    <User className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{order.sellerName}</p>
                    {order.sellerRating && (
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                        <span className="text-sm text-slate-600 dark:text-slate-400">{order.sellerRating} rating</span>
                      </div>
                    )}
                  </div>
                </div>
                <Button variant="outline" size="sm" className="bg-white/50 dark:bg-slate-800/50">
                  <MessageSquare className="w-4 h-4 mr-2" />
                  Contact
                </Button>
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="flex flex-wrap gap-3">
            {order.trackingNumber && (
              <Button variant="outline" className="flex-1 bg-white/50 dark:bg-slate-800/50">
                <ExternalLink className="w-4 h-4 mr-2" />
                Track with Carrier
              </Button>
            )}
            <Button variant="outline" className="flex-1 bg-white/50 dark:bg-slate-800/50">
              <AlertCircle className="w-4 h-4 mr-2" />
              Report Issue
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
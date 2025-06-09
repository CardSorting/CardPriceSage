import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useLocation, Link } from "wouter";
import { 
  Zap, 
  CheckCircle, 
  Shield, 
  Clock, 
  CreditCard, 
  ArrowRight,
  Building,
  DollarSign,
  Globe,
  Smartphone,
  RefreshCw,
  ExternalLink
} from "lucide-react";

export default function StripeOnboarding() {
  const [location, setLocation] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Check for setup completion from URL params
  const urlParams = new URLSearchParams(window.location.search);
  const setupComplete = urlParams.get('setup') === 'complete';
  const refreshNeeded = urlParams.get('refresh') === 'true';

  // Stripe Connect status query
  const { data: stripeStatus, isLoading: stripeStatusLoading, refetch } = useQuery({
    queryKey: ["/api/stripe/connect-status"],
    enabled: !!user
  });

  // Stripe Connect account setup mutation
  const stripeConnectMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/stripe/connect-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to setup Stripe Connect");
      }
      return response.json();
    },
    onSuccess: (data) => {
      if (data.onboardingUrl) {
        window.location.href = data.onboardingUrl;
      }
    },
    onError: (error: any) => {
      toast({
        title: "Setup Failed",
        description: error.message || "Failed to setup Stripe Connect account",
        variant: "destructive",
      });
    },
  });

  // Handle URL params on load
  useEffect(() => {
    if (setupComplete || refreshNeeded) {
      // Clean URL and refresh status
      window.history.replaceState({}, '', '/manage/stripe-onboarding');
      refetch();
    }
  }, [setupComplete, refreshNeeded, refetch]);

  // Redirect to balance page if setup is complete
  useEffect(() => {
    if (!stripeStatusLoading && (stripeStatus as any)?.setupComplete) {
      setLocation('/manage/balance');
    }
  }, [stripeStatus, stripeStatusLoading, setLocation]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50/30">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <p className="text-gray-600">Please log in to access this page.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const benefits = [
    {
      icon: <Zap className="h-6 w-6 text-yellow-600" />,
      title: "Instant Transfers",
      description: "Receive your earnings immediately instead of waiting 2-3 business days"
    },
    {
      icon: <Shield className="h-6 w-6 text-green-600" />,
      title: "Secure & Trusted",
      description: "Powered by Stripe, trusted by millions of businesses worldwide"
    },
    {
      icon: <DollarSign className="h-6 w-6 text-blue-600" />,
      title: "Lower Fees",
      description: "Competitive rates with transparent pricing and no hidden costs"
    },
    {
      icon: <Globe className="h-6 w-6 text-purple-600" />,
      title: "Global Reach",
      description: "Accept payments from customers worldwide with multi-currency support"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30">
      {/* Navigation Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-6 py-4">
          <Link href="/">
            <Button
              variant="ghost"
              className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
            >
              <ArrowRight className="h-4 w-4 rotate-180 mr-2" />
              Back to Marketplace
            </Button>
          </Link>
        </div>
      </div>

      {/* Hero Section */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white">
        <div className="container mx-auto px-6 py-12">
          <div className="max-w-4xl mx-auto text-center">
            <div className="flex items-center justify-center mb-6">
              <div className="bg-white/10 p-4 rounded-full">
                <Zap className="h-12 w-12 text-yellow-400" />
              </div>
            </div>
            <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-white to-blue-100 bg-clip-text text-transparent">
              Enable Instant Payouts
            </h1>
            <p className="text-xl text-slate-300 mb-8 max-w-2xl mx-auto">
              Set up Stripe Connect to receive your earnings instantly. No more waiting days for your money.
            </p>
            
            {stripeStatusLoading ? (
              <div className="flex items-center justify-center space-x-2">
                <div className="animate-spin w-6 h-6 border-2 border-white border-t-transparent rounded-full"></div>
                <span className="text-slate-300">Checking your setup status...</span>
              </div>
            ) : (stripeStatus as any)?.setupComplete ? (
              <div className="bg-green-500/20 border border-green-400/30 rounded-lg p-6 max-w-md mx-auto">
                <div className="flex items-center justify-center space-x-3">
                  <CheckCircle className="h-6 w-6 text-green-400" />
                  <span className="text-green-100 font-medium">Setup Complete!</span>
                </div>
                <p className="text-green-200 text-sm mt-2">Redirecting to your dashboard...</p>
              </div>
            ) : (
              <Button
                size="lg"
                onClick={() => stripeConnectMutation.mutate()}
                disabled={stripeConnectMutation.isPending}
                className="bg-white text-slate-900 hover:bg-gray-100 text-lg px-8 py-4 h-auto"
              >
                {stripeConnectMutation.isPending ? (
                  <>
                    <div className="animate-spin w-5 h-5 border-2 border-slate-900 border-t-transparent rounded-full mr-3" />
                    Setting up your account...
                  </>
                ) : (
                  <>
                    <Zap className="h-5 w-5 mr-3" />
                    Get Started with Stripe Connect
                    <ArrowRight className="h-5 w-5 ml-3" />
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-6 py-12">
        {/* Benefits Grid */}
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Why Choose Stripe Connect?</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Join millions of businesses who trust Stripe for fast, secure, and reliable payments
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4 mb-12">
            {benefits.map((benefit, index) => (
              <Card key={index} className="bg-white/80 backdrop-blur-sm border-0 shadow-lg hover:shadow-xl transition-shadow">
                <CardContent className="p-6 text-center">
                  <div className="bg-gray-50 p-3 rounded-full w-fit mx-auto mb-4">
                    {benefit.icon}
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{benefit.title}</h3>
                  <p className="text-gray-600 text-sm">{benefit.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Process Steps */}
          <Card className="bg-white/90 backdrop-blur-sm border-0 shadow-xl">
            <CardHeader>
              <CardTitle className="text-center text-2xl">Simple 3-Step Setup</CardTitle>
            </CardHeader>
            <CardContent className="p-8">
              <div className="grid gap-8 md:grid-cols-3">
                <div className="text-center">
                  <div className="bg-blue-100 p-4 rounded-full w-fit mx-auto mb-4">
                    <Building className="h-8 w-8 text-blue-600" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">1. Business Information</h3>
                  <p className="text-gray-600 text-sm">
                    Provide basic details about your business and verify your identity
                  </p>
                </div>
                
                <div className="text-center">
                  <div className="bg-green-100 p-4 rounded-full w-fit mx-auto mb-4">
                    <CreditCard className="h-8 w-8 text-green-600" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">2. Banking Details</h3>
                  <p className="text-gray-600 text-sm">
                    Connect your bank account for secure and instant transfers
                  </p>
                </div>
                
                <div className="text-center">
                  <div className="bg-purple-100 p-4 rounded-full w-fit mx-auto mb-4">
                    <CheckCircle className="h-8 w-8 text-purple-600" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">3. Verification</h3>
                  <p className="text-gray-600 text-sm">
                    Quick verification process and you're ready to receive instant payouts
                  </p>
                </div>
              </div>
              
              <Separator className="my-8" />
              
              <div className="text-center">
                <div className="flex items-center justify-center space-x-2 text-sm text-gray-600 mb-4">
                  <Clock className="h-4 w-4" />
                  <span>Typically takes 2-5 minutes to complete</span>
                </div>
                
                {!(stripeStatus as any)?.setupComplete && (
                  <Button
                    size="lg"
                    onClick={() => stripeConnectMutation.mutate()}
                    disabled={stripeConnectMutation.isPending}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3"
                  >
                    {stripeConnectMutation.isPending ? (
                      <>
                        <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full mr-3" />
                        Connecting to Stripe...
                      </>
                    ) : (
                      <>
                        <Zap className="h-5 w-5 mr-3" />
                        Start Setup Process
                        <ExternalLink className="h-5 w-5 ml-3" />
                      </>
                    )}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* FAQ Section */}
          <Card className="mt-12 bg-white/90 backdrop-blur-sm border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="text-center">Frequently Asked Questions</CardTitle>
            </CardHeader>
            <CardContent className="p-8">
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h4 className="font-semibold mb-2">Is my information secure?</h4>
                  <p className="text-gray-600 text-sm">
                    Yes, Stripe uses bank-level security and is PCI DSS compliant. Your data is encrypted and protected.
                  </p>
                </div>
                
                <div>
                  <h4 className="font-semibold mb-2">How long does verification take?</h4>
                  <p className="text-gray-600 text-sm">
                    Most accounts are verified instantly. In some cases, it may take up to 1-2 business days.
                  </p>
                </div>
                
                <div>
                  <h4 className="font-semibold mb-2">Are there any fees?</h4>
                  <p className="text-gray-600 text-sm">
                    Stripe charges competitive processing fees. Instant transfers have a small additional fee.
                  </p>
                </div>
                
                <div>
                  <h4 className="font-semibold mb-2">Can I use my existing bank account?</h4>
                  <p className="text-gray-600 text-sm">
                    Yes, you can connect any valid business or personal bank account for transfers.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
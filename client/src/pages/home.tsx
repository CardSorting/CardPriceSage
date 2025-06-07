import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Package, 
  LogOut, 
  User, 
  Store, 
  TrendingUp, 
  DollarSign, 
  Camera, 
  BarChart3, 
  ShoppingCart,
  Plus,
  ArrowRight,
  Zap,
  Target,
  Shield
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 pb-20 md:pb-0">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                <Store className="text-white" size={20} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">CardSync Pro</h1>
                <p className="text-sm text-gray-500">Business Inventory Management</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {user ? (
                <>
                  <Link href="/manage">
                    <Button variant="outline" className="flex items-center space-x-2">
                      <BarChart3 className="h-4 w-4" />
                      <span className="hidden sm:inline">Dashboard</span>
                    </Button>
                  </Link>
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <User className="h-4 w-4" />
                    <span className="hidden sm:inline">{user.firstName || user.email}</span>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => window.location.href = "/api/logout"}
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <Button onClick={() => window.location.href = "/api/auth/login"}>
                  Sign In
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-16">
          <Badge className="mb-4 bg-blue-100 text-blue-800 hover:bg-blue-100">
            <Zap className="w-3 h-3 mr-1" />
            AI-Powered Pricing Intelligence
          </Badge>
          <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6">
            Know Your Cards' True Value with
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600"> AI Precision</span>
          </h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto mb-8">
            Stop guessing at card values. Get instant AI identification and real-time market pricing for your trading card collection. Perfect for sellers who want to price competitively and buyers who want fair deals.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Link href="/scanner">
              <Button size="lg" className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 px-8 py-4 text-lg">
                <Camera className="mr-2" size={20} />
                Start Scanning Cards
              </Button>
            </Link>
            <Link href="/manage">
              <Button variant="outline" size="lg" className="px-8 py-4 text-lg">
                <BarChart3 className="mr-2" size={20} />
                View Dashboard
              </Button>
            </Link>
          </div>
        </div>

        {/* Value Proposition Cards */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <Card className="text-center hover:shadow-xl transition-all duration-300 border-0 shadow-lg">
            <CardHeader>
              <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Camera className="text-white" size={32} />
              </div>
              <CardTitle className="text-xl">Instant Card Recognition</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-base">
                Upload any card photo and get instant identification with AI. Recognizes Pokemon, Magic, Yu-Gi-Oh, and 8 other major TCGs with high accuracy.
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-xl transition-all duration-300 border-0 shadow-lg">
            <CardHeader>
              <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-cyan-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <TrendingUp className="text-white" size={32} />
              </div>
              <CardTitle className="text-xl">Real Market Pricing</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-base">
                Get current market values from live web data. See what cards are actually selling for to price yours competitively.
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-xl transition-all duration-300 border-0 shadow-lg">
            <CardHeader>
              <div className="w-16 h-16 bg-gradient-to-r from-purple-500 to-violet-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Package className="text-white" size={32} />
              </div>
              <CardTitle className="text-xl">Personal Collection Tracking</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-base">
                Build your digital collection with accurate records. Track condition, purchase price, and current value over time.
              </CardDescription>
            </CardContent>
          </Card>
        </div>

        {/* Quick Action Section */}
        <div className="bg-white rounded-2xl shadow-xl border-0 p-8 mb-16">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Ready to Get Started?</h2>
            <p className="text-gray-600 text-lg">Choose how you want to begin managing your card inventory</p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <Link href="/scanner">
                <CardContent className="p-6 text-center">
                  <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <Camera className="text-white" size={32} />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">Scan Individual Cards</h3>
                  <p className="text-gray-600 mb-4">Upload photos to identify and price single cards with AI</p>
                  <Button className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
                    Start Scanning
                    <ArrowRight className="ml-2" size={16} />
                  </Button>
                </CardContent>
              </Link>
            </Card>

            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <Link href="/manage">
                <CardContent className="p-6 text-center">
                  <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <BarChart3 className="text-white" size={32} />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">Manage Inventory</h3>
                  <p className="text-gray-600 mb-4">View your dashboard, track sales, and manage existing cards</p>
                  <Button variant="outline" className="w-full">
                    Go to Dashboard
                    <ArrowRight className="ml-2" size={16} />
                  </Button>
                </CardContent>
              </Link>
            </Card>
          </div>
        </div>

        {/* Business Features */}
        <div className="mb-16">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Perfect for Card Sellers & Collectors</h2>
            <p className="text-xl text-gray-600">Accurate identification and pricing to help you make better decisions</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="text-center p-6">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Camera className="text-blue-600" size={24} />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Smart Recognition</h3>
              <p className="text-sm text-gray-600">AI identifies cards from photos with game, set, rarity, and condition details</p>
            </div>

            <div className="text-center p-6">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <DollarSign className="text-green-600" size={24} />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Live Market Data</h3>
              <p className="text-sm text-gray-600">Current pricing from active marketplace listings and sales data</p>
            </div>

            <div className="text-center p-6">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Package className="text-purple-600" size={24} />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Collection Tracking</h3>
              <p className="text-sm text-gray-600">Build your digital collection with accurate records and value tracking</p>
            </div>

            <div className="text-center p-6">
              <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Shield className="text-orange-600" size={24} />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Condition Assessment</h3>
              <p className="text-sm text-gray-600">AI helps evaluate card condition for accurate pricing and grading</p>
            </div>
          </div>
        </div>

        {/* CTA Section */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-8 text-center text-white">
          <h2 className="text-3xl font-bold mb-4">Stop Guessing at Card Values</h2>
          <p className="text-xl mb-8 opacity-90">Get instant AI identification and accurate market pricing for any trading card</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            {user ? (
              <Link href="/scanner">
                <Button size="lg" variant="secondary" className="px-8 py-4 text-lg">
                  <Camera className="mr-2" size={20} />
                  Start Scanning Cards
                </Button>
              </Link>
            ) : (
              <Button 
                size="lg" 
                variant="secondary" 
                className="px-8 py-4 text-lg"
                onClick={() => window.location.href = "/api/auth/login"}
              >
                <Camera className="mr-2" size={20} />
                Try Card Scanner Free
              </Button>
            )}
            <Link href="/manage">
              <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-blue-600 px-8 py-4 text-lg">
                <Package className="mr-2" size={20} />
                View Collection
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                  <Camera className="text-white" size={16} />
                </div>
                <span className="font-bold text-gray-900">CardSync Pro</span>
              </div>
              <p className="text-gray-600 text-sm">AI-powered card identification and pricing intelligence for collectors and sellers.</p>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Features</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><a href="/scanner" className="hover:text-blue-600 transition-colors">Card Scanner</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Market Pricing</a></li>
                <li><a href="/manage" className="hover:text-blue-600 transition-colors">Collection Tracking</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Supported Games</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><span className="text-gray-600">Pokemon TCG</span></li>
                <li><span className="text-gray-600">Magic: The Gathering</span></li>
                <li><span className="text-gray-600">Yu-Gi-Oh!</span></li>
                <li><span className="text-gray-600">+ 8 More Games</span></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Support</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><a href="#" className="hover:text-blue-600 transition-colors">Help Center</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Contact Us</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Privacy Policy</a></li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-gray-200 mt-8 pt-6 text-center">
            <p className="text-sm text-gray-500">&copy; 2024 CardSync Pro. AI-powered card identification and pricing.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

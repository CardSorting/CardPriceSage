import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Camera, Search, TrendingUp, Shield } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-16">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-5xl font-bold text-gray-900 dark:text-white mb-6">
            AI Card Price Scanner
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 mb-8 max-w-3xl mx-auto">
            Instantly identify and price your trading cards using advanced AI vision technology. 
            Build your digital collection with accurate market pricing from TCGPlayer.
          </p>
          <Button 
            size="lg" 
            className="px-8 py-3 text-lg"
            onClick={() => window.location.href = '/api/login'}
          >
            Get Started - Sign In
          </Button>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
          <Card className="text-center hover:shadow-lg transition-shadow">
            <CardHeader>
              <Camera className="h-12 w-12 mx-auto text-blue-600 mb-4" />
              <CardTitle>AI Card Recognition</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Upload a photo and our AI instantly identifies card details including set, rarity, and condition
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-lg transition-shadow">
            <CardHeader>
              <Search className="h-12 w-12 mx-auto text-green-600 mb-4" />
              <CardTitle>Real-Time Pricing</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Get current market prices from TCGPlayer with confidence ratings and price ranges
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-lg transition-shadow">
            <CardHeader>
              <TrendingUp className="h-12 w-12 mx-auto text-purple-600 mb-4" />
              <CardTitle>Collection Management</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Track quantities, conditions, and estimated values of your personal card collection
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-lg transition-shadow">
            <CardHeader>
              <Shield className="h-12 w-12 mx-auto text-orange-600 mb-4" />
              <CardTitle>Secure & Private</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Your collection data is securely stored and only visible to you with user authentication
              </CardDescription>
            </CardContent>
          </Card>
        </div>

        {/* How it works */}
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-8">
            How It Works
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="space-y-4">
              <div className="bg-blue-100 dark:bg-blue-900 rounded-full w-16 h-16 flex items-center justify-center mx-auto">
                <span className="text-2xl font-bold text-blue-600 dark:text-blue-300">1</span>
              </div>
              <h3 className="text-xl font-semibold">Upload Card Photo</h3>
              <p className="text-gray-600 dark:text-gray-300">
                Take a clear photo of your trading card and upload it to our platform
              </p>
            </div>
            
            <div className="space-y-4">
              <div className="bg-green-100 dark:bg-green-900 rounded-full w-16 h-16 flex items-center justify-center mx-auto">
                <span className="text-2xl font-bold text-green-600 dark:text-green-300">2</span>
              </div>
              <h3 className="text-xl font-semibold">AI Analysis</h3>
              <p className="text-gray-600 dark:text-gray-300">
                Our AI identifies the card and searches TCGPlayer for current market pricing
              </p>
            </div>
            
            <div className="space-y-4">
              <div className="bg-purple-100 dark:bg-purple-900 rounded-full w-16 h-16 flex items-center justify-center mx-auto">
                <span className="text-2xl font-bold text-purple-600 dark:text-purple-300">3</span>
              </div>
              <h3 className="text-xl font-semibold">Save to Collection</h3>
              <p className="text-gray-600 dark:text-gray-300">
                Add cards to your personal inventory with quantity and condition tracking
              </p>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="text-center bg-white dark:bg-gray-800 rounded-lg p-8 shadow-lg">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Ready to Start Scanning?
          </h2>
          <p className="text-gray-600 dark:text-gray-300 mb-6">
            Join thousands of collectors managing their card collections with AI-powered pricing
          </p>
          <Button 
            size="lg"
            onClick={() => window.location.href = '/api/login'}
          >
            Sign In to Continue
          </Button>
        </div>
      </div>
    </div>
  );
}
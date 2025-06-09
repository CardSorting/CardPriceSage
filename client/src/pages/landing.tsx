import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { 
  Camera, 
  Zap, 
  TrendingUp, 
  Shield, 
  Sparkles, 
  ArrowRight,
  CheckCircle,
  Star,
  Users,
  Clock,
  Brain
} from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-950 overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-50/30 via-white to-purple-50/20 dark:from-gray-900/50 dark:via-gray-950 dark:to-blue-950/20" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-100/40 to-transparent dark:from-blue-900/20 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-gradient-to-tr from-purple-100/40 to-transparent dark:from-purple-900/20 rounded-full blur-3xl" />

      <div className="relative z-10">
        {/* Navigation */}
        <nav className="px-6 py-4 md:px-8 lg:px-16">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="h-8 w-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <span className="text-xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
                PlayMoreTCG
              </span>
            </div>
            <Button 
              variant="outline" 
              className="hidden md:flex border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
              onClick={() => window.location.href = '/api/login'}
            >
              Sign In
            </Button>
          </div>
        </nav>

        {/* Hero Section */}
        <section className="px-6 py-16 md:px-8 lg:px-16 md:py-24">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-4xl mx-auto">
              <Badge variant="secondary" className="mb-6 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800">
                <Sparkles className="h-3 w-3 mr-1" />
                AI-Powered Recognition
              </Badge>
              
              <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-8">
                <span className="bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 dark:from-white dark:via-gray-100 dark:to-white bg-clip-text text-transparent">
                  Scan. Price. 
                </span>
                <br />
                <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-blue-700 bg-clip-text text-transparent">
                  Collect.
                </span>
              </h1>
              
              <p className="text-xl md:text-2xl text-gray-600 dark:text-gray-300 mb-10 leading-relaxed max-w-3xl mx-auto">
                Transform your trading card hobby with instant AI recognition and real-time market pricing. 
                <span className="text-gray-900 dark:text-white font-medium">Build the ultimate digital collection.</span>
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12">
                <Button 
                  size="lg" 
                  className="h-14 px-8 text-lg bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 border-0 shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-200"
                  onClick={() => window.location.href = '/api/login'}
                >
                  Start Scanning Free
                  <Camera className="ml-2 h-5 w-5" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="lg"
                  className="h-14 px-8 text-lg text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white group"
                >
                  Watch Demo
                  <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>

              {/* Social Proof */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-8 text-sm text-gray-500 dark:text-gray-400">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  <span>10,000+ collectors</span>
                </div>
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  <span>4.9/5 rating</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <span>{"< 2 sec scan time"}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="px-6 py-20 md:px-8 lg:px-16 bg-gray-50/50 dark:bg-gray-900/20">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                Powered by Advanced AI
              </h2>
              <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
                Experience the future of card collecting with intelligent recognition and instant market insights
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Feature 1 */}
              <Card className="p-6 border-0 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm">
                <div className="h-12 w-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Brain className="h-6 w-6 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Instant Recognition
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                  AI identifies cards from Pokemon, MTG, Yu-Gi-Oh!, and more with 99.5% accuracy in under 2 seconds
                </p>
              </Card>

              {/* Feature 2 */}
              <Card className="p-6 border-0 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm">
                <div className="h-12 w-12 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center mb-4">
                  <Zap className="h-6 w-6 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Live Market Data
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                  Real-time pricing from Leading Card Marketplaces with confidence intervals and market trend analysis
                </p>
              </Card>

              {/* Feature 3 */}
              <Card className="p-6 border-0 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm">
                <div className="h-12 w-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center mb-4">
                  <TrendingUp className="h-6 w-6 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Smart Analytics
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                  Track portfolio value, identify top performers, and get personalized collecting insights
                </p>
              </Card>

              {/* Feature 4 */}
              <Card className="p-6 border-0 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm">
                <div className="h-12 w-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center mb-4">
                  <Shield className="h-6 w-6 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Bank-Grade Security
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
                  Your collection data is encrypted and protected with enterprise-level security protocols
                </p>
              </Card>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="px-6 py-20 md:px-8 lg:px-16">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                Three Steps to Digital Mastery
              </h2>
              <p className="text-xl text-gray-600 dark:text-gray-300">
                From scan to collection in seconds
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 md:gap-12">
              {/* Step 1 */}
              <div className="text-center group">
                <div className="relative mb-6">
                  <div className="h-20 w-20 bg-gradient-to-br from-blue-500 to-blue-600 rounded-3xl flex items-center justify-center mx-auto shadow-lg group-hover:shadow-xl transition-all duration-300">
                    <Camera className="h-10 w-10 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 h-8 w-8 bg-blue-100 dark:bg-blue-900/50 rounded-full flex items-center justify-center">
                    <span className="text-sm font-bold text-blue-600 dark:text-blue-400">1</span>
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">
                  Capture Your Card
                </h3>
                <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                  Simply take a photo of your trading card. Our AI works with any lighting and angle for maximum convenience.
                </p>
              </div>

              {/* Step 2 */}
              <div className="text-center group">
                <div className="relative mb-6">
                  <div className="h-20 w-20 bg-gradient-to-br from-green-500 to-green-600 rounded-3xl flex items-center justify-center mx-auto shadow-lg group-hover:shadow-xl transition-all duration-300">
                    <Sparkles className="h-10 w-10 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 h-8 w-8 bg-green-100 dark:bg-green-900/50 rounded-full flex items-center justify-center">
                    <span className="text-sm font-bold text-green-600 dark:text-green-400">2</span>
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">
                  AI Analysis Magic
                </h3>
                <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                  Advanced computer vision identifies set, rarity, condition, and pulls live market data in real-time.
                </p>
              </div>

              {/* Step 3 */}
              <div className="text-center group">
                <div className="relative mb-6">
                  <div className="h-20 w-20 bg-gradient-to-br from-purple-500 to-purple-600 rounded-3xl flex items-center justify-center mx-auto shadow-lg group-hover:shadow-xl transition-all duration-300">
                    <CheckCircle className="h-10 w-10 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 h-8 w-8 bg-purple-100 dark:bg-purple-900/50 rounded-full flex items-center justify-center">
                    <span className="text-sm font-bold text-purple-600 dark:text-purple-400">3</span>
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">
                  Build Your Empire
                </h3>
                <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                  Cards automatically join your digital collection with tracked values, conditions, and portfolio insights.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-6 py-20 md:px-8 lg:px-16 bg-gradient-to-r from-blue-600 via-purple-600 to-blue-700">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-6">
              Ready to Transform Your Collection?
            </h2>
            <p className="text-xl text-blue-100 mb-10 max-w-2xl mx-auto">
              Join the future of card collecting. Start scanning, pricing, and building your digital empire today.
            </p>
            <Button 
              size="lg" 
              className="h-16 px-10 text-lg bg-white text-gray-900 hover:bg-gray-50 shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all duration-200 font-semibold"
              onClick={() => window.location.href = '/api/login'}
            >
              Start Your Free Account
              <ArrowRight className="ml-3 h-6 w-6" />
            </Button>
            <p className="text-sm text-blue-200 mt-4">
              No credit card required • Free forever plan available
            </p>
          </div>
        </section>

        {/* Footer */}
        <footer className="px-6 py-8 md:px-8 lg:px-16 bg-gray-50 dark:bg-gray-900/50">
          <div className="max-w-7xl mx-auto text-center">
            <div className="flex items-center justify-center space-x-2 mb-4">
              <div className="h-6 w-6 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-lg font-bold text-gray-900 dark:text-white">PlayMoreTCG</span>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Built for collectors, by collectors. Transforming the trading card experience with AI.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
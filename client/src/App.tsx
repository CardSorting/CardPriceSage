import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BottomNavigation } from "@/components/bottom-navigation";
import { useAuth } from "@/hooks/useAuth";
import Home from "@/pages/home";
import Scanner from "@/pages/scanner";
import Collection from "@/pages/collection";
import SellerDashboard from "@/pages/seller-dashboard";
import ProductDetails from "@/pages/product-details";
import SellerStore from "@/pages/seller-store";
import GamesOverview from "@/pages/games-overview";
import GameCollection from "@/pages/game-collection";
import Landing from "@/pages/landing";
import NotFound from "@/pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <Switch>
      {!isAuthenticated ? (
        <>
          <Route path="/" component={Landing} />
          <Route path="*" component={Landing} />
        </>
      ) : (
        <>
          <Route path="/" component={Home} />
          <Route path="/scanner" component={Scanner} />
          <Route path="/collection" component={Collection} />
          <Route path="/product/:id" component={ProductDetails} />
          <Route path="/seller/:id" component={SellerStore} />
          <Route path="/manage/product/:id" component={ProductDetails} />
          <Route path="/manage" component={SellerDashboard} />
          <Route path="/manage/:section" component={SellerDashboard} />
          <Route path="/games" component={GamesOverview} />
          <Route path="/game/:game" component={GameCollection} />
        </>
      )}
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <div className="pb-20 md:pb-0">
          <Router />
        </div>
        <BottomNavigation />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

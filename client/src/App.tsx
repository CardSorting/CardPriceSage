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
import BuyerDashboard from "@/pages/buyer-dashboard";
import Orders from "@/pages/orders";
import OrderSuccess from "@/pages/order-success";
import SellerLayout from "@/pages/seller-layout";
import ProductDetails from "@/pages/product-details";
import SellerStore from "@/pages/seller-store";
import GameCollection from "@/pages/game-collection";
import Cart from "@/pages/cart";
import Checkout from "@/pages/checkout";
import Landing from "@/pages/landing";
import NotFound from "@/pages/not-found";
import AdminDashboard from "@/pages/admin-dashboard";
import AdminProductEdit from "@/pages/admin-product-edit";
import AdminProductEditDemo from "@/pages/admin-product-edit-demo";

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
      {/* Public routes - accessible without authentication */}
      <Route path="/" component={Home} />
      <Route path="/product/:slug" component={ProductDetails} />
      <Route path="/seller/:slug" component={SellerStore} />
      <Route path="/store/:storeName" component={SellerStore} />
      <Route path="/game/:game" component={GameCollection} />
      <Route path="/demo/admin/product/edit" component={AdminProductEditDemo} />
      
      {/* Protected routes - require authentication */}
      {isAuthenticated ? (
        <>
          <Route path="/scanner" component={Scanner} />
          <Route path="/collection" component={Collection} />
          <Route path="/cart" component={Cart} />
          <Route path="/checkout" component={Checkout} />
          <Route path="/order-success" component={OrderSuccess} />
          <Route path="/orders" component={Orders} />
          <Route path="/manage/product/:id" component={ProductDetails} />
          <Route path="/manage" component={SellerLayout} />
          <Route path="/manage/:section" component={SellerLayout} />
          <Route path="/admin/product/edit/:productId" component={AdminProductEdit} />
          <Route path="/admin/store/:userId/category/:category" component={AdminDashboard} />
          <Route path="/admin/store/:userId" component={AdminDashboard} />
          <Route path="/admin/:section" component={AdminDashboard} />
          <Route path="/admin" component={AdminDashboard} />
        </>
      ) : (
        <>
          {/* Redirect to login for protected routes */}
          <Route path="/scanner" component={Landing} />
          <Route path="/collection" component={Landing} />
          <Route path="/cart" component={Landing} />
          <Route path="/checkout" component={Landing} />
          <Route path="/orders" component={Landing} />
          <Route path="/manage*" component={Landing} />
          <Route path="/admin" component={Landing} />
        </>
      )}
      
      <Route path="*" component={NotFound} />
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

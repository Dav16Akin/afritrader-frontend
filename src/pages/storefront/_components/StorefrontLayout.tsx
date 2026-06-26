import { Outlet, Link, useNavigate } from "react-router-dom";
import { Authenticated, Unauthenticated, AuthLoading } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useUserRole } from "@/hooks/use-user-role.ts";
import { useAuth } from "@/hooks/use-auth.ts";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger } from
"@/components/ui/dropdown-menu.tsx";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar.tsx";
import { ShoppingCart, Package, LayoutDashboard, Store, ChevronDown, Building2, Heart, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge.tsx";
import { cn } from "@/lib/utils.ts";
import { useLocation } from "react-router-dom";

function CartBadge() {
  const cart = useQuery(api.cart.getMyCart, {});
  const count = cart?.items?.length ?? 0;
  if (count === 0) return null;
  return (
    <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
      {count > 9 ? "9+" : count}
    </span>);

}

function NavLink({ to, children }: {to: string;children: React.ReactNode;}) {
  const { pathname } = useLocation();
  const active = pathname === to || to !== "/" && pathname.startsWith(to);
  return (
    <Link
      to={to}
      className={cn(
        "text-sm font-medium transition-colors hover:text-foreground",
        active ? "text-foreground" : "text-muted-foreground"
      )}>
      
      {children}
    </Link>);

}

function UserMenu() {
  const { user: authUser, signout } = useAuth();
  const { user, isAdmin, isVendor } = useUserRole();
  const navigate = useNavigate();

  const initials = (user?.name ?? authUser?.profile.name as string | undefined ?? "U").
  split(" ").
  map((n) => n[0]).
  join("").
  slice(0, 2).
  toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="flex items-center gap-2 cursor-pointer px-2">
          <Avatar className="h-7 w-7">
            <AvatarImage src={user?.avatar ?? authUser?.profile.avatar as string | undefined} />
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden sm:block text-sm font-medium max-w-[120px] truncate">
            {user?.name ?? authUser?.profile.name ?? "Account"}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {user &&
        <div className="px-2 py-1.5">
            <p className="text-xs text-muted-foreground capitalize">{user.role.replace("_", " ")}</p>
          </div>
        }
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate("/orders")} className="cursor-pointer">
          <Package className="h-4 w-4 mr-2" />
          My Orders
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/wishlist")} className="cursor-pointer">
          <Heart className="h-4 w-4 mr-2" />
          Wishlist
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/wallet")} className="cursor-pointer">
          <Wallet className="h-4 w-4 mr-2" />
          My Wallet
        </DropdownMenuItem>
        {isVendor &&
        <DropdownMenuItem onClick={() => navigate("/vendor")} className="cursor-pointer">
            <Store className="h-4 w-4 mr-2" />
            Vendor Dashboard
          </DropdownMenuItem>
        }
        {isAdmin &&
        <DropdownMenuItem onClick={() => navigate("/admin")} className="cursor-pointer">
            <LayoutDashboard className="h-4 w-4 mr-2" />
            Admin Dashboard
          </DropdownMenuItem>
        }
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => signout()} className="cursor-pointer text-destructive">
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>);

}

export default function StorefrontLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 shrink-0">
            

            
            <span className="font-semibold tracking-tight text-2xl">Afritrader</span>
          </Link>

          {/* Nav */}
          <nav className="hidden md:flex items-center gap-5">
            <NavLink to="/shop">Shop</NavLink>
            <NavLink to="/vendors">Vendors</NavLink>
            <NavLink to="/orders">Orders</NavLink>
            <Authenticated>
              <NavLink to="/vendor">Sell</NavLink>
            </Authenticated>
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2">
            <Authenticated>
              <Link to="/cart" className="relative cursor-pointer p-2 text-muted-foreground hover:text-foreground transition-colors">
                <ShoppingCart className="h-5 w-5" />
                <CartBadge />
              </Link>
              <UserMenu />
            </Authenticated>
            <Unauthenticated>
              <Link to="/cart" className="relative p-2 text-muted-foreground hover:text-foreground transition-colors">
                <ShoppingCart className="h-5 w-5" />
              </Link>
              <SignInButton />
            </Unauthenticated>
            <AuthLoading>
              <div className="h-8 w-20 bg-muted rounded animate-pulse" />
            </AuthLoading>
          </div>
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-muted/40 mt-16">
        <div className="max-w-7xl mx-auto px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 bg-primary rounded flex items-center justify-center">
              <Building2 className="h-3 w-3 text-primary-foreground" />
            </div>
            <span className="font-medium text-sm">TradeHub</span>
          </div>
          <p className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} TradeHub. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span>B2B2C Wholesale Platform</span>
          </div>
        </div>
      </footer>
    </div>);

}
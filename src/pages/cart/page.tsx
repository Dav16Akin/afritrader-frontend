import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { ShoppingCart, Trash2, Plus, Minus, ArrowRight } from "lucide-react";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { toast } from "sonner";
import { useUserRole } from "@/hooks/use-user-role.ts";
import type { Id } from "@/convex/_generated/dataModel.d.ts";

function CartInner() {
  const cart = useQuery(api.cart.getMyCart, {});
  const updateItem = useMutation(api.cart.updateCartItem);
  const { isBusinessBuyer } = useUserRole();

  if (!cart) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><ShoppingCart /></EmptyMedia>
          <EmptyTitle>Your cart is empty</EmptyTitle>
          <EmptyDescription>Add products from the shop to get started.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild className="cursor-pointer">
            <Link to="/shop">Browse Products</Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const subtotal = cart.items.reduce((sum, item) => {
    if (!item.product) return sum;
    const isWholesale = isBusinessBuyer && item.quantity >= item.product.minWholesaleQty;
    const price = isWholesale ? item.product.wholesalePrice : item.product.retailPrice;
    return sum + price * item.quantity;
  }, 0);

  const tax = subtotal * 0.1;
  const total = subtotal + tax;

  const handleQty = async (productId: Id<"products">, quantity: number) => {
    try {
      await updateItem({ productId, quantity });
    } catch {
      toast.error("Failed to update cart");
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-8">
      {/* Items */}
      <div className="lg:col-span-2 space-y-4">
        {cart.items.map((item) => {
          if (!item.product) return null;
          const isWholesale = isBusinessBuyer && item.quantity >= item.product.minWholesaleQty;
          const price = isWholesale ? item.product.wholesalePrice : item.product.retailPrice;
          return (
            <div key={item.productId} className="flex gap-4 p-4 rounded-xl border border-border bg-card">
              <div className="w-20 h-20 rounded-lg overflow-hidden bg-muted shrink-0">
                {item.product.images[0] ? (
                  <img src={item.product.images[0]} alt={item.product.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">No img</div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <Link
                  to={`/shop/product/${item.product.slug}`}
                  className="font-medium hover:text-primary transition-colors line-clamp-1"
                >
                  {item.product.name}
                </Link>
                <p className="text-sm text-muted-foreground">${price.toFixed(2)} each{isWholesale ? " (wholesale)" : ""}</p>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    onClick={() => handleQty(item.productId, item.quantity - 1)}
                    className="w-7 h-7 rounded border border-border flex items-center justify-center hover:bg-muted cursor-pointer"
                  >
                    {item.quantity === 1 ? <Trash2 className="h-3.5 w-3.5 text-destructive" /> : <Minus className="h-3.5 w-3.5" />}
                  </button>
                  <span className="text-sm font-medium w-8 text-center">{item.quantity}</span>
                  <button
                    onClick={() => handleQty(item.productId, item.quantity + 1)}
                    className="w-7 h-7 rounded border border-border flex items-center justify-center hover:bg-muted cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold">${(price * item.quantity).toFixed(2)}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary */}
      <div className="rounded-xl border border-border bg-card p-5 h-fit space-y-4 sticky top-20">
        <h2 className="font-semibold text-lg">Order Summary</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span>${subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Tax (10%)</span>
            <span>${tax.toFixed(2)}</span>
          </div>
          <div className="flex justify-between font-semibold border-t border-border pt-2 text-base">
            <span>Total</span>
            <span>${total.toFixed(2)}</span>
          </div>
        </div>
        <Button asChild className="w-full cursor-pointer">
          <Link to="/checkout">
            Checkout <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
        <Button asChild variant="secondary" className="w-full cursor-pointer">
          <Link to="/shop">Continue Shopping</Link>
        </Button>
      </div>
    </div>
  );
}

export default function CartPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold mb-6">Shopping Cart</h1>
      <Unauthenticated>
        <div className="text-center py-20 space-y-4">
          <ShoppingCart className="h-12 w-12 mx-auto text-muted-foreground" />
          <p className="text-muted-foreground">Sign in to view your cart</p>
          <SignInButton />
        </div>
      </Unauthenticated>
      <Authenticated>
        <CartInner />
      </Authenticated>
    </div>
  );
}

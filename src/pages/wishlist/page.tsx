import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { Heart, Package, ShoppingCart, Trash2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { toast } from "sonner";
import { useUserRole } from "@/hooks/use-user-role.ts";
import type { Id } from "@/convex/_generated/dataModel.d.ts";

function WishlistItem({ item }: {
  item: {
    wishlistItemId: Id<"wishlist_items">;
    _id: Id<"products">;
    name: string;
    images: string[];
    retailPrice: number;
    wholesalePrice: number;
    minWholesaleQty: number;
    stock: number;
    slug: string;
    status: string;
  };
}) {
  const toggleWishlist = useMutation(api.wishlist.toggleWishlist);
  const addToCart = useMutation(api.cart.addToCart);
  const { isBusinessBuyer } = useUserRole();

  const handleRemove = async () => {
    try {
      await toggleWishlist({ productId: item._id });
      toast.success("Removed from wishlist");
    } catch {
      toast.error("Failed to remove");
    }
  };

  const handleAddToCart = async () => {
    try {
      await addToCart({ productId: item._id, quantity: 1 });
      toast.success("Added to cart");
    } catch {
      toast.error("Failed to add to cart");
    }
  };

  const price = isBusinessBuyer ? item.wholesalePrice : item.retailPrice;
  const isOutOfStock = item.stock === 0 || item.status !== "active";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3 }}
      className="flex gap-4 p-4 rounded-xl border border-border bg-card items-center"
    >
      {/* Image */}
      <Link to={`/shop/product/${item.slug}`} className="shrink-0">
        <div className="w-16 h-16 rounded-lg bg-muted overflow-hidden border border-border">
          {item.images[0] ? (
            <img src={item.images[0]} alt={item.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Package className="h-6 w-6 text-muted-foreground opacity-40" />
            </div>
          )}
        </div>
      </Link>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <Link to={`/shop/product/${item.slug}`} className="hover:text-primary transition-colors">
          <p className="font-medium text-sm truncate">{item.name}</p>
        </Link>
        <p className="text-sm font-bold text-primary mt-0.5">${price.toFixed(2)}</p>
        {isBusinessBuyer && (
          <p className="text-xs text-muted-foreground">wholesale (min {item.minWholesaleQty})</p>
        )}
        {isOutOfStock && (
          <Badge variant="destructive" className="text-xs mt-1">Out of stock</Badge>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <Button
          size="sm"
          className="cursor-pointer"
          disabled={isOutOfStock}
          onClick={handleAddToCart}
        >
          <ShoppingCart className="h-3.5 w-3.5 mr-1" />
          Add
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="cursor-pointer text-muted-foreground hover:text-destructive h-8 w-8"
          onClick={handleRemove}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </motion.div>
  );
}

function WishlistInner() {
  const items = useQuery(api.wishlist.getMyWishlist, {});
  const addToCart = useMutation(api.cart.addToCart);

  const handleAddAll = async () => {
    if (!items || items.length === 0) return;
    let added = 0;
    for (const item of items) {
      if (item.stock > 0 && item.status === "active") {
        try {
          await addToCart({ productId: item._id, quantity: 1 });
          added++;
        } catch {
          // skip unavailable
        }
      }
    }
    if (added > 0) {
      toast.success(`Added ${added} item${added !== 1 ? "s" : ""} to cart`);
    } else {
      toast.error("No available items to add");
    }
  };

  if (items === undefined) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><Heart /></EmptyMedia>
          <EmptyTitle>Your wishlist is empty</EmptyTitle>
          <EmptyDescription>Save products you love for easy access later.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild className="cursor-pointer">
            <Link to="/shop">Browse Products <ArrowRight className="h-4 w-4 ml-1.5" /></Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const availableCount = items.filter((i) => i.stock > 0 && i.status === "active").length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{items.length} saved item{items.length !== 1 ? "s" : ""}</p>
        {availableCount > 0 && (
          <Button size="sm" className="cursor-pointer" onClick={handleAddAll}>
            <ShoppingCart className="h-3.5 w-3.5 mr-1.5" />
            Add all to cart ({availableCount})
          </Button>
        )}
      </div>
      <AnimatePresence>
        {items.map((item) => (
          <WishlistItem key={item._id} item={item} />
        ))}
      </AnimatePresence>
    </div>
  );
}

export default function WishlistPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="flex items-center gap-2 mb-6">
        <Heart className="h-5 w-5 text-primary" />
        <h1 className="text-2xl font-bold">Wishlist</h1>
      </div>
      <Unauthenticated>
        <div className="text-center py-16 space-y-4">
          <p className="text-muted-foreground">Sign in to view your wishlist</p>
          <SignInButton />
        </div>
      </Unauthenticated>
      <Authenticated>
        <WishlistInner />
      </Authenticated>
    </div>
  );
}

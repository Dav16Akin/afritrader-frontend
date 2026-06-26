import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { ShoppingCart, ArrowLeft, Package, Store, Tag, Heart } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useUserRole } from "@/hooks/use-user-role.ts";
import { Authenticated } from "convex/react";

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const product = useQuery(api.products.getProductBySlug, slug ? { slug } : "skip");
  const addToCart = useMutation(api.cart.addToCart);
  const toggleWishlist = useMutation(api.wishlist.toggleWishlist);
  const wishlisted = useQuery(
    api.wishlist.isWishlisted,
    product ? { productId: product._id } : "skip"
  );
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const { isBusinessBuyer } = useUserRole();

  const handleAddToCart = async () => {
    if (!product) return;
    setAdding(true);
    try {
      await addToCart({ productId: product._id, quantity });
      toast.success(`${quantity}x ${product.name} added to cart`);
    } catch {
      toast.error("Sign in to add items to your cart");
    } finally {
      setAdding(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!product) return;
    try {
      const added = await toggleWishlist({ productId: product._id });
      toast.success(added ? "Added to wishlist" : "Removed from wishlist");
    } catch {
      toast.error("Sign in to save to wishlist");
    }
  };

  if (product === undefined) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 grid md:grid-cols-2 gap-10">
        <Skeleton className="aspect-square rounded-xl" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-10 w-40" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center">
        <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <h1 className="text-xl font-semibold mb-2">Product not found</h1>
        <Button asChild variant="secondary">
          <Link to="/shop"><ArrowLeft className="h-4 w-4 mr-2" />Back to shop</Link>
        </Button>
      </div>
    );
  }

  const isWholesale = isBusinessBuyer && quantity >= product.minWholesaleQty;
  const displayPrice = isWholesale ? product.wholesalePrice : product.retailPrice;
  const totalPrice = displayPrice * quantity;

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <Link to="/shop" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to shop
      </Link>

      <div className="grid md:grid-cols-2 gap-10">
        {/* Image */}
        <div className="rounded-xl overflow-hidden border border-border bg-muted aspect-square">
          {product.images[0] ? (
            <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Package className="h-16 w-16 text-muted-foreground" />
            </div>
          )}
        </div>

        {/* Details */}
        <div className="flex flex-col gap-4">
          {product.category && (
            <Badge variant="secondary" className="w-fit">{product.category.name}</Badge>
          )}
          <h1 className="text-3xl font-bold">{product.name}</h1>

          {product.vendor && (
            <Link
              to={`/vendors/${product.vendor._id}`}
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors w-fit"
            >
              <Store className="h-4 w-4" />
              <span>{product.vendor.name}</span>
            </Link>
          )}

          {product.description && (
            <p className="text-muted-foreground leading-relaxed">{product.description}</p>
          )}

          {/* Pricing */}
          <div className="rounded-lg border border-border p-4 bg-muted/40 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Retail Price</span>
              <span className="font-semibold">${product.retailPrice.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Wholesale (min {product.minWholesaleQty} units)
              </span>
              <span className="font-semibold text-primary">${product.wholesalePrice.toFixed(2)}</span>
            </div>
            {isBusinessBuyer && (
              <div className="pt-1 border-t border-border">
                <Badge className="bg-accent text-accent-foreground border-0 text-xs">
                  {isWholesale ? "Wholesale pricing applied" : `Add ${product.minWholesaleQty - quantity} more for wholesale price`}
                </Badge>
              </div>
            )}
          </div>

          {/* Stock */}
          <div className="text-sm">
            {product.stock > 0 ? (
              <span className="text-green-600 dark:text-green-400 font-medium">
                {product.stock} in stock
              </span>
            ) : (
              <span className="text-destructive font-medium">Out of stock</span>
            )}
          </div>

          {/* Quantity + Add to cart */}
          <div className="flex items-center gap-3">
            <div className="flex items-center border border-border rounded-lg overflow-hidden">
              <button
                className="px-3 py-2 hover:bg-muted transition-colors cursor-pointer text-sm font-medium"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span className="px-4 py-2 text-sm font-medium min-w-[3rem] text-center">{quantity}</span>
              <button
                className="px-3 py-2 hover:bg-muted transition-colors cursor-pointer text-sm font-medium"
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
              >
                +
              </button>
            </div>
            <Button
              className="flex-1 cursor-pointer"
              disabled={product.stock === 0 || adding}
              onClick={handleAddToCart}
            >
              <ShoppingCart className="h-4 w-4 mr-2" />
              Add to Cart — ${totalPrice.toFixed(2)}
            </Button>
            <Authenticated>
              <Button
                size="icon"
                variant="ghost"
                className={`cursor-pointer shrink-0 ${wishlisted ? "text-red-500 hover:text-red-600" : "text-muted-foreground hover:text-red-500"}`}
                onClick={handleToggleWishlist}
                title={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
              >
                <Heart className={`h-5 w-5 ${wishlisted ? "fill-current" : ""}`} />
              </Button>
            </Authenticated>
          </div>

          {/* Tags */}
          {product.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {product.tags.map((tag) => (
                <span key={tag} className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full">
                  <Tag className="h-3 w-3" /> {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

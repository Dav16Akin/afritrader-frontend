import { useState } from "react";
import { usePaginatedQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Package, Minus, Plus, ShoppingCart, Search } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { toast } from "sonner";
import { useUserRole } from "@/hooks/use-user-role.ts";
import { useDebounce } from "@/hooks/use-debounce.ts";
import type { Id } from "@/convex/_generated/dataModel.d.ts";

type BulkItem = { productId: Id<"products">; quantity: number };

function BulkOrderInner() {
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [adding, setAdding] = useState(false);
  const { isBusinessBuyer } = useUserRole();
  const addMultiple = useMutation(api.buyer.addMultipleToCart);

  const { results, status, loadMore } = usePaginatedQuery(
    api.products.listProducts,
    { search: debouncedSearch || undefined },
    { initialNumItems: 20 },
  );

  const isLoading = status === "LoadingFirstPage";

  const setQty = (productId: string, delta: number, max: number) => {
    setQuantities((prev) => {
      const current = prev[productId] ?? 0;
      const next = Math.max(0, Math.min(max, current + delta));
      return { ...prev, [productId]: next };
    });
  };

  const selectedItems: BulkItem[] = Object.entries(quantities)
    .filter(([, qty]) => qty > 0)
    .map(([productId, quantity]) => ({ productId: productId as Id<"products">, quantity }));

  const totalItems = selectedItems.reduce((s, i) => s + i.quantity, 0);

  const handleAddAllToCart = async () => {
    if (selectedItems.length === 0) return;
    setAdding(true);
    try {
      const count = await addMultiple({ items: selectedItems });
      toast.success(`Added ${count} product${count !== 1 ? "s" : ""} to cart`);
      setQuantities({});
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to add to cart";
      toast.error(msg);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sticky add bar */}
      {selectedItems.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="sticky top-16 z-30 flex items-center justify-between gap-4 bg-card border border-border rounded-xl px-4 py-3 shadow-lg"
        >
          <p className="text-sm font-medium">
            {selectedItems.length} product{selectedItems.length !== 1 ? "s" : ""} selected &bull; {totalItems} total units
          </p>
          <Button className="cursor-pointer" onClick={handleAddAllToCart} disabled={adding}>
            <ShoppingCart className="h-4 w-4 mr-2" />
            {adding ? "Adding…" : "Add all to cart"}
          </Button>
        </motion.div>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search products..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Product list */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      ) : results.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><Package /></EmptyMedia>
            <EmptyTitle>No products found</EmptyTitle>
            <EmptyDescription>Try a different search term.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="space-y-3">
          {results.map((product, i) => {
            const qty = quantities[product._id] ?? 0;
            const price = isBusinessBuyer ? product.wholesalePrice : product.retailPrice;
            const isSelected = qty > 0;

            return (
              <motion.div
                key={product._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.03 * i, duration: 0.3 }}
                className={`flex items-center gap-4 p-4 rounded-xl border transition-colors ${
                  isSelected ? "border-primary/40 bg-primary/5" : "border-border bg-card"
                }`}
              >
                {/* Image */}
                <div className="w-14 h-14 rounded-lg bg-muted overflow-hidden border border-border shrink-0">
                  {product.images[0] ? (
                    <img src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="h-5 w-5 text-muted-foreground opacity-40" />
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <Link to={`/shop/product/${product.slug}`} className="hover:text-primary transition-colors">
                    <p className="font-medium text-sm truncate">{product.name}</p>
                  </Link>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="text-sm font-bold text-primary">${price.toFixed(2)}</span>
                    {isBusinessBuyer && (
                      <span className="text-xs text-muted-foreground">wholesale (min {product.minWholesaleQty})</span>
                    )}
                    {product.stock === 0 && (
                      <Badge variant="destructive" className="text-xs">Out of stock</Badge>
                    )}
                    {product.stock > 0 && product.stock <= 5 && (
                      <Badge className="bg-amber-500/90 text-white border-0 text-xs">Low stock: {product.stock}</Badge>
                    )}
                  </div>
                  {qty > 0 && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Subtotal: ${(price * qty).toFixed(2)}
                    </p>
                  )}
                </div>

                {/* Quantity control */}
                <div className="flex items-center border border-border rounded-lg overflow-hidden shrink-0">
                  <button
                    className="px-2.5 py-1.5 hover:bg-muted transition-colors cursor-pointer text-sm"
                    onClick={() => setQty(product._id, -1, product.stock)}
                    disabled={qty === 0}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-3 py-1.5 text-sm font-medium min-w-[2.5rem] text-center">{qty}</span>
                  <button
                    className="px-2.5 py-1.5 hover:bg-muted transition-colors cursor-pointer text-sm"
                    onClick={() => setQty(product._id, 1, product.stock)}
                    disabled={product.stock === 0 || qty >= product.stock}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}

          {status === "CanLoadMore" && (
            <div className="text-center pt-2">
              <Button variant="secondary" onClick={() => loadMore(20)} className="cursor-pointer">
                Load more
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function BulkOrderPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Package className="h-6 w-6 text-primary" />
          Bulk Order
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Set quantities for multiple products and add them all to your cart at once.
        </p>
      </div>
      <Unauthenticated>
        <div className="text-center py-16 space-y-4">
          <p className="text-muted-foreground">Sign in to place bulk orders</p>
          <SignInButton />
        </div>
      </Unauthenticated>
      <Authenticated>
        <BulkOrderInner />
      </Authenticated>
    </div>
  );
}

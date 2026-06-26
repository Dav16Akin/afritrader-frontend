import { useState } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Search, Package, ShoppingCart, SlidersHorizontal, X } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce.ts";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { Authenticated } from "convex/react";
import { useUserRole } from "@/hooks/use-user-role.ts";
import type { Id } from "@/convex/_generated/dataModel.d.ts";

type SortBy = "newest" | "price_asc" | "price_desc";

const PRICE_RANGES = [
  { label: "Any price", min: undefined, max: undefined },
  { label: "Under $25", min: undefined, max: 25 },
  { label: "$25 – $50", min: 25, max: 50 },
  { label: "$50 – $100", min: 50, max: 100 },
  { label: "$100 – $250", min: 100, max: 250 },
  { label: "Over $250", min: 250, max: undefined },
] as const;

function PriceDisplay({ retailPrice, wholesalePrice, minWholesaleQty }: {
  retailPrice: number;
  wholesalePrice: number;
  minWholesaleQty: number;
}) {
  const { isBusinessBuyer } = useUserRole();
  if (isBusinessBuyer) {
    return (
      <div>
        <p className="font-bold text-primary">${wholesalePrice.toFixed(2)}</p>
        <p className="text-xs text-muted-foreground">Wholesale (min {minWholesaleQty} units)</p>
      </div>
    );
  }
  return <p className="font-bold">${retailPrice.toFixed(2)}</p>;
}

function ProductCard({ product }: { product: {
  _id: Id<"products">;
  name: string;
  images: string[];
  retailPrice: number;
  wholesalePrice: number;
  minWholesaleQty: number;
  stock: number;
  slug: string;
  vendorId: Id<"vendors">;
  tags: string[];
}}) {
  const addToCart = useMutation(api.cart.addToCart);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      await addToCart({ productId: product._id, quantity: 1 });
      toast.success("Added to cart");
    } catch {
      toast.error("Sign in to add to cart");
    }
  };

  return (
    <Link
      to={`/shop/product/${product.slug}`}
      className="group block rounded-xl border border-border bg-card overflow-hidden hover:shadow-lg transition-all duration-200"
    >
      <div className="aspect-[4/3] bg-muted overflow-hidden relative">
        {product.images[0] ? (
          <img
            src={product.images[0]}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
            <Package className="h-10 w-10" />
          </div>
        )}
        {product.stock <= 5 && product.stock > 0 && (
          <Badge className="absolute top-2 left-2 bg-amber-500/90 text-white border-0 text-xs">
            Low Stock
          </Badge>
        )}
        {product.stock === 0 && (
          <Badge className="absolute top-2 left-2 bg-destructive text-destructive-foreground border-0 text-xs">
            Out of Stock
          </Badge>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-sm mb-1 truncate group-hover:text-primary transition-colors">
          {product.name}
        </h3>
        <div className="flex items-end justify-between mt-2">
          <PriceDisplay
            retailPrice={product.retailPrice}
            wholesalePrice={product.wholesalePrice}
            minWholesaleQty={product.minWholesaleQty}
          />
          <Button
            size="sm"
            className="cursor-pointer h-8 px-3 text-xs"
            onClick={handleAddToCart}
            disabled={product.stock === 0}
          >
            <ShoppingCart className="h-3.5 w-3.5 mr-1" />
            Add
          </Button>
        </div>
      </div>
    </Link>
  );
}

export default function ShopPage() {
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const categories = useQuery(api.categories.listCategories, {});
  const [selectedCategory, setSelectedCategory] = useState<Id<"categories"> | undefined>(undefined);
  const [priceRangeIdx, setPriceRangeIdx] = useState(0);
  const [sortBy, setSortBy] = useState<SortBy>("newest");

  const priceRange = PRICE_RANGES[priceRangeIdx];
  const hasActiveFilters = selectedCategory !== undefined || priceRangeIdx !== 0 || sortBy !== "newest" || search !== "";

  const { results, status, loadMore } = usePaginatedQuery(
    api.products.listProducts,
    {
      search: debouncedSearch || undefined,
      categoryId: selectedCategory,
      minPrice: priceRange.min,
      maxPrice: priceRange.max,
      sortBy: sortBy !== "newest" ? sortBy : undefined,
    },
    { initialNumItems: 24 },
  );

  const clearFilters = () => {
    setSearch("");
    setSelectedCategory(undefined);
    setPriceRangeIdx(0);
    setSortBy("newest");
  };

  const isLoading = status === "LoadingFirstPage";

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col gap-4 mb-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Shop</h1>
          {hasActiveFilters && (
            <Button size="sm" variant="ghost" className="cursor-pointer text-muted-foreground gap-1.5" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          )}
        </div>

        {/* Search bar */}
        <div className="relative max-w-lg">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Filter row */}
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center flex-wrap">
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground shrink-0">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filter:</span>
          </div>

          {/* Category pills */}
          <div className="flex gap-2 flex-wrap">
            <Button
              size="sm"
              variant={selectedCategory === undefined ? "default" : "secondary"}
              className="cursor-pointer"
              onClick={() => setSelectedCategory(undefined)}
            >
              All
            </Button>
            {categories?.map((cat) => (
              <Button
                key={cat._id}
                size="sm"
                variant={selectedCategory === cat._id ? "default" : "secondary"}
                className="cursor-pointer"
                onClick={() => setSelectedCategory(cat._id)}
              >
                {cat.name}
              </Button>
            ))}
          </div>

          <div className="flex gap-2 ml-auto">
            {/* Price range */}
            <Select value={String(priceRangeIdx)} onValueChange={(v) => setPriceRangeIdx(Number(v))}>
              <SelectTrigger className="w-36 h-8 text-sm cursor-pointer">
                <SelectValue placeholder="Price range" />
              </SelectTrigger>
              <SelectContent>
                {PRICE_RANGES.map((range, i) => (
                  <SelectItem key={i} value={String(i)}>{range.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Sort */}
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortBy)}>
              <SelectTrigger className="w-36 h-8 text-sm cursor-pointer">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest</SelectItem>
                <SelectItem value="price_asc">Price: Low to High</SelectItem>
                <SelectItem value="price_desc">Price: High to Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-border overflow-hidden">
              <Skeleton className="aspect-[4/3] w-full" />
              <div className="p-4 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : results.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><Package /></EmptyMedia>
            <EmptyTitle>No products found</EmptyTitle>
            <EmptyDescription>Try adjusting your search or filters.</EmptyDescription>
          </EmptyHeader>
          {hasActiveFilters && (
            <Button size="sm" variant="secondary" onClick={clearFilters} className="cursor-pointer mt-2">
              Clear all filters
            </Button>
          )}
        </Empty>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {results.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
          {status === "CanLoadMore" && (
            <div className="text-center mt-8">
              <Button variant="secondary" onClick={() => loadMore(24)} className="cursor-pointer">
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

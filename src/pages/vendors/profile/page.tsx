import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { motion } from "motion/react";
import { ArrowLeft, Store, MapPin, Mail, Phone, Package, ShoppingCart, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { toast } from "sonner";
import { useUserRole } from "@/hooks/use-user-role.ts";
import type { Id } from "@/convex/_generated/dataModel.d.ts";

function ProductMiniCard({ product }: {
  product: {
    _id: Id<"products">;
    name: string;
    images: string[];
    retailPrice: number;
    wholesalePrice: number;
    minWholesaleQty: number;
    stock: number;
    slug: string;
  };
}) {
  const addToCart = useMutation(api.cart.addToCart);
  const { isBusinessBuyer } = useUserRole();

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
      className="group block rounded-xl border border-border bg-card overflow-hidden hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5"
    >
      <div className="aspect-[4/3] bg-muted overflow-hidden relative">
        {product.images[0] ? (
          <img
            src={product.images[0]}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
            <Package className="h-8 w-8 opacity-30" />
          </div>
        )}
        {product.stock === 0 && (
          <Badge className="absolute top-2 left-2 bg-destructive text-destructive-foreground border-0 text-xs">
            Out of Stock
          </Badge>
        )}
      </div>
      <div className="p-3">
        <h4 className="font-medium text-sm truncate group-hover:text-primary transition-colors mb-1.5">
          {product.name}
        </h4>
        <div className="flex items-center justify-between">
          <div>
            {isBusinessBuyer ? (
              <div>
                <p className="font-bold text-primary text-sm">${product.wholesalePrice.toFixed(2)}</p>
                <p className="text-[10px] text-muted-foreground">min {product.minWholesaleQty}</p>
              </div>
            ) : (
              <p className="font-bold text-sm">${product.retailPrice.toFixed(2)}</p>
            )}
          </div>
          <Button
            size="sm"
            className="cursor-pointer h-7 px-2 text-xs"
            onClick={handleAddToCart}
            disabled={product.stock === 0}
          >
            <ShoppingCart className="h-3 w-3" />
          </Button>
        </div>
      </div>
    </Link>
  );
}

export default function VendorProfilePage() {
  const { vendorId } = useParams<{ vendorId: string }>();
  const vendor = useQuery(
    api.vendors.getVendorPublicProfile,
    vendorId ? { vendorId: vendorId as Id<"vendors"> } : "skip"
  );

  if (vendor === undefined) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
        <Skeleton className="h-8 w-40" />
        <div className="flex gap-6">
          <Skeleton className="w-24 h-24 rounded-xl shrink-0" />
          <div className="space-y-3 flex-1">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-4 w-full max-w-lg" />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-border overflow-hidden">
              <Skeleton className="aspect-[4/3] w-full" />
              <div className="p-3 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center">
        <Store className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <h1 className="text-xl font-semibold mb-2">Vendor not found</h1>
        <p className="text-muted-foreground text-sm mb-6">This vendor may not exist or is no longer active.</p>
        <Button asChild variant="secondary">
          <Link to="/vendors"><ArrowLeft className="h-4 w-4 mr-2" />Back to Vendors</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      {/* Back */}
      <Link
        to="/vendors"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> All Vendors
      </Link>

      {/* Vendor Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col sm:flex-row gap-6 p-6 rounded-2xl border border-border bg-card mb-10"
      >
        {/* Logo */}
        <div className="w-24 h-24 rounded-xl bg-muted flex items-center justify-center shrink-0 overflow-hidden border border-border">
          {vendor.logo ? (
            <img src={vendor.logo} alt={vendor.name} className="w-full h-full object-cover" />
          ) : (
            <Store className="h-10 w-10 text-muted-foreground" />
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold">{vendor.name}</h1>
            <Badge variant="secondary" className="text-xs">Verified Vendor</Badge>
          </div>

          {vendor.description && (
            <p className="text-muted-foreground leading-relaxed mb-4 max-w-2xl">
              {vendor.description}
            </p>
          )}

          <div className="flex flex-wrap gap-4">
            {vendor.address && (
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4" /> {vendor.address}
              </span>
            )}
            {vendor.email && (
              <a
                href={`mailto:${vendor.email}`}
                className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                onClick={(e) => e.stopPropagation()}
              >
                <Mail className="h-4 w-4" /> {vendor.email}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {vendor.phone && (
              <a
                href={`tel:${vendor.phone}`}
                className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                onClick={(e) => e.stopPropagation()}
              >
                <Phone className="h-4 w-4" /> {vendor.phone}
              </a>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="flex sm:flex-col gap-4 sm:gap-2 shrink-0 text-right">
          <div>
            <p className="text-2xl font-bold text-primary">{vendor.products.length}</p>
            <p className="text-xs text-muted-foreground">Products</p>
          </div>
        </div>
      </motion.div>

      {/* Products */}
      <div>
        <h2 className="text-xl font-bold mb-6">Products from {vendor.name}</h2>
        {vendor.products.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><Package /></EmptyMedia>
              <EmptyTitle>No products yet</EmptyTitle>
              <EmptyDescription>This vendor hasn't listed any products.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {vendor.products.map((product, i) => (
              <motion.div
                key={product._id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.04 * i, duration: 0.4 }}
              >
                <ProductMiniCard product={product} />
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

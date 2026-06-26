import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { ArrowRight, Building2, ShieldCheck, TrendingUp, Truck, Users, Package, ShoppingCart, Store, ChevronRight } from "lucide-react";
import { Authenticated, Unauthenticated, AuthLoading } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { toast } from "sonner";
import { useUserRole } from "@/hooks/use-user-role.ts";
import type { Id } from "@/convex/_generated/dataModel.d.ts";

const HERO_IMAGE = "https://images.unsplash.com/photo-1734255074937-4b446b8dcf18?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3NzIwMTN8MHwxfHNlYXJjaHwyfHxBZnJpY2FuJTIwbWFya2V0cGxhY2UlMjBjb2xvcmZ1bCUyMGZhYnJpYyUyMHRleHRpbGVzJTIwd2hvbGVzYWxlfGVufDB8fHx8MTc4MTcxMzkxMnww&ixlib=rb-4.1.0&q=80&w=1080";

const CATEGORY_IMAGES: Record<string, string> = {
  default: "https://images.unsplash.com/photo-1552710307-8d1c604d6319?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3NzIwMTN8MHwxfHNlYXJjaHwxfHxlbGVjdHJvbmljcyUyMHdob2xlc2FsZSUyMG1hcmtldCUyMEFmcmljYXxlbnwwfHx8fDE3ODE3MTM5MTJ8MA&ixlib=rb-4.1.0&q=80&w=400",
};

const stats = [
  { label: "Active Vendors", value: "500+" },
  { label: "Products Listed", value: "12K+" },
  { label: "Business Buyers", value: "2,400+" },
  { label: "Orders Shipped", value: "48K+" },
];

const features = [
  { icon: Building2, title: "B2B Wholesale Pricing", description: "Business buyers get exclusive wholesale rates when ordering in bulk." },
  { icon: Users, title: "Multi-Vendor Marketplace", description: "Shop from hundreds of approved vendors in one seamless platform." },
  { icon: ShieldCheck, title: "Verified Vendors", description: "Every vendor is vetted and approved before listing products." },
  { icon: Truck, title: "Order Tracking", description: "Track every order from placement to delivery in real time." },
  { icon: TrendingUp, title: "Inventory Management", description: "Vendors get real-time inventory alerts and analytics." },
  { icon: Package, title: "Purchase Orders", description: "Business buyers can submit PO numbers for streamlined procurement." },
];

function PriceDisplay({ retailPrice, wholesalePrice, minWholesaleQty }: {
  retailPrice: number;
  wholesalePrice: number;
  minWholesaleQty: number;
}) {
  const { isBusinessBuyer } = useUserRole();
  if (isBusinessBuyer) {
    return (
      <div>
        <p className="font-bold text-primary text-sm">${wholesalePrice.toFixed(2)}</p>
        <p className="text-xs text-muted-foreground">min {minWholesaleQty} units</p>
      </div>
    );
  }
  return <p className="font-bold text-sm">${retailPrice.toFixed(2)}</p>;
}

function FeaturedProductCard({ product }: {
  product: {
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
  };
}) {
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
      className="group block rounded-xl border border-border bg-card overflow-hidden hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5"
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
            <Package className="h-10 w-10 opacity-30" />
          </div>
        )}
        {product.stock <= 5 && product.stock > 0 && (
          <Badge className="absolute top-2 left-2 bg-amber-500/90 text-white border-0 text-xs">Low Stock</Badge>
        )}
        {product.stock === 0 && (
          <Badge className="absolute top-2 left-2 bg-destructive text-destructive-foreground border-0 text-xs">Out of Stock</Badge>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-sm mb-2 truncate group-hover:text-primary transition-colors">
          {product.name}
        </h3>
        <div className="flex items-end justify-between">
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

function FeaturedProducts() {
  const products = useQuery(api.products.getFeaturedProducts, { limit: 8 });

  if (products === undefined) {
    return (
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
    );
  }

  if (products.length === 0) return null;

  return (
    <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
      {products.map((product, i) => (
        <motion.div
          key={product._id}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.05 * i, duration: 0.4 }}
        >
          <FeaturedProductCard product={product} />
        </motion.div>
      ))}
    </div>
  );
}

function CategoryGrid() {
  const categories = useQuery(api.categories.listCategories, {});

  if (categories === undefined) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
    );
  }

  if (categories.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground text-sm">
        Categories coming soon — check back shortly.
      </div>
    );
  }

  const colors = [
    "from-primary/20 to-primary/5",
    "from-secondary/30 to-secondary/10",
    "from-accent/30 to-accent/10",
    "from-chart-1/20 to-chart-1/5",
    "from-chart-4/20 to-chart-4/5",
    "from-chart-5/20 to-chart-5/5",
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
      {categories.map((cat, i) => (
        <motion.div
          key={cat._id}
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.05 * i, duration: 0.4 }}
        >
          <Link
            to={`/shop`}
            className={`group flex flex-col items-center justify-center gap-2 p-5 rounded-xl bg-gradient-to-br ${colors[i % colors.length]} border border-border hover:border-primary/40 hover:shadow-md transition-all duration-200 cursor-pointer`}
          >
            <div className="w-9 h-9 rounded-lg bg-background/50 flex items-center justify-center">
              <Package className="h-5 w-5 text-foreground/60 group-hover:text-primary transition-colors" />
            </div>
            <span className="text-sm font-medium text-center leading-tight group-hover:text-primary transition-colors">
              {cat.name}
            </span>
          </Link>
        </motion.div>
      ))}
      {/* "All products" tile */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.05 * categories.length, duration: 0.4 }}
      >
        <Link
          to="/shop"
          className="group flex flex-col items-center justify-center gap-2 p-5 rounded-xl border border-dashed border-border hover:border-primary/40 hover:shadow-md transition-all duration-200 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-lg bg-background/50 flex items-center justify-center">
            <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
          </div>
          <span className="text-sm font-medium text-muted-foreground group-hover:text-primary transition-colors">All Products</span>
        </Link>
      </motion.div>
    </div>
  );
}

function VendorSpotlight() {
  const vendors = useQuery(api.vendors.listApprovedVendors, {});

  if (vendors === undefined) {
    return (
      <div className="flex gap-4 overflow-x-auto pb-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-52 shrink-0 rounded-xl" />
        ))}
      </div>
    );
  }

  if (vendors.length === 0) return null;

  const displayVendors = vendors.slice(0, 6);

  return (
    <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
      {displayVendors.map((vendor, i) => (
        <motion.div
          key={vendor._id}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.06 * i, duration: 0.4 }}
        >
          <Link
            to={`/vendors/${vendor._id}`}
            className="group flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/40 hover:shadow-md transition-all duration-200 cursor-pointer"
          >
            <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center shrink-0 overflow-hidden">
              {vendor.logo ? (
                <img src={vendor.logo} alt={vendor.name} className="w-full h-full object-cover" />
              ) : (
                <Store className="h-6 w-6 text-muted-foreground" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate group-hover:text-primary transition-colors">{vendor.name}</p>
              {vendor.description && (
                <p className="text-xs text-muted-foreground truncate mt-0.5">{vendor.description}</p>
              )}
              <Badge variant="secondary" className="mt-1 text-[10px] h-4 px-1.5">Verified</Badge>
            </div>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}

export default function Index() {
  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-sidebar text-sidebar-foreground">
        <div
          className="absolute inset-0 opacity-25 bg-cover bg-center"
          style={{ backgroundImage: `url(${HERO_IMAGE})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-sidebar via-sidebar/85 to-sidebar/40" />

        <div className="relative max-w-7xl mx-auto px-4 py-24 md:py-40">
          <motion.div
            className="max-w-2xl"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <Badge className="mb-5 bg-sidebar-primary/20 text-sidebar-primary border-sidebar-primary/30">
              B2B2C Wholesale Platform for Africa
            </Badge>
            <h1 className="text-4xl md:text-6xl font-bold leading-tight text-balance mb-6">
              Buy wholesale.{" "}
              <span className="text-sidebar-primary">Sell everywhere.</span>
            </h1>
            <p className="text-lg text-sidebar-foreground/70 mb-8 max-w-xl leading-relaxed">
              Connect with verified vendors, unlock wholesale pricing for your business, and manage your entire procurement in one place.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-sidebar-primary hover:bg-sidebar-primary/90 text-sidebar-primary-foreground cursor-pointer">
                <Link to="/shop">
                  Browse Products <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Unauthenticated>
                <SignInButton />
              </Unauthenticated>
              <Authenticated>
                <Button asChild size="lg" variant="secondary" className="cursor-pointer bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent/80">
                  <Link to="/vendor">Become a Vendor</Link>
                </Button>
              </Authenticated>
              <AuthLoading>
                <div className="h-11 w-32 bg-sidebar-accent/30 rounded-md animate-pulse" />
              </AuthLoading>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-border bg-background">
        <div className="max-w-7xl mx-auto px-4 py-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                className="text-center"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 * i, duration: 0.5 }}
              >
                <p className="text-3xl font-bold text-primary">{stat.value}</p>
                <p className="text-sm text-muted-foreground mt-1">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-4 py-16">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold mb-1">Featured Products</h2>
            <p className="text-muted-foreground text-sm">Freshly listed items from verified vendors</p>
          </div>
          <Button asChild variant="ghost" size="sm" className="cursor-pointer gap-1 text-muted-foreground hover:text-foreground">
            <Link to="/shop">
              View all <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <FeaturedProducts />
      </section>

      {/* Shop by Category */}
      <section className="bg-card/50 border-y border-border">
        <div className="max-w-7xl mx-auto px-4 py-16">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold mb-2">Shop by Category</h2>
            <p className="text-muted-foreground text-sm">Browse our full range of product categories</p>
          </div>
          <CategoryGrid />
        </div>
      </section>

      {/* Vendor Spotlight */}
      <section className="max-w-7xl mx-auto px-4 py-16">
        <div className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold mb-1">Vendor Spotlight</h2>
            <p className="text-muted-foreground text-sm">Approved, vetted suppliers ready to fulfil your orders</p>
          </div>
        </div>
        <VendorSpotlight />
      </section>

      {/* Features */}
      <section className="bg-card/50 border-t border-border">
        <div className="max-w-7xl mx-auto px-4 py-20">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-3">Built for serious commerce</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Everything you need — whether you're buying in bulk or selling at scale.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, i) => (
              <motion.div
                key={feature.title}
                className="p-6 rounded-xl border border-border bg-card hover:shadow-md transition-shadow"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.05 * i, duration: 0.5 }}
              >
                <div className="w-10 h-10 rounded-lg bg-accent flex items-center justify-center mb-4">
                  <feature.icon className="h-5 w-5 text-accent-foreground" />
                </div>
                <h3 className="font-semibold mb-2">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto px-4 py-16 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to scale your procurement?</h2>
          <p className="text-primary-foreground/70 mb-8 max-w-lg mx-auto">
            Join thousands of businesses buying smarter and vendors selling more.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button asChild size="lg" variant="secondary" className="cursor-pointer">
              <Link to="/shop">
                Start Shopping <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Unauthenticated>
              <SignInButton />
            </Unauthenticated>
          </div>
        </div>
      </section>
    </div>
  );
}

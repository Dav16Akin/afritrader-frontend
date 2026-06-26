import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Store, MapPin, Mail, Phone, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { useState } from "react";

export default function VendorDirectoryPage() {
  const vendors = useQuery(api.vendors.listApprovedVendors, {});
  const [search, setSearch] = useState("");

  const filtered = vendors?.filter((v) =>
    v.name.toLowerCase().includes(search.toLowerCase()) ||
    v.description?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Vendor Directory</h1>
        <p className="text-muted-foreground">
          Browse our network of approved, vetted wholesale suppliers.
        </p>
      </div>

      {/* Search */}
      <div className="relative max-w-md mb-8">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search vendors..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {vendors === undefined ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : filtered?.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><Store /></EmptyMedia>
            <EmptyTitle>No vendors found</EmptyTitle>
            <EmptyDescription>
              {search ? "Try a different search term." : "No approved vendors yet."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered?.map((vendor, i) => (
            <motion.div
              key={vendor._id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 * i, duration: 0.4 }}
            >
              <Link
                to={`/vendors/${vendor._id}`}
                className="group flex flex-col gap-4 p-5 rounded-xl border border-border bg-card hover:border-primary/40 hover:shadow-lg transition-all duration-200 cursor-pointer h-full"
              >
                {/* Logo + Name */}
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-muted flex items-center justify-center shrink-0 overflow-hidden border border-border">
                    {vendor.logo ? (
                      <img src={vendor.logo} alt={vendor.name} className="w-full h-full object-cover" />
                    ) : (
                      <Store className="h-7 w-7 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-base truncate group-hover:text-primary transition-colors">
                      {vendor.name}
                    </h3>
                    <Badge variant="secondary" className="mt-1 text-[10px] h-4 px-1.5">Verified Vendor</Badge>
                  </div>
                </div>

                {/* Description */}
                {vendor.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                    {vendor.description}
                  </p>
                )}

                {/* Contact info */}
                <div className="mt-auto flex flex-col gap-1.5">
                  {vendor.address && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {vendor.address}
                    </span>
                  )}
                  {vendor.email && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      {vendor.email}
                    </span>
                  )}
                  {vendor.phone && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                      <Phone className="h-3.5 w-3.5 shrink-0" />
                      {vendor.phone}
                    </span>
                  )}
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

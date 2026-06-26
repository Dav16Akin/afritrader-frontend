import { useState } from "react";
import { useQuery, useMutation, usePaginatedQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { toast } from "sonner";
import { Plus, Package, ShoppingBag, AlertTriangle, Store, Edit, Trash2, Loader2, Truck, BarChart2 } from "lucide-react";
import VendorAnalyticsTab from "./_components/VendorAnalyticsTab.tsx";
import { useUserRole } from "@/hooks/use-user-role.ts";
import { ConvexError } from "convex/values";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  confirmed: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  processing: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  shipped: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400",
  delivered: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

function ProductForm({
  onClose,
  editProduct,
}: {
  onClose: () => void;
  editProduct?: Doc<"products"> | null;
}) {
  const categories = useQuery(api.categories.listCategories, {});
  const createProduct = useMutation(api.products.createProduct);
  const updateProduct = useMutation(api.products.updateProduct);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: editProduct?.name ?? "",
    description: editProduct?.description ?? "",
    categoryId: editProduct?.categoryId ?? ("" as string),
    images: editProduct?.images.join(", ") ?? "",
    retailPrice: editProduct?.retailPrice.toString() ?? "",
    wholesalePrice: editProduct?.wholesalePrice.toString() ?? "",
    minWholesaleQty: editProduct?.minWholesaleQty.toString() ?? "10",
    sku: editProduct?.sku ?? "",
    stock: editProduct?.stock.toString() ?? "",
    lowStockThreshold: editProduct?.lowStockThreshold.toString() ?? "5",
    unit: editProduct?.unit ?? "unit",
    tags: editProduct?.tags.join(", ") ?? "",
    status: editProduct?.status ?? "active",
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.retailPrice || !form.wholesalePrice || !form.stock) {
      toast.error("Fill in all required fields");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        description: form.description || undefined,
        categoryId: form.categoryId ? (form.categoryId as Id<"categories">) : undefined,
        images: form.images.split(",").map((s) => s.trim()).filter(Boolean),
        retailPrice: parseFloat(form.retailPrice),
        wholesalePrice: parseFloat(form.wholesalePrice),
        minWholesaleQty: parseInt(form.minWholesaleQty),
        sku: form.sku || undefined,
        stock: parseInt(form.stock),
        lowStockThreshold: parseInt(form.lowStockThreshold),
        unit: form.unit || undefined,
        tags: form.tags.split(",").map((s) => s.trim()).filter(Boolean),
        status: form.status,
      };

      if (editProduct) {
        await updateProduct({ productId: editProduct._id, ...payload });
        toast.success("Product updated");
      } else {
        await createProduct(payload);
        toast.success("Product created");
      }
      onClose();
    } catch (err) {
      if (err instanceof ConvexError) {
        toast.error((err.data as { message: string }).message);
      } else {
        toast.error("Failed to save product");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <Label>Name *</Label>
          <Input value={form.name} onChange={set("name")} placeholder="Product name" className="mt-1" />
        </div>
        <div className="sm:col-span-2">
          <Label>Description</Label>
          <Textarea value={form.description} onChange={set("description")} rows={2} className="mt-1" />
        </div>
        <div>
          <Label>Retail Price *</Label>
          <Input type="number" step="0.01" value={form.retailPrice} onChange={set("retailPrice")} placeholder="0.00" className="mt-1" />
        </div>
        <div>
          <Label>Wholesale Price *</Label>
          <Input type="number" step="0.01" value={form.wholesalePrice} onChange={set("wholesalePrice")} placeholder="0.00" className="mt-1" />
        </div>
        <div>
          <Label>Min Wholesale Qty</Label>
          <Input type="number" value={form.minWholesaleQty} onChange={set("minWholesaleQty")} className="mt-1" />
        </div>
        <div>
          <Label>Stock *</Label>
          <Input type="number" value={form.stock} onChange={set("stock")} className="mt-1" />
        </div>
        <div>
          <Label>Low Stock Alert</Label>
          <Input type="number" value={form.lowStockThreshold} onChange={set("lowStockThreshold")} className="mt-1" />
        </div>
        <div>
          <Label>SKU</Label>
          <Input value={form.sku} onChange={set("sku")} placeholder="SKU-001" className="mt-1" />
        </div>
        <div>
          <Label>Unit</Label>
          <Input value={form.unit} onChange={set("unit")} placeholder="unit, kg, box..." className="mt-1" />
        </div>
        <div>
          <Label>Category</Label>
          <Select value={form.categoryId} onValueChange={(v) => setForm((f) => ({ ...f, categoryId: v }))}>
            <SelectTrigger className="mt-1"><SelectValue placeholder="Select category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {categories?.map((c) => <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Status</Label>
          <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as "active" | "inactive" | "draft" }))}>
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="sm:col-span-2">
          <Label>Images (comma-separated URLs)</Label>
          <Input value={form.images} onChange={set("images")} placeholder="https://..." className="mt-1" />
        </div>
        <div className="sm:col-span-2">
          <Label>Tags (comma-separated)</Label>
          <Input value={form.tags} onChange={set("tags")} placeholder="bulk, industrial..." className="mt-1" />
        </div>
      </div>
      <Button type="submit" className="w-full cursor-pointer" disabled={saving}>
        {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : editProduct ? "Update Product" : "Create Product"}
      </Button>
    </form>
  );
}

type VendorOrderStatus = "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";

function VendorOrderRow({ order, updateOrderStatus }: {
  order: Doc<"orders">;
  updateOrderStatus: (args: { orderId: Id<"orders">; status: VendorOrderStatus; trackingNumber?: string }) => Promise<null | void>;
}) {
  const [shipOpen, setShipOpen] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber ?? "");
  const [saving, setSaving] = useState(false);

  const handleStatusChange = async (status: string) => {
    if (status === "shipped") { setShipOpen(true); return; }
    try {
      await updateOrderStatus({ orderId: order._id, status: status as VendorOrderStatus });
      toast.success("Status updated");
    } catch { toast.error("Failed to update"); }
  };

  const handleShip = async () => {
    setSaving(true);
    try {
      await updateOrderStatus({ orderId: order._id, status: "shipped", trackingNumber: trackingNumber || undefined });
      toast.success("Order marked as shipped");
      setShipOpen(false);
    } catch { toast.error("Failed to update"); }
    finally { setSaving(false); }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-sm">{order.orderNumber}</p>
          <p className="text-xs text-muted-foreground">
            {order.items.length} items &bull; ${order.total.toFixed(2)} &bull;{" "}
            {format(new Date(order._creationTime), "MMM d, yyyy")}
          </p>
          {order.trackingNumber && (
            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
              <Truck className="h-3 w-3" /> {order.trackingNumber}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[order.status]}`}>
            {order.status}
          </span>
          <Dialog open={shipOpen} onOpenChange={setShipOpen}>
            <Select value={order.status} onValueChange={handleStatusChange}>
              <SelectTrigger className="h-7 text-xs w-32 cursor-pointer"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="confirmed">Confirmed</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="shipped">Shipped</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <DialogContent>
              <DialogHeader><DialogTitle>Mark as Shipped</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Tracking Number (optional)</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <Truck className="h-4 w-4 text-muted-foreground shrink-0" />
                    <Input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} placeholder="e.g. 1Z999AA10123456784" />
                  </div>
                </div>
                <Button className="w-full cursor-pointer" onClick={handleShip} disabled={saving}>
                  {saving ? "Saving..." : "Confirm Shipment"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}

function VendorSetup() {
  const applyAsVendor = useMutation(api.users.applyAsVendor);
  const [form, setForm] = useState({ vendorName: "", description: "", email: "" });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await applyAsVendor({ vendorName: form.vendorName, description: form.description, email: form.email });
      toast.success("Vendor application submitted! Pending admin approval.");
    } catch (err) {
      if (err instanceof ConvexError) {
        toast.error((err.data as { message: string }).message);
      } else {
        toast.error("Failed to submit application");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-16 px-4">
      <div className="text-center mb-8">
        <Store className="h-12 w-12 mx-auto text-primary mb-3" />
        <h2 className="text-2xl font-bold">Become a Vendor</h2>
        <p className="text-muted-foreground mt-2">Apply to list your products on TradeHub</p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border bg-card p-6">
        <div>
          <Label>Store Name *</Label>
          <Input value={form.vendorName} onChange={(e) => setForm((f) => ({ ...f, vendorName: e.target.value }))} className="mt-1" placeholder="My Store" />
        </div>
        <div>
          <Label>Description</Label>
          <Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="mt-1" rows={3} placeholder="Tell us about your products..." />
        </div>
        <div>
          <Label>Business Email</Label>
          <Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="mt-1" placeholder="business@example.com" />
        </div>
        <Button type="submit" className="w-full cursor-pointer" disabled={saving || !form.vendorName}>
          {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Submitting...</> : "Submit Application"}
        </Button>
      </form>
    </div>
  );
}

function VendorDashboardInner() {
  const vendor = useQuery(api.vendors.getMyVendor, {});
  const lowStock = useQuery(api.products.getLowStockProducts, {});
  const { results: products, status: productStatus } = usePaginatedQuery(api.products.listVendorProducts, {}, { initialNumItems: 20 });
  const { results: orders, status: orderStatus } = usePaginatedQuery(api.orders.getVendorOrders, {}, { initialNumItems: 20 });
  const deleteProduct = useMutation(api.products.deleteProduct);
  const updateOrderStatus = useMutation(api.orders.updateOrderStatus);
  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<Doc<"products"> | null>(null);

  if (vendor === undefined) {
    return <div className="space-y-4 p-6"><Skeleton className="h-20 w-full" /><Skeleton className="h-40 w-full" /></div>;
  }

  if (!vendor) return <VendorSetup />;

  if (vendor.status === "pending") {
    return (
      <div className="text-center py-20 px-4">
        <AlertTriangle className="h-12 w-12 mx-auto text-amber-500 mb-4" />
        <h2 className="text-xl font-bold mb-2">Application Pending</h2>
        <p className="text-muted-foreground">Your vendor application is under review. You'll be notified once approved.</p>
      </div>
    );
  }

  if (vendor.status === "suspended") {
    return (
      <div className="text-center py-20 px-4">
        <AlertTriangle className="h-12 w-12 mx-auto text-destructive mb-4" />
        <h2 className="text-xl font-bold mb-2">Account Suspended</h2>
        <p className="text-muted-foreground">Your vendor account has been suspended. Contact support for more information.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{vendor.name}</h1>
          <p className="text-muted-foreground text-sm">Vendor Dashboard</p>
        </div>
        {lowStock && lowStock.length > 0 && (
          <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-0">
            <AlertTriangle className="h-3.5 w-3.5 mr-1" /> {lowStock.length} low stock
          </Badge>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Products", value: products.length, icon: Package },
          { label: "Orders", value: orders.length, icon: ShoppingBag },
          { label: "Low Stock", value: lowStock?.length ?? 0, icon: AlertTriangle },
          { label: "Revenue", value: `$${orders.reduce((s, o) => s + o.total, 0).toFixed(0)}`, icon: Store },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-border bg-card p-4">
            <stat.icon className="h-5 w-5 text-muted-foreground mb-2" />
            <p className="text-2xl font-bold">{stat.value}</p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      <Tabs defaultValue="products">
        <TabsList>
          <TabsTrigger value="products" className="cursor-pointer">Products</TabsTrigger>
          <TabsTrigger value="orders" className="cursor-pointer">Orders</TabsTrigger>
          <TabsTrigger value="analytics" className="cursor-pointer"><BarChart2 className="h-4 w-4 mr-1 inline" />Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="products" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={productDialogOpen || editProduct !== null} onOpenChange={(o) => {
              if (!o) { setProductDialogOpen(false); setEditProduct(null); }
            }}>
              <DialogTrigger asChild>
                <Button className="cursor-pointer" onClick={() => setProductDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" /> Add Product
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{editProduct ? "Edit Product" : "New Product"}</DialogTitle>
                </DialogHeader>
                <ProductForm
                  onClose={() => { setProductDialogOpen(false); setEditProduct(null); }}
                  editProduct={editProduct}
                />
              </DialogContent>
            </Dialog>
          </div>

          {productStatus === "LoadingFirstPage" ? (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
          ) : products.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon"><Package /></EmptyMedia>
                <EmptyTitle>No products yet</EmptyTitle>
                <EmptyDescription>Add your first product to start selling.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button className="cursor-pointer" onClick={() => setProductDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" /> Add Product
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="text-left p-3 font-medium">Product</th>
                    <th className="text-left p-3 font-medium hidden sm:table-cell">Retail</th>
                    <th className="text-left p-3 font-medium hidden sm:table-cell">Wholesale</th>
                    <th className="text-left p-3 font-medium">Stock</th>
                    <th className="text-left p-3 font-medium">Status</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {products.map((p) => (
                    <tr key={p._id} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          {p.images[0] && <img src={p.images[0]} alt="" className="w-8 h-8 rounded object-cover" />}
                          <span className="font-medium truncate max-w-[120px]">{p.name}</span>
                        </div>
                      </td>
                      <td className="p-3 hidden sm:table-cell">${p.retailPrice.toFixed(2)}</td>
                      <td className="p-3 hidden sm:table-cell text-primary">${p.wholesalePrice.toFixed(2)}</td>
                      <td className="p-3">
                        <span className={p.stock <= p.lowStockThreshold ? "text-amber-600 font-medium" : ""}>{p.stock}</span>
                      </td>
                      <td className="p-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          p.status === "active" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" :
                          p.status === "draft" ? "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400" :
                          "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex gap-1 justify-end">
                          <button
                            onClick={() => setEditProduct(p)}
                            className="p-1.5 rounded hover:bg-muted cursor-pointer transition-colors"
                          >
                            <Edit className="h-3.5 w-3.5 text-muted-foreground" />
                          </button>
                          <button
                            onClick={async () => {
                              if (!confirm("Delete this product?")) return;
                              try {
                                await deleteProduct({ productId: p._id });
                                toast.success("Deleted");
                              } catch {
                                toast.error("Failed to delete");
                              }
                            }}
                            className="p-1.5 rounded hover:bg-destructive/10 cursor-pointer transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="orders" className="space-y-4">
          {orderStatus === "LoadingFirstPage" ? (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
          ) : orders.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon"><ShoppingBag /></EmptyMedia>
                <EmptyTitle>No orders yet</EmptyTitle>
                <EmptyDescription>Orders will appear here once customers start buying.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <VendorOrderRow key={order._id} order={order} updateOrderStatus={updateOrderStatus} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="analytics">
          <VendorAnalyticsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function VendorDashboard() {
  return (
    <>
      <Unauthenticated>
        <div className="text-center py-16 space-y-4">
          <p className="text-muted-foreground">Sign in to access the vendor dashboard</p>
          <SignInButton />
        </div>
      </Unauthenticated>
      <Authenticated>
        <VendorDashboardInner />
      </Authenticated>
    </>
  );
}

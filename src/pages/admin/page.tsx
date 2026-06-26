import { useQuery, useMutation, usePaginatedQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { toast } from "sonner";
import { Users, Store, Package, ShoppingBag, Plus, Trash2, Truck, BarChart2, CreditCard as CreditCardIcon } from "lucide-react";
import AdminAnalyticsTab from "./_components/AdminAnalyticsTab.tsx";
import AdminDeliveryTab from "./_components/AdminDeliveryTab.tsx";
import AdminPaymentsTab from "./_components/AdminPaymentsTab.tsx";
import { useUserRole } from "@/hooks/use-user-role.ts";
import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { ConvexError } from "convex/values";
import { format } from "date-fns";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";

const ROLE_COLORS: Record<string, string> = {
  admin: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  vendor: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  business_buyer: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  consumer: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400",
};

const VENDOR_STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  approved: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  suspended: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

function AddCategoryDialog() {
  const [open, setOpen] = useState(false);
  const createCategory = useMutation(api.categories.createCategory);
  const [form, setForm] = useState({ name: "", description: "" });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const slug = form.name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
      await createCategory({ name: form.name, slug, description: form.description || undefined });
      toast.success("Category created");
      setOpen(false);
      setForm({ name: "", description: "" });
    } catch (err) {
      if (err instanceof ConvexError) {
        toast.error((err.data as { message: string }).message);
      } else {
        toast.error("Failed to create");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="cursor-pointer"><Plus className="h-4 w-4 mr-1" />Add Category</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>New Category</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="mt-1" /></div>
          <div><Label>Description</Label><Input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="mt-1" /></div>
          <Button type="submit" className="w-full cursor-pointer" disabled={saving || !form.name}>
            {saving ? "Creating..." : "Create"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const ORDER_STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  confirmed: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  processing: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  shipped: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400",
  delivered: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

type OrderStatus = "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";

function AdminOrderRow({ order }: { order: Doc<"orders"> }) {
  const updateOrderStatus = useMutation(api.orders.updateOrderStatus);
  const [shipOpen, setShipOpen] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber ?? "");
  const [saving, setSaving] = useState(false);

  const handleStatusChange = async (status: string) => {
    if (status === "shipped") {
      setShipOpen(true);
      return;
    }
    try {
      await updateOrderStatus({ orderId: order._id, status: status as OrderStatus });
      toast.success("Status updated");
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleShip = async () => {
    setSaving(true);
    try {
      await updateOrderStatus({ orderId: order._id, status: "shipped", trackingNumber: trackingNumber || undefined });
      toast.success("Order marked as shipped");
      setShipOpen(false);
    } catch {
      toast.error("Failed to update status");
    } finally {
      setSaving(false);
    }
  };

  return (
    <tr className="hover:bg-muted/30 transition-colors">
      <td className="p-3 font-mono text-xs font-medium">{order.orderNumber}</td>
      <td className="p-3 hidden md:table-cell text-muted-foreground">{format(new Date(order._creationTime), "MMM d, yyyy")}</td>
      <td className="p-3">
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ORDER_STATUS_COLORS[order.status]}`}>
          {order.status}
        </span>
      </td>
      <td className="p-3 text-right font-semibold">${order.total.toFixed(2)}</td>
      <td className="p-3 text-right">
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
                  <Input
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. 1Z999AA10123456784"
                  />
                </div>
              </div>
              <Button className="w-full cursor-pointer" onClick={handleShip} disabled={saving}>
                {saving ? "Saving..." : "Confirm Shipment"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </td>
    </tr>
  );
}

function AdminDashboardInner() {
  const users = useQuery(api.users.listUsers, {});
  const vendors = useQuery(api.vendors.listAllVendors, {});
  const categories = useQuery(api.categories.listCategories, {});
  const { results: orders } = usePaginatedQuery(api.orders.getAllOrders, {}, { initialNumItems: 50 });

  const updateUserRole = useMutation(api.users.updateUserRole);
  const deactivateUser = useMutation(api.users.deactivateUser);
  const updateVendorStatus = useMutation(api.vendors.updateVendorStatus);
  const deleteCategory = useMutation(api.categories.deleteCategory);

  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <p className="text-muted-foreground text-sm">Platform overview & management</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Users", value: users?.length ?? "—", icon: Users },
          { label: "Vendors", value: vendors?.length ?? "—", icon: Store },
          { label: "Categories", value: categories?.length ?? "—", icon: Package },
          { label: "Revenue", value: `$${totalRevenue.toFixed(0)}`, icon: ShoppingBag },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-border bg-card p-4">
            <stat.icon className="h-5 w-5 text-muted-foreground mb-2" />
            <p className="text-2xl font-bold">{stat.value}</p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      <Tabs defaultValue="vendors">
        <TabsList>
          <TabsTrigger value="vendors" className="cursor-pointer">Vendors</TabsTrigger>
          <TabsTrigger value="users" className="cursor-pointer">Users</TabsTrigger>
          <TabsTrigger value="orders" className="cursor-pointer">Orders</TabsTrigger>
          <TabsTrigger value="categories" className="cursor-pointer">Categories</TabsTrigger>
          <TabsTrigger value="analytics" className="cursor-pointer"><BarChart2 className="h-4 w-4 mr-1 inline" />Analytics</TabsTrigger>
          <TabsTrigger value="delivery" className="cursor-pointer"><Truck className="h-4 w-4 mr-1 inline" />Delivery</TabsTrigger>
          <TabsTrigger value="payments" className="cursor-pointer"><CreditCardIcon className="h-4 w-4 mr-1 inline" />Payments</TabsTrigger>
        </TabsList>

        {/* Vendors */}
        <TabsContent value="vendors">
          {!vendors ? <Skeleton className="h-40 w-full rounded-xl" /> : vendors.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon"><Store /></EmptyMedia>
                <EmptyTitle>No vendors yet</EmptyTitle>
                <EmptyDescription>Vendor applications will appear here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="text-left p-3 font-medium">Vendor</th>
                    <th className="text-left p-3 font-medium hidden sm:table-cell">Email</th>
                    <th className="text-left p-3 font-medium">Status</th>
                    <th className="p-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {vendors.map((v) => (
                    <tr key={v._id} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3 font-medium">{v.name}</td>
                      <td className="p-3 hidden sm:table-cell text-muted-foreground">{v.email ?? "—"}</td>
                      <td className="p-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${VENDOR_STATUS_COLORS[v.status]}`}>{v.status}</span>
                      </td>
                      <td className="p-3 text-right">
                        <Select
                          value={v.status}
                          onValueChange={async (val) => {
                            try {
                              await updateVendorStatus({ vendorId: v._id, status: val as "approved" | "suspended" | "pending" });
                              toast.success("Status updated");
                            } catch { toast.error("Failed"); }
                          }}
                        >
                          <SelectTrigger className="h-7 text-xs w-28 cursor-pointer"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="approved">Approve</SelectItem>
                            <SelectItem value="suspended">Suspend</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* Users */}
        <TabsContent value="users">
          {!users ? <Skeleton className="h-40 w-full rounded-xl" /> : (
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="text-left p-3 font-medium">User</th>
                    <th className="text-left p-3 font-medium hidden sm:table-cell">Email</th>
                    <th className="text-left p-3 font-medium">Role</th>
                    <th className="p-3 font-medium text-right">Change Role</th>
                    <th className="p-3 font-medium text-right">Account</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.map((u) => (
                    <tr key={u._id} className={`hover:bg-muted/30 transition-colors ${u.isDeactivated ? "opacity-50" : ""}`}>
                      <td className="p-3 font-medium">
                        <div className="flex items-center gap-2">
                          {u.name ?? "Unnamed"}
                          {u.isDeactivated && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 font-medium">Deactivated</span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 hidden sm:table-cell text-muted-foreground">{u.email ?? "—"}</td>
                      <td className="p-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${ROLE_COLORS[u.role]}`}>
                          {u.role.replace("_", " ")}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <Select
                          value={u.role}
                          disabled={!!u.isDeactivated}
                          onValueChange={async (val) => {
                            try {
                              await updateUserRole({ userId: u._id, role: val as "admin" | "vendor" | "business_buyer" | "consumer" });
                              toast.success("Role updated");
                            } catch { toast.error("Failed"); }
                          }}
                        >
                          <SelectTrigger className="h-7 text-xs w-36 cursor-pointer"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="consumer">Consumer</SelectItem>
                            <SelectItem value="business_buyer">Business Buyer</SelectItem>
                            <SelectItem value="vendor">Vendor</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="p-3 text-right">
                        {u.role !== "admin" && (
                          <Button
                            size="sm"
                            variant={u.isDeactivated ? "secondary" : "destructive"}
                            className="cursor-pointer h-7 text-xs"
                            onClick={async () => {
                              try {
                                await deactivateUser({ userId: u._id, deactivate: !u.isDeactivated });
                                toast.success(u.isDeactivated ? "Account reactivated" : "Account deactivated");
                              } catch (err) {
                                if (err instanceof ConvexError) {
                                  toast.error((err.data as { message: string }).message);
                                } else {
                                  toast.error("Failed");
                                }
                              }
                            }}
                          >
                            {u.isDeactivated ? "Reactivate" : "Deactivate"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* Orders */}
        <TabsContent value="orders">
          {orders.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon"><ShoppingBag /></EmptyMedia>
                <EmptyTitle>No orders yet</EmptyTitle>
                <EmptyDescription>Platform orders will appear here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="text-left p-3 font-medium">Order</th>
                    <th className="text-left p-3 font-medium hidden md:table-cell">Date</th>
                    <th className="text-left p-3 font-medium">Status</th>
                    <th className="text-right p-3 font-medium">Total</th>
                    <th className="p-3 font-medium text-right">Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {orders.map((o) => (
                    <AdminOrderRow key={o._id} order={o} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* Categories */}
        <TabsContent value="categories" className="space-y-4">
          <div className="flex justify-end">
            <AddCategoryDialog />
          </div>
          {!categories ? <Skeleton className="h-40 w-full" /> : categories.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon"><Package /></EmptyMedia>
                <EmptyTitle>No categories yet</EmptyTitle>
                <EmptyDescription>Create categories to organize your products.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
              {categories.map((cat) => (
                <div key={cat._id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-card">
                  <div>
                    <p className="font-medium text-sm">{cat.name}</p>
                    {cat.description && <p className="text-xs text-muted-foreground">{cat.description}</p>}
                  </div>
                  <button
                    onClick={async () => {
                      if (!confirm("Delete this category?")) return;
                      try {
                        await deleteCategory({ categoryId: cat._id });
                        toast.success("Deleted");
                      } catch { toast.error("Failed"); }
                    }}
                    className="p-1.5 rounded hover:bg-destructive/10 cursor-pointer text-destructive transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="analytics">
          <AdminAnalyticsTab />
        </TabsContent>

        <TabsContent value="delivery">
          <AdminDeliveryTab />
        </TabsContent>

        <TabsContent value="payments">
          <AdminPaymentsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function AccessGuard({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useUserRole();
  const navigate = useNavigate();

  useEffect(() => {
    if (user !== undefined && !isAdmin) {
      navigate("/");
    }
  }, [user, isAdmin, navigate]);

  if (!user) return <Skeleton className="h-screen w-full" />;
  if (!isAdmin) return null;

  return <>{children}</>;
}

export default function AdminDashboard() {
  return (
    <>
      <Unauthenticated>
        <div className="text-center py-16 space-y-4">
          <p className="text-muted-foreground">Sign in to access the admin dashboard</p>
          <SignInButton />
        </div>
      </Unauthenticated>
      <Authenticated>
        <AccessGuard>
          <AdminDashboardInner />
        </AccessGuard>
      </Authenticated>
    </>
  );
}

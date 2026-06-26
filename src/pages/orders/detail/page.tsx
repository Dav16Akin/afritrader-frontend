import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Button } from "@/components/ui/button.tsx";
import { ArrowLeft, Package, MapPin, Truck, RotateCcw } from "lucide-react";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { format } from "date-fns";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { toast } from "sonner";
import { useState } from "react";

const STATUS_STEPS = ["pending", "confirmed", "processing", "shipped", "delivered"];

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  confirmed: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  processing: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  shipped: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400",
  delivered: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

function OrderDetailInner({ orderId }: { orderId: Id<"orders"> }) {
  const order = useQuery(api.orders.getOrderById, { orderId });
  const reorderItems = useMutation(api.buyer.reorderItems);
  const [reordering, setReordering] = useState(false);

  const handleReorder = async () => {
    setReordering(true);
    try {
      const count = await reorderItems({ orderId });
      toast.success(`${count} item${count !== 1 ? "s" : ""} added to cart`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to reorder";
      toast.error(msg);
    } finally {
      setReordering(false);
    }
  };

  if (!order) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-60 w-full rounded-xl" />
      </div>
    );
  }

  const currentStep = STATUS_STEPS.indexOf(order.status);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{order.orderNumber}</h2>
          <p className="text-sm text-muted-foreground">
            Placed {format(new Date(order._creationTime), "MMMM d, yyyy 'at' h:mm a")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-sm px-3 py-1 rounded-full font-medium ${STATUS_COLORS[order.status]}`}>
            {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
          </span>
          <Button
            size="sm"
            variant="secondary"
            className="cursor-pointer"
            onClick={handleReorder}
            disabled={reordering}
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
            {reordering ? "Adding…" : "Reorder"}
          </Button>
        </div>
      </div>

      {/* Progress tracker */}
      {order.status !== "cancelled" && (
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between relative">
            <div className="absolute left-0 right-0 top-4 h-0.5 bg-border -z-0" />
            {STATUS_STEPS.map((step, i) => (
              <div key={step} className="flex flex-col items-center gap-1.5 z-10">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                    i <= currentStep
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground border border-border"
                  }`}
                >
                  {i + 1}
                </div>
                <span className="text-[10px] text-muted-foreground capitalize hidden sm:block">{step}</span>
              </div>
            ))}
          </div>
          {order.trackingNumber && (
            <div className="flex items-center gap-2 mt-4 text-sm text-muted-foreground">
              <Truck className="h-4 w-4" />
              Tracking: <span className="font-mono font-medium text-foreground">{order.trackingNumber}</span>
            </div>
          )}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Items */}
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Package className="h-4 w-4" /> Items
          </h3>
          <div className="space-y-3">
            {order.items.map((item, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  {item.productName} <span className="font-medium text-foreground">×{item.quantity}</span>
                </span>
                <span className="font-medium">${item.subtotal.toFixed(2)}</span>
              </div>
            ))}
            <div className="border-t border-border pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span><span>${order.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Tax</span><span>${order.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-semibold text-base">
                <span>Total</span><span>${order.total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Shipping */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <h3 className="font-semibold flex items-center gap-2">
            <MapPin className="h-4 w-4" /> Shipping Address
          </h3>
          <div className="text-sm text-muted-foreground space-y-0.5">
            <p className="text-foreground font-medium">{order.shippingAddress.name}</p>
            <p>{order.shippingAddress.line1}</p>
            {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
            <p>{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.zip}</p>
            <p>{order.shippingAddress.country}</p>
          </div>
          {order.isPo && order.poNumber && (
            <div>
              <p className="text-xs text-muted-foreground">PO Number</p>
              <p className="font-mono font-medium">{order.poNumber}</p>
            </div>
          )}
          {order.notes && (
            <div>
              <p className="text-xs text-muted-foreground">Notes</p>
              <p className="text-sm">{order.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <Link to="/orders" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
        <ArrowLeft className="h-4 w-4" /> Back to Orders
      </Link>
      <h1 className="text-2xl font-bold mb-6">Order Details</h1>
      <Unauthenticated>
        <div className="text-center py-16 space-y-4">
          <p className="text-muted-foreground">Sign in to view order details</p>
          <SignInButton />
        </div>
      </Unauthenticated>
      <Authenticated>
        {orderId && <OrderDetailInner orderId={orderId as Id<"orders">} />}
      </Authenticated>
    </div>
  );
}

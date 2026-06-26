import { usePaginatedQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent } from "@/components/ui/empty.tsx";
import { Package, ArrowRight } from "lucide-react";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  confirmed: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  processing: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
  shipped: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400",
  delivered: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

function OrdersInner() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.orders.getMyOrders,
    {},
    { initialNumItems: 20 },
  );

  if (status === "LoadingFirstPage") {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><Package /></EmptyMedia>
          <EmptyTitle>No orders yet</EmptyTitle>
          <EmptyDescription>Place an order to get started.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild className="cursor-pointer">
            <Link to="/shop">Browse Products</Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="space-y-3">
      {results.map((order) => (
        <Link
          key={order._id}
          to={`/orders/${order._id}`}
          className="flex items-center justify-between p-4 rounded-xl border border-border bg-card hover:shadow-md transition-all gap-4"
        >
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <p className="font-medium text-sm">{order.orderNumber}</p>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[order.status]}`}>
                {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
              </span>
              {order.isPo && <Badge variant="secondary" className="text-xs">PO</Badge>}
            </div>
            <p className="text-xs text-muted-foreground">
              {order.items.length} item{order.items.length !== 1 ? "s" : ""} &bull;{" "}
              {format(new Date(order._creationTime), "MMM d, yyyy")}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="font-semibold">${order.total.toFixed(2)}</p>
            <ArrowRight className="h-4 w-4 text-muted-foreground ml-auto mt-1" />
          </div>
        </Link>
      ))}
      {status === "CanLoadMore" && (
        <Button variant="secondary" className="w-full cursor-pointer" onClick={() => loadMore(20)}>
          Load more
        </Button>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold mb-6">My Orders</h1>
      <Unauthenticated>
        <div className="text-center py-16 space-y-4">
          <p className="text-muted-foreground">Sign in to view your orders</p>
          <SignInButton />
        </div>
      </Unauthenticated>
      <Authenticated>
        <OrdersInner />
      </Authenticated>
    </div>
  );
}

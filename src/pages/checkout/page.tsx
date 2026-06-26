import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { toast } from "sonner";
import { useUserRole } from "@/hooks/use-user-role.ts";
import { ConvexError } from "convex/values";
import { Loader2, Truck, Globe, MapPin, Wallet, CreditCard, AlertCircle } from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { cn } from "@/lib/utils.ts";

// ─── Delivery Selector ────────────────────────────────────────────────────────

type DeliveryMethod = {
  _id: Id<"delivery_methods">;
  name: string;
  carrier: string;
  finalRate: number;
  estimatedDays: string;
  zoneType: "local" | "international";
  zoneName: string;
};

function DeliverySelector({
  country,
  subtotal,
  value,
  onChange,
}: {
  country: string;
  subtotal: number;
  value: Id<"delivery_methods"> | null;
  onChange: (id: Id<"delivery_methods"> | null, fee: number) => void;
}) {
  const methods = useQuery(
    api.delivery.getAvailableMethodsForCountry,
    country.length >= 2 ? { countryCode: country } : "skip",
  );
  const settings = useQuery(api.delivery.getDeliverySettings, {});
  const isFreeShipping = !!settings?.freeShippingThreshold && subtotal >= settings.freeShippingThreshold;

  const handleAutoSelect = useCallback(() => {
    if (methods && methods.length > 0 && !value) {
      const first = methods[0];
      onChange(first._id, isFreeShipping ? 0 : first.finalRate);
    }
  }, [methods, value, isFreeShipping, onChange]);

  useEffect(() => { handleAutoSelect(); }, [handleAutoSelect]);

  if (country.length < 2) return null;
  if (methods === undefined) return <Skeleton className="h-20 w-full" />;
  if (methods.length === 0) return (
    <p className="text-sm text-muted-foreground py-2">No delivery methods available for this destination.</p>
  );

  return (
    <div className="space-y-2">
      {isFreeShipping && (
        <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium bg-emerald-50 dark:bg-emerald-900/20 rounded-lg px-3 py-2">
          Free shipping applied on orders above {settings?.currency ?? "$"}{settings?.freeShippingThreshold?.toFixed(2)}
        </div>
      )}
      {methods.map((m: DeliveryMethod) => {
        const fee = isFreeShipping ? 0 : m.finalRate;
        const selected = value === m._id;
        return (
          <button key={m._id} type="button" onClick={() => onChange(m._id, fee)}
            className={cn("w-full text-left rounded-lg border px-4 py-3 transition-all cursor-pointer",
              selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-muted-foreground/40"
            )}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {m.zoneType === "local"
                  ? <MapPin className="h-4 w-4 text-emerald-500 shrink-0" />
                  : <Globe className="h-4 w-4 text-blue-500 shrink-0" />}
                <div>
                  <p className="text-sm font-medium">{m.name} <span className="text-muted-foreground font-normal text-xs">via {m.carrier}</span></p>
                  <p className="text-xs text-muted-foreground">{m.estimatedDays}</p>
                </div>
              </div>
              <p className="text-sm font-semibold shrink-0">
                {isFreeShipping
                  ? <span className="text-emerald-600 dark:text-emerald-400">Free</span>
                  : `${settings?.currency ?? "$"}${fee.toFixed(2)}`}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

// ─── Payment Rail Selector ────────────────────────────────────────────────────

type PayRail = {
  _id: Id<"payment_rails">;
  name: string;
  provider: string;
  type: "local" | "international";
  processingFeeType: "percentage" | "flat";
  processingFeeValue: number;
  estimatedSettlement: string;
  instructions?: string;
  exampleFeeOn100: number;
};

function PaymentRailSelector({
  country,
  orderTotal,
  value,
  onChange,
}: {
  country: string;
  orderTotal: number;
  value: Id<"payment_rails"> | null;
  onChange: (id: Id<"payment_rails"> | null, fee: number) => void;
}) {
  const rails = useQuery(
    api.payments.getActiveRailsForCountry,
    country.length >= 2 ? { countryCode: country } : "skip",
  );
  const paySettings = useQuery(api.payments.getPaymentSettings, {});

  const calcFee = (rail: PayRail) => {
    const base = rail.processingFeeType === "percentage"
      ? orderTotal * (rail.processingFeeValue / 100)
      : rail.processingFeeValue;
    if (!paySettings) return base;
    return paySettings.markupType === "percentage"
      ? base * (1 + paySettings.markupValue / 100)
      : base + paySettings.markupValue;
  };

  const handleAutoSelect = useCallback(() => {
    if (rails && rails.length > 0 && !value) {
      const first = rails[0];
      onChange(first._id, calcFee(first as PayRail));
    }
  }, [rails, value, onChange]);

  useEffect(() => { handleAutoSelect(); }, [handleAutoSelect]);

  if (country.length < 2) return null;
  if (rails === undefined) return <Skeleton className="h-20 w-full" />;
  if (rails.length === 0) return (
    <p className="text-sm text-muted-foreground py-2">No payment methods available for your country. Contact support.</p>
  );

  const currency = paySettings?.currency ?? "$";

  return (
    <div className="space-y-2">
      {rails.map((r) => {
        const rail = r as PayRail;
        const fee = calcFee(rail);
        const selected = value === rail._id;
        return (
          <button key={rail._id} type="button" onClick={() => onChange(rail._id, fee)}
            className={cn("w-full text-left rounded-lg border px-4 py-3 transition-all cursor-pointer",
              selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-muted-foreground/40"
            )}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {rail.type === "local"
                  ? <MapPin className="h-4 w-4 text-emerald-500 shrink-0" />
                  : <Globe className="h-4 w-4 text-blue-500 shrink-0" />}
                <div>
                  <p className="text-sm font-medium">{rail.name} <span className="text-muted-foreground font-normal text-xs">via {rail.provider}</span></p>
                  <p className="text-xs text-muted-foreground">{rail.estimatedSettlement}</p>
                  {selected && rail.instructions && (
                    <p className="text-xs text-muted-foreground mt-1 whitespace-pre-line bg-muted/40 rounded px-2 py-1">{rail.instructions}</p>
                  )}
                </div>
              </div>
              <p className="text-sm font-semibold shrink-0 text-right">
                <span>{currency}{fee.toFixed(2)}</span>
                <span className="block text-[10px] text-muted-foreground font-normal">processing fee</span>
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

// ─── Wallet Balance Display ───────────────────────────────────────────────────

function WalletBalanceBox({
  total,
  payFee,
  currency,
  useWallet,
  onToggle,
}: {
  total: number;
  payFee: number;
  currency: string;
  useWallet: boolean;
  onToggle: (v: boolean) => void;
}) {
  const wallet = useQuery(api.payments.getMyWallet, {});
  if (wallet === undefined) return <Skeleton className="h-16 w-full rounded-lg" />;

  const required = total + payFee;
  const hasEnough = (wallet?.balance ?? 0) >= required;

  return (
    <div className={cn(
      "rounded-lg border p-4 transition-all",
      useWallet ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border",
    )}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-primary shrink-0" />
          <div>
            <p className="text-sm font-medium">Pay from Wallet</p>
            <p className="text-xs text-muted-foreground">
              Balance: <span className={cn("font-semibold", hasEnough ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")}>
                {currency}{(wallet?.balance ?? 0).toFixed(2)}
              </span>
              {!hasEnough && <span className="ml-1 text-red-500">(insufficient — need {currency}{required.toFixed(2)})</span>}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={!wallet || !hasEnough}
          onClick={() => onToggle(!useWallet)}
          className={cn(
            "px-3 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer",
            useWallet ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/80",
            (!wallet || !hasEnough) && "opacity-40 cursor-not-allowed",
          )}
        >
          {useWallet ? "Selected" : "Use Wallet"}
        </button>
      </div>
      {!wallet && (
        <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
          <AlertCircle className="h-3 w-3" /> No wallet yet. <a href="/wallet" className="underline">Create one</a> to pay from balance.
        </p>
      )}
    </div>
  );
}

// ─── Checkout Form ────────────────────────────────────────────────────────────

function CheckoutForm() {
  const cart = useQuery(api.cart.getMyCart, {});
  const deliverySettings = useQuery(api.delivery.getDeliverySettings, {});
  const paySettings = useQuery(api.payments.getPaymentSettings, {});
  const { isBusinessBuyer } = useUserRole();
  const placeOrder = useMutation(api.orders.placeOrder);
  const payOrderFromWallet = useMutation(api.payments.payOrderFromWallet);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const [selectedDeliveryId, setSelectedDeliveryId] = useState<Id<"delivery_methods"> | null>(null);
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [selectedRailId, setSelectedRailId] = useState<Id<"payment_rails"> | null>(null);
  const [payFee, setPayFee] = useState(0);
  const [useWallet, setUseWallet] = useState(false);

  const [form, setForm] = useState({
    name: "", line1: "", line2: "", city: "", state: "", zip: "", country: "ZA", poNumber: "", notes: "",
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const subtotal = (cart?.items ?? []).reduce((sum, item) => {
    if (!item.product) return sum;
    const isWholesale = isBusinessBuyer && item.quantity >= item.product.minWholesaleQty;
    return sum + (isWholesale ? item.product.wholesalePrice : item.product.retailPrice) * item.quantity;
  }, 0);
  const tax = Math.round(subtotal * 0.1 * 100) / 100;
  const isFreeShipping = !!deliverySettings?.freeShippingThreshold && subtotal >= deliverySettings.freeShippingThreshold;
  const effectiveDelivery = isFreeShipping ? 0 : deliveryFee;
  const orderTotal = subtotal + tax + effectiveDelivery;
  const currency = paySettings?.currency ?? deliverySettings?.currency ?? "$";

  const handleDeliveryChange = useCallback((id: Id<"delivery_methods"> | null, fee: number) => {
    setSelectedDeliveryId(id); setDeliveryFee(fee);
  }, []);

  const handleRailChange = useCallback((id: Id<"payment_rails"> | null, fee: number) => {
    setSelectedRailId(id); setPayFee(fee); setUseWallet(false);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.line1 || !form.city || !form.state || !form.zip) {
      toast.error("Please fill in all required shipping fields"); return;
    }
    if (!selectedRailId && !useWallet) {
      toast.error("Please select a payment method"); return;
    }
    setLoading(true);
    try {
      const orderIds = await placeOrder({
        shippingAddress: { name: form.name, line1: form.line1, line2: form.line2 || undefined, city: form.city, state: form.state, zip: form.zip, country: form.country },
        poNumber: form.poNumber || undefined,
        notes: form.notes || undefined,
        deliveryMethodId: selectedDeliveryId ?? undefined,
      });

      // If paying from wallet, trigger wallet payment immediately
      if (useWallet && selectedRailId && orderIds.length > 0) {
        for (const orderId of orderIds) {
          await payOrderFromWallet({ orderId, railId: selectedRailId });
        }
        toast.success("Order placed and paid from wallet!");
      } else {
        toast.success("Order placed! Complete payment via your selected method.");
      }
      navigate(`/orders/${orderIds[0]}`);
    } catch (err) {
      if (err instanceof ConvexError) toast.error((err.data as { message: string }).message);
      else toast.error("Failed to place order");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Shipping */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-semibold mb-4">Shipping Address</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label>Full Name *</Label>
                <Input value={form.name} onChange={set("name")} placeholder="John Smith" className="mt-1" />
              </div>
              <div className="sm:col-span-2">
                <Label>Address Line 1 *</Label>
                <Input value={form.line1} onChange={set("line1")} placeholder="123 Main St" className="mt-1" />
              </div>
              <div className="sm:col-span-2">
                <Label>Address Line 2</Label>
                <Input value={form.line2} onChange={set("line2")} placeholder="Suite 100" className="mt-1" />
              </div>
              <div>
                <Label>City *</Label>
                <Input value={form.city} onChange={set("city")} placeholder="Cape Town" className="mt-1" />
              </div>
              <div>
                <Label>Province / State *</Label>
                <Input value={form.state} onChange={set("state")} placeholder="Western Cape" className="mt-1" />
              </div>
              <div>
                <Label>Postal Code *</Label>
                <Input value={form.zip} onChange={set("zip")} placeholder="8001" className="mt-1" />
              </div>
              <div>
                <Label>Country (ISO code)</Label>
                <Input value={form.country} onChange={set("country")} placeholder="ZA" className="mt-1" />
                <p className="text-xs text-muted-foreground mt-1">e.g. ZA, NG, US, GB</p>
              </div>
            </div>
          </div>

          {/* Delivery */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-semibold mb-4 flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" /> Delivery Method
            </h2>
            <DeliverySelector country={form.country} subtotal={subtotal} value={selectedDeliveryId} onChange={handleDeliveryChange} />
          </div>

          {/* Payment */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-semibold mb-4 flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" /> Payment Method
            </h2>
            <div className="space-y-3">
              <PaymentRailSelector country={form.country} orderTotal={orderTotal} value={useWallet ? null : selectedRailId} onChange={handleRailChange} />
              <div className="relative flex items-center gap-2 my-2">
                <div className="flex-1 border-t border-border" />
                <span className="text-xs text-muted-foreground">or pay instantly</span>
                <div className="flex-1 border-t border-border" />
              </div>
              {selectedRailId && (
                <WalletBalanceBox total={orderTotal} payFee={payFee} currency={currency} useWallet={useWallet} onToggle={setUseWallet} />
              )}
            </div>
          </div>

          {/* B2B */}
          {isBusinessBuyer && (
            <div className="rounded-xl border border-border bg-card p-6">
              <h2 className="font-semibold mb-4">B2B Details</h2>
              <div>
                <Label>PO Number</Label>
                <Input value={form.poNumber} onChange={set("poNumber")} placeholder="PO-2024-001" className="mt-1" />
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="font-semibold mb-4">Order Notes</h2>
            <Textarea value={form.notes} onChange={set("notes")} placeholder="Special instructions..." rows={3} />
          </div>
        </div>

        {/* Summary */}
        <div className="rounded-xl border border-border bg-card p-5 h-fit sticky top-20 space-y-4">
          <h2 className="font-semibold text-lg">Order Summary</h2>
          <div className="space-y-1.5 text-sm max-h-40 overflow-y-auto">
            {cart?.items.map((item) => {
              if (!item.product) return null;
              const isWholesale = isBusinessBuyer && item.quantity >= item.product.minWholesaleQty;
              const price = isWholesale ? item.product.wholesalePrice : item.product.retailPrice;
              return (
                <div key={item.productId} className="flex justify-between">
                  <span className="text-muted-foreground truncate max-w-[60%]">{item.product.name} ×{item.quantity}</span>
                  <span>{currency}{(price * item.quantity).toFixed(2)}</span>
                </div>
              );
            })}
          </div>
          <div className="space-y-2 text-sm border-t border-border pt-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{currency}{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax (10%)</span>
              <span>{currency}{tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery</span>
              {effectiveDelivery === 0 && selectedDeliveryId
                ? <span className="text-emerald-600 dark:text-emerald-400 font-medium">Free</span>
                : effectiveDelivery > 0
                ? <span>{currency}{effectiveDelivery.toFixed(2)}</span>
                : <span className="text-muted-foreground italic text-xs">Select above</span>}
            </div>
            {payFee > 0 && !useWallet && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment fee</span>
                <span>{currency}{payFee.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-base border-t border-border pt-2">
              <span>Total</span>
              <span>{currency}{(orderTotal + (useWallet ? payFee : payFee)).toFixed(2)}</span>
            </div>
          </div>
          {useWallet && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-900/20 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
              <Wallet className="h-3.5 w-3.5 shrink-0" /> Paying instantly from wallet balance
            </div>
          )}
          <Button type="submit" className="w-full cursor-pointer" disabled={loading || !cart?.items.length}>
            {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Placing Order...</> : useWallet ? "Pay & Place Order" : "Place Order"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export default function CheckoutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold mb-6">Checkout</h1>
      <Unauthenticated>
        <div className="text-center py-16 space-y-4">
          <p className="text-muted-foreground">Sign in to complete checkout</p>
          <SignInButton />
        </div>
      </Unauthenticated>
      <Authenticated>
        <CheckoutForm />
      </Authenticated>
    </div>
  );
}

import { useState } from "react";
import { useQuery, useMutation, usePaginatedQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Authenticated, Unauthenticated } from "convex/react";
import { SignInButton } from "@/components/ui/signin.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { toast } from "sonner";
import { ConvexError } from "convex/values";
import { Wallet, ArrowDownLeft, ArrowUpRight, RefreshCw, Plus, Globe, MapPin, Clock } from "lucide-react";
import { format } from "date-fns";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { cn } from "@/lib/utils.ts";
import { motion } from "motion/react";

// ─── Types ────────────────────────────────────────────────────────────────────
type TxType = "topup" | "payment" | "refund" | "payout" | "commission" | "adjustment";

const TX_LABELS: Record<TxType, string> = {
  topup: "Top-up",
  payment: "Payment",
  refund: "Refund",
  payout: "Payout",
  commission: "Commission",
  adjustment: "Adjustment",
};

const TX_COLORS: Record<TxType, string> = {
  topup: "text-emerald-600 dark:text-emerald-400",
  payment: "text-red-500",
  refund: "text-emerald-600 dark:text-emerald-400",
  payout: "text-amber-500",
  commission: "text-purple-500",
  adjustment: "text-blue-500",
};

// ─── Top-up Dialog ─────────────────────────────────────────────────────────────
function TopupDialog() {
  const [open, setOpen] = useState(false);
  const rails = useQuery(api.payments.listPaymentRails, {});
  const requestTopup = useMutation(api.payments.requestTopup);
  const settings = useQuery(api.payments.getPaymentSettings, {});
  const [form, setForm] = useState({ amount: "", railId: "", proof: "" });
  const [saving, setSaving] = useState(false);

  const activeRails = rails?.filter((r) => r.isActive) ?? [];
  const selectedRail = activeRails.find((r) => r._id === form.railId);
  const currency = settings?.currency ?? "$";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(form.amount);
    if (!form.railId || isNaN(amount) || amount <= 0) {
      toast.error("Select a payment rail and enter a valid amount");
      return;
    }
    setSaving(true);
    try {
      await requestTopup({
        amount,
        railId: form.railId as Id<"payment_rails">,
        proofOfPayment: form.proof || undefined,
      });
      toast.success("Top-up request submitted — pending admin approval");
      setOpen(false);
      setForm({ amount: "", railId: "", proof: "" });
    } catch (err) {
      if (err instanceof ConvexError) toast.error((err.data as { message: string }).message);
      else toast.error("Failed to submit request");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="cursor-pointer gap-2"><Plus className="h-4 w-4" />Add Funds</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Request Wallet Top-up</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Amount ({currency})</Label>
            <Input className="mt-1" type="number" min="1" step="0.01" placeholder="e.g. 500.00"
              value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
          </div>
          <div>
            <Label>Payment Method</Label>
            <Select value={form.railId} onValueChange={(v) => setForm((f) => ({ ...f, railId: v }))}>
              <SelectTrigger className="mt-1 cursor-pointer"><SelectValue placeholder="Select method..." /></SelectTrigger>
              <SelectContent>
                {activeRails.map((r) => (
                  <SelectItem key={r._id} value={r._id}>
                    <span className="flex items-center gap-2">
                      {r.type === "local" ? <MapPin className="h-3.5 w-3.5 text-emerald-500" /> : <Globe className="h-3.5 w-3.5 text-blue-500" />}
                      {r.name} — {r.provider}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {selectedRail?.instructions && (
            <div className="rounded-lg bg-muted/60 px-4 py-3 text-sm text-muted-foreground whitespace-pre-line">
              <p className="font-medium text-foreground mb-1">Payment Instructions</p>
              {selectedRail.instructions}
            </div>
          )}
          <div>
            <Label>Proof of Payment URL (optional)</Label>
            <Input className="mt-1" placeholder="https://… or leave blank" value={form.proof}
              onChange={(e) => setForm((f) => ({ ...f, proof: e.target.value }))} />
          </div>
          <Button type="submit" disabled={saving} className="w-full cursor-pointer">
            {saving ? "Submitting..." : "Submit Request"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Transaction Row ──────────────────────────────────────────────────────────
function TxRow({ tx }: { tx: { type: string; amount: number; balanceAfter: number; description: string; createdAt: string; status: string; processingFee?: number } }) {
  const isCredit = tx.amount > 0;
  return (
    <div className="flex items-center justify-between py-3 px-1 border-b border-border last:border-0">
      <div className="flex items-center gap-3">
        <div className={cn("p-2 rounded-lg", isCredit ? "bg-emerald-50 dark:bg-emerald-900/20" : "bg-red-50 dark:bg-red-900/20")}>
          {isCredit
            ? <ArrowDownLeft className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            : <ArrowUpRight className="h-4 w-4 text-red-500" />
          }
        </div>
        <div>
          <p className="text-sm font-medium">{TX_LABELS[tx.type as TxType] ?? tx.type}</p>
          <p className="text-xs text-muted-foreground">{tx.description}</p>
          <p className="text-[11px] text-muted-foreground/70">
            {format(new Date(tx.createdAt), "MMM d, yyyy · h:mm a")}
          </p>
        </div>
      </div>
      <div className="text-right shrink-0">
        <p className={cn("text-sm font-semibold", TX_COLORS[tx.type as TxType] ?? "text-foreground")}>
          {isCredit ? "+" : ""}{tx.amount.toFixed(2)}
        </p>
        <p className="text-xs text-muted-foreground">Bal: {tx.balanceAfter.toFixed(2)}</p>
        {tx.processingFee && tx.processingFee > 0 && (
          <p className="text-[10px] text-muted-foreground/60">Fee: {tx.processingFee.toFixed(2)}</p>
        )}
      </div>
    </div>
  );
}

// ─── Topup History ────────────────────────────────────────────────────────────
function TopupHistory() {
  const { results: requests, status, loadMore } = usePaginatedQuery(
    api.payments.getMyTopupRequests, {}, { initialNumItems: 5 },
  );
  if (requests.length === 0) return null;
  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <h3 className="font-semibold text-sm flex items-center gap-2"><Clock className="h-4 w-4 text-muted-foreground" />Top-up Requests</h3>
      {requests.map((req) => (
        <div key={req._id} className="flex items-center justify-between py-2 border-b border-border last:border-0 text-sm">
          <div>
            <p className="font-medium">${req.amount.toFixed(2)}</p>
            <p className="text-xs text-muted-foreground">{format(new Date(req.createdAt), "MMM d, yyyy")}</p>
          </div>
          <Badge variant={req.status === "approved" ? "default" : req.status === "rejected" ? "destructive" : "secondary"}>
            {req.status}
          </Badge>
        </div>
      ))}
      {status === "CanLoadMore" && (
        <Button variant="ghost" size="sm" className="w-full cursor-pointer" onClick={() => loadMore(5)}>Load more</Button>
      )}
    </div>
  );
}

// ─── Wallet Page Inner ────────────────────────────────────────────────────────
function WalletPageInner() {
  const wallet = useQuery(api.payments.getMyWallet, {});
  const ensureWallet = useMutation(api.payments.ensureMyWallet);
  const settings = useQuery(api.payments.getPaymentSettings, {});
  const { results: transactions, status, loadMore } = usePaginatedQuery(
    api.payments.getWalletTransactions, {}, { initialNumItems: 20 },
  );
  const [creating, setCreating] = useState(false);

  const currency = settings?.currency ?? "$";

  const handleCreateWallet = async () => {
    setCreating(true);
    try {
      await ensureWallet({});
      toast.success("Wallet created!");
    } catch { toast.error("Failed to create wallet"); }
    finally { setCreating(false); }
  };

  if (wallet === undefined) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-60 w-full rounded-xl" />
      </div>
    );
  }

  if (!wallet) {
    return (
      <div className="text-center py-20 space-y-4">
        <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
          <Wallet className="h-8 w-8 text-primary" />
        </div>
        <h2 className="font-semibold text-xl">No wallet yet</h2>
        <p className="text-muted-foreground text-sm max-w-sm mx-auto">Create your Afritrader wallet to pay for orders, receive refunds, and track your balance.</p>
        <Button onClick={handleCreateWallet} disabled={creating} className="cursor-pointer">
          {creating ? "Creating..." : "Create Wallet"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Balance card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" as const }}
        className="rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-6 flex items-center justify-between"
      >
        <div>
          <p className="text-sm opacity-80 mb-1">Available Balance</p>
          <p className="text-4xl font-bold tracking-tight">{currency}{wallet.balance.toFixed(2)}</p>
          <p className="text-xs opacity-60 mt-1">{wallet.currency} · Afritrader Wallet</p>
        </div>
        <div className="flex flex-col gap-2 items-end">
          <TopupDialog />
          <p className="text-[11px] opacity-60">{wallet.isActive ? "Active" : "Inactive"}</p>
        </div>
      </motion.div>

      {/* Top-up requests */}
      <TopupHistory />

      {/* Transaction ledger */}
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-muted-foreground" />Transaction History
          </h3>
          <span className="text-xs text-muted-foreground">{transactions.length} entries</span>
        </div>
        {transactions.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">No transactions yet. Add funds to get started.</p>
        ) : (
          <div>
            {transactions.map((tx) => <TxRow key={tx._id} tx={tx} />)}
            {status === "CanLoadMore" && (
              <Button variant="ghost" size="sm" className="w-full mt-3 cursor-pointer" onClick={() => loadMore(20)}>
                Load more
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function WalletPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-2.5 rounded-xl bg-primary/10">
          <Wallet className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">My Wallet</h1>
          <p className="text-sm text-muted-foreground">Manage your balance and transactions</p>
        </div>
      </div>
      <Unauthenticated>
        <div className="text-center py-16 space-y-4">
          <p className="text-muted-foreground">Sign in to access your wallet</p>
          <SignInButton />
        </div>
      </Unauthenticated>
      <Authenticated>
        <WalletPageInner />
      </Authenticated>
    </div>
  );
}

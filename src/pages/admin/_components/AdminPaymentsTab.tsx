import { useState } from "react";
import { useQuery, useMutation, usePaginatedQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { toast } from "sonner";
import { ConvexError } from "convex/values";
import {
  TrendingUp, Wallet, CreditCard, Truck, Percent, Globe, MapPin,
  Plus, Pencil, Trash2, Check, X, Settings2, BarChart3, List, Users
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from "recharts";
import { format } from "date-fns";
import type { Id } from "@/convex/_generated/dataModel.d.ts";

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({ title, value, sub, icon: Icon, color }: {
  title: string; value: string; sub?: string; icon: React.ElementType; color: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-muted-foreground mb-1">{title}</p>
            <p className="text-2xl font-bold">{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className={`p-2.5 rounded-xl shrink-0 ${color}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Revenue Overview ────────────────────────────────────────────────────────

function RevenueOverview() {
  const [days, setDays] = useState(30);
  const stats = useQuery(api.payments.getRevenueStats, { days });

  if (!stats) return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
    </div>
  );

  const currency = "$";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-base flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" /> Revenue Command Centre
        </h3>
        <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
          <SelectTrigger className="w-36 cursor-pointer"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Gross Merchandise Value" value={`${currency}${stats.gmv.toFixed(2)}`}
          sub="All orders (excl. cancelled)" icon={TrendingUp}
          color="bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400" />
        <StatCard title="Platform Commission" value={`${currency}${stats.totalCommission.toFixed(2)}`}
          sub="From order commission rate" icon={Percent}
          color="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400" />
        <StatCard title="Payment Fee Revenue" value={`${currency}${stats.totalPaymentFees.toFixed(2)}`}
          sub="Processing fees (with markup)" icon={CreditCard}
          color="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400" />
        <StatCard title="Delivery Fee Revenue" value={`${currency}${stats.totalDeliveryMarkup.toFixed(2)}`}
          sub="Delivery markup collected" icon={Truck}
          color="bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400" />
      </div>

      {/* Net platform revenue highlight */}
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground mb-0.5">Net Platform Revenue</p>
          <p className="text-3xl font-bold text-primary">{currency}{stats.netPlatformRevenue.toFixed(2)}</p>
          <p className="text-xs text-muted-foreground mt-1">Commission + Payment fees — last {days} days</p>
        </div>
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-lg bg-background border border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">Wallet Float</p>
            <p className="font-bold">{currency}{stats.walletBalance.toFixed(2)}</p>
          </div>
          <div className="rounded-lg bg-background border border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">Total Top-ups</p>
            <p className="font-bold">{currency}{stats.totalTopups.toFixed(2)}</p>
          </div>
          <div className="rounded-lg bg-background border border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">Pending Top-ups</p>
            <p className="font-bold">{stats.pendingTopups}</p>
          </div>
          <div className="rounded-lg bg-background border border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">Pending Value</p>
            <p className="font-bold">{currency}{stats.pendingTopupValue.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {/* Revenue chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Revenue Rails Over Time</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={stats.revenueByDay}>
              <defs>
                <linearGradient id="gmvGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v: number) => [`${currency}${v.toFixed(2)}`]} />
              <Legend />
              <Area type="monotone" dataKey="gmv" name="GMV" stroke="hsl(var(--primary))" fill="url(#gmvGrad)" strokeWidth={2} />
              <Area type="monotone" dataKey="commission" name="Commission" stroke="#8b5cf6" fill="none" strokeWidth={2} strokeDasharray="4 2" />
              <Area type="monotone" dataKey="fees" name="Pay Fees" stroke="#10b981" fill="none" strokeWidth={2} strokeDasharray="4 2" />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Rail breakdown */}
      {stats.railBreakdown.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Revenue by Payment Rail</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={stats.railBreakdown} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={90} />
                <Tooltip formatter={(v: number) => [`${currency}${v.toFixed(2)}`]} />
                <Bar dataKey="fees" name="Processing Fees" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ─── Top-up Requests Management ──────────────────────────────────────────────

function TopupRequestsTable() {
  const { results, status, loadMore } = usePaginatedQuery(api.payments.getAllTopupRequests, {}, { initialNumItems: 20 });
  const approve = useMutation(api.payments.approveTopup);
  const reject = useMutation(api.payments.rejectTopup);
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});

  if (results.length === 0) return (
    <p className="text-sm text-muted-foreground py-10 text-center">No top-up requests yet.</p>
  );

  return (
    <div className="space-y-2">
      <div className="rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="text-left p-3 font-medium">User</th>
              <th className="text-left p-3 font-medium hidden sm:table-cell">Amount</th>
              <th className="text-left p-3 font-medium hidden md:table-cell">Rail</th>
              <th className="text-left p-3 font-medium hidden md:table-cell">Date</th>
              <th className="text-left p-3 font-medium">Status</th>
              <th className="p-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {results.map((req) => (
              <tr key={req._id} className="hover:bg-muted/30 transition-colors">
                <td className="p-3 font-medium">{req.userName}</td>
                <td className="p-3 hidden sm:table-cell font-semibold">${req.amount.toFixed(2)}</td>
                <td className="p-3 hidden md:table-cell text-muted-foreground">{req.railName}</td>
                <td className="p-3 hidden md:table-cell text-muted-foreground text-xs">
                  {format(new Date(req.createdAt), "MMM d, yyyy")}
                </td>
                <td className="p-3">
                  <Badge variant={req.status === "approved" ? "default" : req.status === "rejected" ? "destructive" : "secondary"}>
                    {req.status}
                  </Badge>
                </td>
                <td className="p-3 text-right">
                  {req.status === "pending" ? (
                    <div className="flex items-center justify-end gap-1.5">
                      <Input
                        className="h-7 text-xs w-28"
                        placeholder="Note..."
                        value={noteMap[req._id] ?? ""}
                        onChange={(e) => setNoteMap((m) => ({ ...m, [req._id]: e.target.value }))}
                      />
                      <button
                        onClick={async () => {
                          try {
                            await approve({ requestId: req._id, adminNote: noteMap[req._id] });
                            toast.success("Top-up approved");
                          } catch { toast.error("Failed"); }
                        }}
                        className="p-1.5 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/20 cursor-pointer text-emerald-600 transition-colors"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        onClick={async () => {
                          try {
                            await reject({ requestId: req._id, adminNote: noteMap[req._id] });
                            toast.success("Top-up rejected");
                          } catch { toast.error("Failed"); }
                        }}
                        className="p-1.5 rounded hover:bg-red-100 dark:hover:bg-red-900/20 cursor-pointer text-red-500 transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">{req.adminNote ?? "—"}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {status === "CanLoadMore" && (
        <Button variant="ghost" size="sm" className="w-full cursor-pointer" onClick={() => loadMore(20)}>Load more</Button>
      )}
    </div>
  );
}

// ─── Transaction Ledger ───────────────────────────────────────────────────────

const TX_TYPE_COLORS: Record<string, string> = {
  topup: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  payment: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  refund: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  payout: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  commission: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  adjustment: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
};

function TransactionLedger() {
  const { results, status, loadMore } = usePaginatedQuery(api.payments.getAllTransactions, {}, { initialNumItems: 30 });

  if (results.length === 0) return (
    <p className="text-sm text-muted-foreground py-10 text-center">No transactions yet.</p>
  );

  return (
    <div className="space-y-2">
      <div className="rounded-xl border border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="text-left p-3 font-medium">User</th>
              <th className="text-left p-3 font-medium">Type</th>
              <th className="text-right p-3 font-medium">Amount</th>
              <th className="text-right p-3 font-medium hidden sm:table-cell">Balance After</th>
              <th className="text-left p-3 font-medium hidden md:table-cell">Description</th>
              <th className="text-left p-3 font-medium hidden md:table-cell">Rail</th>
              <th className="text-left p-3 font-medium hidden lg:table-cell">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {results.map((tx) => (
              <tr key={tx._id} className="hover:bg-muted/30 transition-colors">
                <td className="p-3 font-medium">{tx.userName}</td>
                <td className="p-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TX_TYPE_COLORS[tx.type] ?? ""}`}>
                    {tx.type}
                  </span>
                </td>
                <td className={`p-3 text-right font-semibold ${tx.amount >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
                  {tx.amount >= 0 ? "+" : ""}{tx.amount.toFixed(2)}
                </td>
                <td className="p-3 text-right hidden sm:table-cell text-muted-foreground">{tx.balanceAfter.toFixed(2)}</td>
                <td className="p-3 hidden md:table-cell text-muted-foreground text-xs max-w-[180px] truncate">{tx.description}</td>
                <td className="p-3 hidden md:table-cell text-muted-foreground text-xs">{tx.railName ?? "—"}</td>
                <td className="p-3 hidden lg:table-cell text-muted-foreground text-xs">
                  {format(new Date(tx.createdAt), "MMM d, h:mm a")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {status === "CanLoadMore" && (
        <Button variant="ghost" size="sm" className="w-full cursor-pointer" onClick={() => loadMore(30)}>Load more</Button>
      )}
    </div>
  );
}

// ─── Payment Settings Panel ───────────────────────────────────────────────────

function PaymentSettingsPanel() {
  const settings = useQuery(api.payments.getPaymentSettings, {});
  const upsert = useMutation(api.payments.upsertPaymentSettings);
  const rails = useQuery(api.payments.listPaymentRails, {});
  const [form, setForm] = useState({ commissionRate: "5", markupType: "percentage" as "percentage" | "flat", markupValue: "0", currency: "$", defaultRailId: "" });
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  if (settings !== undefined && !loaded) {
    setLoaded(true);
    if (settings) {
      setForm({
        commissionRate: String(settings.commissionRate),
        markupType: settings.markupType,
        markupValue: String(settings.markupValue),
        currency: settings.currency,
        defaultRailId: settings.defaultRailId ?? "",
      });
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await upsert({
        commissionRate: parseFloat(form.commissionRate) || 0,
        markupType: form.markupType,
        markupValue: parseFloat(form.markupValue) || 0,
        currency: form.currency || "$",
        defaultRailId: form.defaultRailId ? form.defaultRailId as Id<"payment_rails"> : undefined,
      });
      toast.success("Payment settings saved");
    } catch (err) {
      if (err instanceof ConvexError) toast.error((err.data as { message: string }).message);
      else toast.error("Failed");
    } finally { setSaving(false); }
  };

  if (settings === undefined) return <Skeleton className="h-48 w-full rounded-xl" />;

  return (
    <div className="rounded-xl border border-border bg-card p-5 mb-6">
      <div className="flex items-center gap-2 mb-4">
        <Settings2 className="h-5 w-5 text-primary" />
        <h3 className="font-semibold">Platform Payment Settings</h3>
      </div>
      <form onSubmit={handleSave} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <Label>Commission Rate (%)</Label>
          <Input className="mt-1" type="number" min="0" max="100" step="0.1" placeholder="5"
            value={form.commissionRate} onChange={(e) => setForm((f) => ({ ...f, commissionRate: e.target.value }))} />
          <p className="text-xs text-muted-foreground mt-1">% of every order total kept by Afritrader</p>
        </div>
        <div>
          <Label>Fee Markup Type</Label>
          <Select value={form.markupType} onValueChange={(v) => setForm((f) => ({ ...f, markupType: v as "percentage" | "flat" }))}>
            <SelectTrigger className="mt-1 cursor-pointer"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="percentage">Percentage (%)</SelectItem>
              <SelectItem value="flat">Flat Amount</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Fee Markup Value</Label>
          <Input className="mt-1" type="number" min="0" step="0.01" placeholder="0"
            value={form.markupValue} onChange={(e) => setForm((f) => ({ ...f, markupValue: e.target.value }))} />
          <p className="text-xs text-muted-foreground mt-1">Added on top of carrier processing fees</p>
        </div>
        <div>
          <Label>Currency Symbol</Label>
          <Input className="mt-1" placeholder="$" value={form.currency}
            onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))} />
        </div>
        <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
          <Button type="submit" disabled={saving} className="cursor-pointer">
            {saving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </form>
    </div>
  );
}

// ─── Payment Rails Management ─────────────────────────────────────────────────

function RailDialog({ editRail }: {
  editRail?: { _id: Id<"payment_rails">; name: string; type: "local" | "international"; provider: string; processingFeeType: "percentage" | "flat"; processingFeeValue: number; estimatedSettlement: string; supportedCountries: string[]; instructions?: string };
}) {
  const [open, setOpen] = useState(false);
  const create = useMutation(api.payments.createPaymentRail);
  const update = useMutation(api.payments.updatePaymentRail);
  const isEdit = !!editRail;

  const [form, setForm] = useState({
    name: editRail?.name ?? "",
    type: editRail?.type ?? ("local" as "local" | "international"),
    provider: editRail?.provider ?? "",
    processingFeeType: editRail?.processingFeeType ?? ("percentage" as "percentage" | "flat"),
    processingFeeValue: String(editRail?.processingFeeValue ?? ""),
    estimatedSettlement: editRail?.estimatedSettlement ?? "",
    supportedCountries: editRail?.supportedCountries.join(", ") ?? "",
    instructions: editRail?.instructions ?? "",
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const countries = form.supportedCountries.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
    if (!form.name || !form.provider || !countries.length) {
      toast.error("Fill in all required fields"); return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name, type: form.type, provider: form.provider,
        processingFeeType: form.processingFeeType, processingFeeValue: parseFloat(form.processingFeeValue) || 0,
        estimatedSettlement: form.estimatedSettlement, supportedCountries: countries,
        instructions: form.instructions || undefined,
      };
      if (isEdit && editRail) {
        await update({ railId: editRail._id, ...payload });
        toast.success("Rail updated");
      } else {
        await create(payload);
        toast.success("Rail created");
      }
      setOpen(false);
    } catch (err) {
      if (err instanceof ConvexError) toast.error((err.data as { message: string }).message);
      else toast.error("Failed");
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {isEdit
          ? <button className="p-1.5 rounded hover:bg-muted cursor-pointer text-muted-foreground"><Pencil className="h-3.5 w-3.5" /></button>
          : <Button size="sm" className="cursor-pointer"><Plus className="h-4 w-4 mr-1" />Add Rail</Button>
        }
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? "Edit" : "Add"} Payment Rail</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Name *</Label><Input className="mt-1" placeholder="EFT, M-Pesa, SWIFT…" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
            <div><Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as "local" | "international" }))}>
                <SelectTrigger className="mt-1 cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="local">Local</SelectItem>
                  <SelectItem value="international">International</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Provider *</Label><Input className="mt-1" placeholder="Standard Bank, M-Pesa…" value={form.provider} onChange={(e) => setForm((f) => ({ ...f, provider: e.target.value }))} /></div>
            <div><Label>Settlement Time</Label><Input className="mt-1" placeholder="1–2 business days" value={form.estimatedSettlement} onChange={(e) => setForm((f) => ({ ...f, estimatedSettlement: e.target.value }))} /></div>
            <div><Label>Fee Type</Label>
              <Select value={form.processingFeeType} onValueChange={(v) => setForm((f) => ({ ...f, processingFeeType: v as "percentage" | "flat" }))}>
                <SelectTrigger className="mt-1 cursor-pointer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">Percentage (%)</SelectItem>
                  <SelectItem value="flat">Flat Amount</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Base Fee Value</Label><Input className="mt-1" type="number" min="0" step="0.01" placeholder="e.g. 1.5" value={form.processingFeeValue} onChange={(e) => setForm((f) => ({ ...f, processingFeeValue: e.target.value }))} /></div>
          </div>
          <div><Label>Supported Countries (ISO, comma-sep)</Label><Input className="mt-1" placeholder="ZA, NG, KE — or * for all" value={form.supportedCountries} onChange={(e) => setForm((f) => ({ ...f, supportedCountries: e.target.value }))} /></div>
          <div><Label>Payment Instructions (shown to buyer)</Label>
            <textarea className="mt-1 w-full text-sm rounded-md border border-input bg-background px-3 py-2 min-h-[80px] resize-none focus:outline-none focus:ring-2 focus:ring-ring" placeholder="Bank name, account number, reference format…" value={form.instructions} onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))} />
          </div>
          <Button type="submit" disabled={saving} className="w-full cursor-pointer">{saving ? "Saving..." : isEdit ? "Update" : "Create Rail"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PaymentRailsPanel() {
  const rails = useQuery(api.payments.listPaymentRails, {});
  const updateRail = useMutation(api.payments.updatePaymentRail);
  const deleteRail = useMutation(api.payments.deletePaymentRail);
  const settings = useQuery(api.payments.getPaymentSettings, {});
  const currency = settings?.currency ?? "$";

  const localRails = rails?.filter((r) => r.type === "local") ?? [];
  const intlRails = rails?.filter((r) => r.type === "international") ?? [];

  if (!rails) return <Skeleton className="h-40 w-full rounded-xl" />;

  const RailSection = ({ title, items, icon: Icon, iconClass }: { title: string; items: typeof rails; icon: React.ElementType; iconClass: string }) => (
    <div>
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
        <Icon className={`h-3.5 w-3.5 ${iconClass}`} /> {title}
      </p>
      {items.length === 0
        ? <p className="text-sm text-muted-foreground py-3">None configured yet.</p>
        : (
          <div className="space-y-2">
            {items.map((r) => {
              const markupInfo = settings
                ? settings.markupType === "percentage" ? `+${settings.markupValue}%` : `+${currency}${settings.markupValue}`
                : "";
              return (
                <div key={r._id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 gap-4">
                  <div className="flex items-center gap-2 min-w-0">
                    <CreditCard className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{r.name} <span className="text-muted-foreground font-normal text-xs">via {r.provider}</span></p>
                      <p className="text-xs text-muted-foreground">
                        Base fee: {r.processingFeeType === "percentage" ? `${r.processingFeeValue}%` : `${currency}${r.processingFeeValue}`}
                        {markupInfo && <span className="text-primary ml-1">markup {markupInfo}</span>}
                        {" · "}{r.estimatedSettlement}
                        {" · "}{r.supportedCountries.join(", ")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      className={`text-[10px] px-1.5 py-0.5 rounded font-medium cursor-pointer transition-colors ${r.isActive ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}
                      onClick={() => updateRail({ railId: r._id, isActive: !r.isActive })}
                    >
                      {r.isActive ? "Active" : "Off"}
                    </button>
                    <RailDialog editRail={r} />
                    <button
                      className="p-1.5 rounded hover:bg-destructive/10 cursor-pointer text-destructive transition-colors"
                      onClick={async () => {
                        if (!confirm("Delete this payment rail?")) return;
                        try { await deleteRail({ railId: r._id }); toast.success("Deleted"); }
                        catch { toast.error("Failed"); }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex justify-end"><RailDialog /></div>
      <RailSection title="Local Rails" items={localRails} icon={MapPin} iconClass="text-emerald-500" />
      <RailSection title="International Rails" items={intlRails} icon={Globe} iconClass="text-blue-500" />
    </div>
  );
}

// ─── Main Export ──────────────────────────────────────────────────────────────

export default function AdminPaymentsTab() {
  return (
    <div className="space-y-6">
      <PaymentSettingsPanel />
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview" className="cursor-pointer"><BarChart3 className="h-4 w-4 mr-1 inline" />Revenue Overview</TabsTrigger>
          <TabsTrigger value="rails" className="cursor-pointer"><CreditCard className="h-4 w-4 mr-1 inline" />Payment Rails</TabsTrigger>
          <TabsTrigger value="topups" className="cursor-pointer"><Wallet className="h-4 w-4 mr-1 inline" />Top-up Requests</TabsTrigger>
          <TabsTrigger value="ledger" className="cursor-pointer"><List className="h-4 w-4 mr-1 inline" />Transaction Ledger</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-4"><RevenueOverview /></TabsContent>
        <TabsContent value="rails" className="mt-4"><PaymentRailsPanel /></TabsContent>
        <TabsContent value="topups" className="mt-4"><TopupRequestsTable /></TabsContent>
        <TabsContent value="ledger" className="mt-4"><TransactionLedger /></TabsContent>
      </Tabs>
    </div>
  );
}

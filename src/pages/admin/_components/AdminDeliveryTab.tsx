import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Globe, MapPin, Truck, ChevronDown, ChevronRight, Settings2 } from "lucide-react";
import { ConvexError } from "convex/values";
import type { Id } from "@/convex/_generated/dataModel.d.ts";

// ─── Settings panel ──────────────────────────────────────────────────────────

function DeliverySettingsPanel() {
  const settings = useQuery(api.delivery.getDeliverySettings, {});
  const upsert = useMutation(api.delivery.upsertDeliverySettings);
  const [form, setForm] = useState({
    markupType: "percentage" as "percentage" | "flat",
    markupValue: "0",
    freeShippingThreshold: "",
    currency: "$",
  });
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Seed form from DB once
  if (settings !== undefined && !loaded) {
    setLoaded(true);
    if (settings) {
      setForm({
        markupType: settings.markupType,
        markupValue: String(settings.markupValue),
        freeShippingThreshold: settings.freeShippingThreshold ? String(settings.freeShippingThreshold) : "",
        currency: settings.currency,
      });
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const markupValue = parseFloat(form.markupValue);
    if (isNaN(markupValue) || markupValue < 0) {
      toast.error("Enter a valid markup value");
      return;
    }
    setSaving(true);
    try {
      await upsert({
        markupType: form.markupType,
        markupValue,
        freeShippingThreshold: form.freeShippingThreshold ? parseFloat(form.freeShippingThreshold) : undefined,
        currency: form.currency || "$",
      });
      toast.success("Delivery settings saved");
    } catch (err) {
      if (err instanceof ConvexError) toast.error((err.data as { message: string }).message);
      else toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (settings === undefined) return <Skeleton className="h-40 w-full rounded-xl" />;

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <Settings2 className="h-5 w-5 text-primary" />
        <h3 className="font-semibold text-base">Global Markup &amp; Settings</h3>
      </div>
      <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label>Markup Type</Label>
          <Select
            value={form.markupType}
            onValueChange={(v) => setForm((f) => ({ ...f, markupType: v as "percentage" | "flat" }))}
          >
            <SelectTrigger className="mt-1 cursor-pointer">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="percentage">Percentage (%)</SelectItem>
              <SelectItem value="flat">Flat Amount</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-1">
            {form.markupType === "percentage"
              ? "Added as a % on top of the carrier base rate"
              : "Fixed amount added on top of the carrier base rate"}
          </p>
        </div>
        <div>
          <Label>
            Markup Value{" "}
            <span className="text-muted-foreground font-normal">
              {form.markupType === "percentage" ? "(e.g. 15 = 15%)" : "(e.g. 2.50 = $2.50)"}
            </span>
          </Label>
          <Input
            className="mt-1"
            type="number"
            min="0"
            step="0.01"
            value={form.markupValue}
            onChange={(e) => setForm((f) => ({ ...f, markupValue: e.target.value }))}
          />
        </div>
        <div>
          <Label>Free Shipping Threshold (optional)</Label>
          <Input
            className="mt-1"
            type="number"
            min="0"
            step="0.01"
            placeholder="e.g. 100 = free above $100"
            value={form.freeShippingThreshold}
            onChange={(e) => setForm((f) => ({ ...f, freeShippingThreshold: e.target.value }))}
          />
        </div>
        <div>
          <Label>Currency Symbol</Label>
          <Input
            className="mt-1"
            placeholder="$"
            value={form.currency}
            onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
          />
        </div>
        <div className="sm:col-span-2 flex justify-end">
          <Button type="submit" disabled={saving} className="cursor-pointer">
            {saving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </form>
    </div>
  );
}

// ─── Add/Edit Method dialog ───────────────────────────────────────────────────

type MethodFormData = {
  name: string;
  carrier: string;
  baseRate: string;
  estimatedDays: string;
};

function MethodDialog({
  zoneId,
  editMethod,
  onClose,
}: {
  zoneId: Id<"delivery_zones">;
  editMethod?: { _id: Id<"delivery_methods"> } & MethodFormData;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const createMethod = useMutation(api.delivery.createDeliveryMethod);
  const updateMethod = useMutation(api.delivery.updateDeliveryMethod);
  const [form, setForm] = useState<MethodFormData>(
    editMethod ?? { name: "", carrier: "", baseRate: "", estimatedDays: "" },
  );
  const [saving, setSaving] = useState(false);
  const isEdit = !!editMethod;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const baseRate = parseFloat(form.baseRate);
    if (!form.name || !form.carrier || isNaN(baseRate) || !form.estimatedDays) {
      toast.error("Fill in all fields");
      return;
    }
    setSaving(true);
    try {
      if (isEdit && editMethod) {
        await updateMethod({ methodId: editMethod._id, name: form.name, carrier: form.carrier, baseRate, estimatedDays: form.estimatedDays });
        toast.success("Method updated");
      } else {
        await createMethod({ zoneId, name: form.name, carrier: form.carrier, baseRate, estimatedDays: form.estimatedDays });
        toast.success("Method added");
      }
      setOpen(false);
      onClose?.();
    } catch (err) {
      if (err instanceof ConvexError) toast.error((err.data as { message: string }).message);
      else toast.error("Failed");
    } finally {
      setSaving(false);
    }
  };

  const trigger = isEdit ? (
    <button
      onClick={() => setOpen(true)}
      className="p-1.5 rounded hover:bg-muted cursor-pointer transition-colors text-muted-foreground"
    >
      <Pencil className="h-3.5 w-3.5" />
    </button>
  ) : (
    <Button size="sm" variant="secondary" className="cursor-pointer text-xs h-7">
      <Plus className="h-3 w-3 mr-1" />Add Method
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit" : "Add"} Delivery Method</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Method Name</Label>
            <Input className="mt-1" placeholder="Standard, Express, Overnight…" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <Label>Carrier</Label>
            <Input className="mt-1" placeholder="DHL, PostNet, FedEx…" value={form.carrier} onChange={(e) => setForm((f) => ({ ...f, carrier: e.target.value }))} />
          </div>
          <div>
            <Label>Base Rate (before markup)</Label>
            <Input className="mt-1" type="number" min="0" step="0.01" placeholder="e.g. 8.50" value={form.baseRate} onChange={(e) => setForm((f) => ({ ...f, baseRate: e.target.value }))} />
          </div>
          <div>
            <Label>Estimated Delivery Time</Label>
            <Input className="mt-1" placeholder="3–5 business days" value={form.estimatedDays} onChange={(e) => setForm((f) => ({ ...f, estimatedDays: e.target.value }))} />
          </div>
          <Button type="submit" className="w-full cursor-pointer" disabled={saving}>
            {saving ? "Saving..." : isEdit ? "Update" : "Add Method"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Zone row with expandable methods ────────────────────────────────────────

function ZoneRow({ zone }: { zone: { _id: Id<"delivery_zones">; name: string; type: "local" | "international"; countries: string[]; description?: string; isActive: boolean } }) {
  const [expanded, setExpanded] = useState(false);
  const methods = useQuery(api.delivery.listDeliveryMethods, expanded ? { zoneId: zone._id } : "skip");
  const settings = useQuery(api.delivery.getDeliverySettings, {});
  const deleteZone = useMutation(api.delivery.deleteDeliveryZone);
  const updateZone = useMutation(api.delivery.updateDeliveryZone);
  const deleteMethod = useMutation(api.delivery.deleteDeliveryMethod);
  const updateMethod = useMutation(api.delivery.updateDeliveryMethod);

  const markupLabel = settings
    ? settings.markupType === "percentage"
      ? `+${settings.markupValue}%`
      : `+${settings.currency}${settings.markupValue}`
    : "";

  const calcFinalRate = (base: number) => {
    if (!settings) return base;
    if (settings.markupType === "percentage") return base * (1 + settings.markupValue / 100);
    return base + settings.markupValue;
  };

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      {/* Zone header */}
      <div
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/30 transition-colors select-none"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="flex items-center gap-3">
          {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          {zone.type === "local" ? (
            <MapPin className="h-4 w-4 text-emerald-500 shrink-0" />
          ) : (
            <Globe className="h-4 w-4 text-blue-500 shrink-0" />
          )}
          <div>
            <p className="font-medium text-sm">{zone.name}</p>
            <p className="text-xs text-muted-foreground">
              {zone.countries.join(", ")} · {zone.countries.length} {zone.countries.length === 1 ? "country" : "countries"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <Badge variant={zone.isActive ? "default" : "secondary"} className="text-[10px] cursor-pointer" onClick={() => updateZone({ zoneId: zone._id, isActive: !zone.isActive })}>
            {zone.isActive ? "Active" : "Inactive"}
          </Badge>
          <Badge variant={zone.type === "local" ? "outline" : "secondary"} className="text-[10px]">
            {zone.type}
          </Badge>
          <button
            className="p-1.5 rounded hover:bg-destructive/10 cursor-pointer text-destructive transition-colors"
            onClick={async () => {
              if (!confirm(`Delete zone "${zone.name}" and all its methods?`)) return;
              try {
                await deleteZone({ zoneId: zone._id });
                toast.success("Zone deleted");
              } catch { toast.error("Failed"); }
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Methods */}
      {expanded && (
        <div className="border-t border-border bg-muted/20 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Delivery Methods {markupLabel && <span className="ml-1 text-primary">markup: {markupLabel}</span>}
            </p>
            <MethodDialog zoneId={zone._id} />
          </div>

          {!methods ? (
            <Skeleton className="h-16 w-full" />
          ) : methods.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">No methods yet. Add one above.</p>
          ) : (
            <div className="space-y-2">
              {methods.map((m) => (
                <div key={m._id} className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div>
                      <p className="text-sm font-medium">{m.name} <span className="text-muted-foreground font-normal">via {m.carrier}</span></p>
                      <p className="text-xs text-muted-foreground">
                        Base: {settings?.currency ?? "$"}{m.baseRate.toFixed(2)} →{" "}
                        <span className="text-foreground font-medium">{settings?.currency ?? "$"}{calcFinalRate(m.baseRate).toFixed(2)}</span>
                        {" · "}{m.estimatedDays}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      className={`text-[10px] px-1.5 py-0.5 rounded font-medium cursor-pointer transition-colors ${m.isActive ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-muted text-muted-foreground"}`}
                      onClick={() => updateMethod({ methodId: m._id, isActive: !m.isActive })}
                    >
                      {m.isActive ? "Active" : "Off"}
                    </button>
                    <MethodDialog
                      zoneId={zone._id}
                      editMethod={{ _id: m._id, name: m.name, carrier: m.carrier, baseRate: String(m.baseRate), estimatedDays: m.estimatedDays }}
                    />
                    <button
                      className="p-1.5 rounded hover:bg-destructive/10 cursor-pointer text-destructive transition-colors"
                      onClick={async () => {
                        if (!confirm("Delete this method?")) return;
                        try { await deleteMethod({ methodId: m._id }); toast.success("Deleted"); }
                        catch { toast.error("Failed"); }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Add Zone dialog ──────────────────────────────────────────────────────────

function AddZoneDialog() {
  const [open, setOpen] = useState(false);
  const create = useMutation(api.delivery.createDeliveryZone);
  const [form, setForm] = useState({ name: "", type: "local" as "local" | "international", countries: "", description: "" });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const countries = form.countries.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
    if (!form.name || countries.length === 0) {
      toast.error("Name and at least one country code required");
      return;
    }
    setSaving(true);
    try {
      await create({ name: form.name, type: form.type, countries, description: form.description || undefined });
      toast.success("Zone created");
      setOpen(false);
      setForm({ name: "", type: "local", countries: "", description: "" });
    } catch (err) {
      if (err instanceof ConvexError) toast.error((err.data as { message: string }).message);
      else toast.error("Failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="cursor-pointer"><Plus className="h-4 w-4 mr-1" />New Zone</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Create Delivery Zone</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Zone Name</Label>
            <Input className="mt-1" placeholder="South Africa Local, Sub-Saharan Africa…" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <Label>Zone Type</Label>
            <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as "local" | "international" }))}>
              <SelectTrigger className="mt-1 cursor-pointer"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="local">Local</SelectItem>
                <SelectItem value="international">International</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Country Codes (comma-separated ISO alpha-2)</Label>
            <Input className="mt-1" placeholder="ZA, NG, KE — or * for all countries" value={form.countries} onChange={(e) => setForm((f) => ({ ...f, countries: e.target.value }))} />
            <p className="text-xs text-muted-foreground mt-1">Examples: ZA = South Africa, US = United States, GB = United Kingdom</p>
          </div>
          <div>
            <Label>Description (optional)</Label>
            <Input className="mt-1" placeholder="Brief description" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
          <Button type="submit" className="w-full cursor-pointer" disabled={saving}>
            {saving ? "Creating..." : "Create Zone"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main tab ─────────────────────────────────────────────────────────────────

export default function AdminDeliveryTab() {
  const zones = useQuery(api.delivery.listDeliveryZones, {});

  const localZones = zones?.filter((z) => z.type === "local") ?? [];
  const intlZones = zones?.filter((z) => z.type === "international") ?? [];

  return (
    <div className="space-y-6">
      <DeliverySettingsPanel />

      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-base flex items-center gap-2">
          <Truck className="h-5 w-5 text-primary" /> Delivery Zones &amp; Methods
        </h3>
        <AddZoneDialog />
      </div>

      {!zones ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
        </div>
      ) : zones.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground text-sm">
          No delivery zones yet. Create your first zone above.
        </div>
      ) : (
        <div className="space-y-5">
          {localZones.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-emerald-500" /> Local Zones
              </p>
              <div className="space-y-2">
                {localZones.map((z) => <ZoneRow key={z._id} zone={z} />)}
              </div>
            </div>
          )}
          {intlZones.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-blue-500" /> International Zones
              </p>
              <div className="space-y-2">
                {intlZones.map((z) => <ZoneRow key={z._id} zone={z} />)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

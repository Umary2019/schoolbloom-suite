import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Boxes, Download, Package, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { inventoryService } from "@/services/inventoryService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { InventoryAsset } from "@/types";

export const Route = createFileRoute("/_shell/inventory")({
  head: () => ({ meta: [{ title: "Inventory & Asset Management — GISS Portal" }] }),
  component: InventoryPage,
});

const blankAsset = {
  assetTag: "",
  name: "",
  category: "Laboratory" as InventoryAsset["category"],
  serialNumber: "",
  purchaseDate: new Date().toISOString().slice(0, 10),
  cost: 50000,
  condition: "excellent" as InventoryAsset["condition"],
  location: "Main Store",
  assignedTo: "",
};

function InventoryPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal", "accountant");

  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [condFilter, setCondFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(blankAsset);

  const { data, loading, refresh } = useLiveData(() => {
    const assets = inventoryService.getAssets();
    return { assets };
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.assets.filter((a) => {
      const matchQ =
        !q ||
        `${a.name} ${a.assetTag} ${a.location} ${a.assignedTo ?? ""}`
          .toLowerCase()
          .includes(q.toLowerCase());
      const matchCat = !catFilter || a.category === catFilter;
      const matchCond = !condFilter || a.condition === condFilter;
      return matchQ && matchCat && matchCond;
    });
  }, [data, q, catFilter, condFilter]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.assetTag.trim()) {
      toast.error("Asset name and tag are required");
      return;
    }

    inventoryService.createAsset({
      ...form,
      cost: Number(form.cost) || 0,
      assignedTo: form.assignedTo.trim() || undefined,
      serialNumber: form.serialNumber.trim() || undefined,
    });

    toast.success("Asset registered in inventory");
    setDialogOpen(false);
    setForm(blankAsset);
    refresh();
  }

  function handleDelete(id: string) {
    inventoryService.deleteAsset(id);
    toast.success("Asset record removed");
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Asset Tag",
      "Name",
      "Category",
      "Location",
      "Condition",
      "Cost (NGN)",
      "Assigned To",
    ];
    const rows = filtered.map((a) => [
      a.assetTag,
      a.name,
      a.category,
      a.location,
      a.condition,
      a.cost,
      a.assignedTo ?? "",
    ]);
    downloadCsv("inventory-assets.csv", toCsv(headers, rows));
    toast.success("Inventory exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Inventory & Assets" description="Loading assets…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Asset Management"
        description="Track school property, laboratories, equipment, condition status, and custodial assignments."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canManage ? (
              <Button
                size="sm"
                onClick={() => {
                  const count = data.assets.length + 1;
                  setForm({
                    ...blankAsset,
                    assetTag: `GISS-AST-${String(count).padStart(3, "0")}`,
                  });
                  setDialogOpen(true);
                }}
              >
                <Plus className="mr-1.5 size-4" /> Register Asset
              </Button>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search asset, tag, or location…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <SelectField
              value={catFilter}
              onChange={setCatFilter}
              allLabel="All Asset Categories"
              options={[
                { value: "Laboratory", label: "Laboratory" },
                { value: "Electronics", label: "Electronics / ICT" },
                { value: "Furniture", label: "Furniture" },
                { value: "Sports", label: "Sports Equipment" },
                { value: "Office", label: "Office & Facilities" },
              ]}
            />
            <SelectField
              value={condFilter}
              onChange={setCondFilter}
              allLabel="All Conditions"
              options={[
                { value: "excellent", label: "Excellent" },
                { value: "good", label: "Good" },
                { value: "fair", label: "Fair" },
                { value: "damaged", label: "Damaged" },
                { value: "under_repair", label: "Under Repair" },
                { value: "disposed", label: "Disposed" },
              ]}
            />
          </div>

          <DataTable
            rows={filtered}
            rowKey={(a) => a.id}
            empty={
              <EmptyState
                icon={<Package className="size-10" />}
                title="No assets match search"
                description="Adjust filters or register new property."
              />
            }
            columns={[
              {
                header: "Asset Tag",
                cell: (a) => <span className="font-mono text-xs font-semibold">{a.assetTag}</span>,
              },
              {
                header: "Asset Name",
                cell: (a) => (
                  <div>
                    <div className="font-medium text-foreground">{a.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {a.serialNumber || "No Serial No"}
                    </div>
                  </div>
                ),
              },
              {
                header: "Category",
                cell: (a) => (
                  <span className="rounded bg-muted px-2 py-0.5 text-xs">{a.category}</span>
                ),
              },
              {
                header: "Location",
                cell: (a) => <span className="text-xs">{a.location}</span>,
              },
              {
                header: "Condition",
                cell: (a) => <StatusBadge status={a.condition} />,
              },
              {
                header: "Valuation",
                cell: (a) => <span className="font-mono text-xs">₦{a.cost.toLocaleString()}</span>,
              },
              {
                header: "Custody",
                cell: (a) => (
                  <span className="text-xs text-muted-foreground">
                    {a.assignedTo ?? "Unassigned"}
                  </span>
                ),
              },
              {
                header: "Action",
                cell: (a) =>
                  canManage ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDelete(a.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  ) : null,
              },
            ]}
          />
        </CardContent>
      </Card>

      {/* Register Asset Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Register Inventory Asset</DialogTitle>
            <DialogDescription>
              Record school fixed asset, serial identification, location, and condition.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="atag">Asset Tag / Identifier *</Label>
                <Input
                  id="atag"
                  required
                  value={form.assetTag}
                  onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="asname">Asset Name *</Label>
                <Input
                  id="asname"
                  required
                  placeholder="e.g. Binocular Microscope"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Category</Label>
                <SelectField
                  value={form.category}
                  onChange={(v) => setForm({ ...form, category: v as InventoryAsset["category"] })}
                  options={[
                    { value: "Laboratory", label: "Laboratory" },
                    { value: "Electronics", label: "Electronics" },
                    { value: "Furniture", label: "Furniture" },
                    { value: "Sports", label: "Sports" },
                    { value: "Office", label: "Office" },
                  ]}
                />
              </div>
              <div>
                <Label>Condition</Label>
                <SelectField
                  value={form.condition}
                  onChange={(v) =>
                    setForm({ ...form, condition: v as InventoryAsset["condition"] })
                  }
                  options={[
                    { value: "excellent", label: "Excellent" },
                    { value: "good", label: "Good" },
                    { value: "fair", label: "Fair" },
                    { value: "damaged", label: "Damaged" },
                    { value: "under_repair", label: "Under Repair" },
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="asloc">Physical Location</Label>
                <Input
                  id="asloc"
                  placeholder="e.g. Chemistry Lab"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="ascost">Estimated Value (NGN)</Label>
                <Input
                  id="ascost"
                  type="number"
                  value={form.cost}
                  onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="asSer">Serial Number</Label>
                <Input
                  id="asSer"
                  placeholder="e.g. SN-882193"
                  value={form.serialNumber}
                  onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="asAss">Assigned Custodian</Label>
                <Input
                  id="asAss"
                  placeholder="e.g. Lab Technologist"
                  value={form.assignedTo}
                  onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Asset Record</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Calendar as CalendarIcon, Download, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { operationsService } from "@/services/operationsService";
import { PageHeader } from "@/components/app/PageHeader";
import { SelectField, downloadCsv, fmtDate, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CalendarEvent, Role } from "@/types";

export const Route = createFileRoute("/_shell/calendar")({
  head: () => ({ meta: [{ title: "Academic Calendar & Events — GISS Portal" }] }),
  component: CalendarPage,
});

const TYPE_COLORS: Record<CalendarEvent["type"], string> = {
  academic: "bg-blue-100 text-blue-800 border-blue-200",
  holiday: "bg-amber-100 text-amber-800 border-amber-200",
  exam: "bg-purple-100 text-purple-800 border-purple-200",
  meeting: "bg-emerald-100 text-emerald-800 border-emerald-200",
  sports: "bg-rose-100 text-rose-800 border-rose-200",
};

const blankEvent = {
  title: "",
  description: "",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date().toISOString().slice(0, 10),
  type: "academic" as CalendarEvent["type"],
  audience: ["administrator", "principal", "teacher", "parent", "student"] as Role[],
  location: "School Premises",
};

function CalendarPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal");

  const [typeFilter, setTypeFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(blankEvent);

  const { data, loading, refresh } = useLiveData(() => {
    const events = operationsService.getEvents();
    return { events };
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.events
      .filter((e) => !typeFilter || e.type === typeFilter)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [data, typeFilter]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error("Event title is required");
      return;
    }
    operationsService.createEvent(form);
    toast.success("Calendar event scheduled");
    setDialogOpen(false);
    setForm(blankEvent);
    refresh();
  }

  function handleDelete(id: string) {
    operationsService.deleteEvent(id);
    toast.success("Calendar event removed");
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = ["Title", "Type", "Start Date", "End Date", "Location", "Description"];
    const rows = filtered.map((e) => [
      e.title,
      e.type,
      e.startDate,
      e.endDate,
      e.location ?? "",
      e.description ?? "",
    ]);
    downloadCsv("academic-calendar.csv", toCsv(headers, rows));
    toast.success("Calendar exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Academic Calendar" description="Loading events…" />
        <TableSkeleton rows={6} cols={4} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Calendar & Events"
        description="Key school terms, exam weeks, holidays, PTA meetings, and sports activities."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canManage ? (
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                <Plus className="mr-1.5 size-4" /> Add Event
              </Button>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium">Filter Event Type:</span>
              <SelectField
                value={typeFilter}
                onChange={setTypeFilter}
                allLabel="All Event Categories"
                options={[
                  { value: "academic", label: "Academic" },
                  { value: "holiday", label: "Holiday / Break" },
                  { value: "exam", label: "Examinations" },
                  { value: "meeting", label: "Meetings / PTA" },
                  { value: "sports", label: "Sports & Athletics" },
                ]}
                className="w-56"
              />
            </div>
            <span className="text-xs text-muted-foreground">
              {filtered.length} scheduled events
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((evt) => (
              <div
                key={evt.id}
                className="relative flex flex-col justify-between rounded-lg border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                        TYPE_COLORS[evt.type]
                      }`}
                    >
                      {evt.type}
                    </span>
                    {canManage ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        onClick={() => handleDelete(evt.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    ) : null}
                  </div>
                  <h3 className="mt-2 font-semibold text-foreground">{evt.title}</h3>
                  {evt.description ? (
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                      {evt.description}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 border-t pt-2 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5 font-medium text-foreground">
                    <CalendarIcon className="size-3.5 text-primary" />
                    <span>
                      {fmtDate(evt.startDate)}
                      {evt.startDate !== evt.endDate ? ` – ${fmtDate(evt.endDate)}` : ""}
                    </span>
                  </div>
                  {evt.location ? <div className="mt-1 text-[11px]">📍 {evt.location}</div> : null}
                </div>
              </div>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon className="size-10" />}
              title="No events match this filter"
              description="Adjust the filter above or schedule a new event."
            />
          ) : null}
        </CardContent>
      </Card>

      {/* Add Event Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Academic Calendar Event</DialogTitle>
            <DialogDescription>
              Schedule an event or holiday on the school master calendar.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <Label htmlFor="evTitle">Event Title *</Label>
              <Input
                id="evTitle"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Event Category</Label>
                <SelectField
                  value={form.type}
                  onChange={(v) => setForm({ ...form, type: v as CalendarEvent["type"] })}
                  options={[
                    { value: "academic", label: "Academic" },
                    { value: "holiday", label: "Holiday" },
                    { value: "exam", label: "Exam Week" },
                    { value: "meeting", label: "Meeting" },
                    { value: "sports", label: "Sports" },
                  ]}
                />
              </div>
              <div>
                <Label htmlFor="evLoc">Location / Venue</Label>
                <Input
                  id="evLoc"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="evStart">Start Date *</Label>
                <Input
                  id="evStart"
                  type="date"
                  required
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="evEnd">End Date *</Label>
                <Input
                  id="evEnd"
                  type="date"
                  required
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="evDesc">Description</Label>
              <Textarea
                id="evDesc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Optional details…"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Schedule Event</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

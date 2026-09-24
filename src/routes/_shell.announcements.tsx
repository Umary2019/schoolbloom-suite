import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bell, Megaphone, Pin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { operationsService } from "@/services/operationsService";
import { PageHeader } from "@/components/app/PageHeader";
import { SelectField, fmtDateTime } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Announcement, Role } from "@/types";

export const Route = createFileRoute("/_shell/announcements")({
  head: () => ({ meta: [{ title: "School Announcements — GISS Portal" }] }),
  component: AnnouncementsPage,
});

const blankAnnouncement = {
  title: "",
  content: "",
  category: "general" as Announcement["category"],
  targetRoles: [
    "administrator",
    "principal",
    "teacher",
    "form_master",
    "parent",
    "student",
  ] as Role[],
  pinned: false,
};

function AnnouncementsPage() {
  const { user, hasRole } = useAuth();
  const canPost = hasRole("administrator", "principal");

  const [categoryFilter, setCategoryFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(blankAnnouncement);

  const { data, loading, refresh } = useLiveData(() => {
    const announcements = operationsService.getAnnouncements();
    return { announcements };
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.announcements
      .filter((a) => !categoryFilter || a.category === categoryFilter)
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.postedAt.localeCompare(a.postedAt);
      });
  }, [data, categoryFilter]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      toast.error("Please provide both title and content");
      return;
    }

    operationsService.createAnnouncement({
      ...form,
      authorName: user ? `${user.name} (${user.role})` : "School Administration",
    });

    toast.success("Announcement published successfully");
    setDialogOpen(false);
    setForm(blankAnnouncement);
    refresh();
  }

  function handleDelete(id: string) {
    operationsService.deleteAnnouncement(id);
    toast.success("Announcement deleted");
    refresh();
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Announcements & Notices" description="Loading notice board…" />
        <TableSkeleton rows={4} cols={2} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements & Notices"
        description="Official circulars, urgent administrative bulletins, and general school news."
        action={
          canPost ? (
            <Button size="sm" onClick={() => setDialogOpen(true)}>
              <Plus className="mr-1.5 size-4" /> Post Announcement
            </Button>
          ) : null
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium">Filter Category:</span>
              <SelectField
                value={categoryFilter}
                onChange={setCategoryFilter}
                allLabel="All Categories"
                options={[
                  { value: "general", label: "General" },
                  { value: "urgent", label: "Urgent Bulletins" },
                  { value: "academic", label: "Academic Notices" },
                  { value: "event", label: "Events & Sports" },
                ]}
                className="w-48"
              />
            </div>
            <span className="text-xs text-muted-foreground">
              {filtered.length} notices on bulletin
            </span>
          </div>

          <div className="space-y-3">
            {filtered.map((ann) => (
              <div
                key={ann.id}
                className={`relative rounded-lg border p-4 transition-colors ${
                  ann.pinned
                    ? "border-primary/40 bg-primary/5 shadow-xs"
                    : "bg-card hover:border-muted-foreground/30"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {ann.pinned ? (
                        <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                          <Pin className="size-3" /> Pinned
                        </span>
                      ) : null}
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                          ann.category === "urgent"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {ann.category}
                      </span>
                      <span className="text-xs text-muted-foreground">•</span>
                      <span className="text-xs text-muted-foreground">
                        {fmtDateTime(ann.postedAt)}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-foreground">{ann.title}</h3>
                  </div>

                  {canPost ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDelete(ann.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  ) : null}
                </div>

                <p className="mt-2 text-sm leading-relaxed text-foreground/90 whitespace-pre-line">
                  {ann.content}
                </p>

                <div className="mt-3 flex items-center justify-between border-t pt-2 text-xs text-muted-foreground">
                  <span>Author: {ann.authorName}</span>
                  <span>Target: {ann.targetRoles.join(", ")}</span>
                </div>
              </div>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="size-10" />}
              title="No announcements match"
              description="Check other categories or post a new announcement."
            />
          ) : null}
        </CardContent>
      </Card>

      {/* Post Announcement Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Post Official Announcement</DialogTitle>
            <DialogDescription>
              Publish an administrative notice or bulletin to the school portal.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <Label htmlFor="anTitle">Announcement Title *</Label>
              <Input
                id="anTitle"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Category</Label>
                <SelectField
                  value={form.category}
                  onChange={(v) => setForm({ ...form, category: v as Announcement["category"] })}
                  options={[
                    { value: "general", label: "General" },
                    { value: "urgent", label: "Urgent" },
                    { value: "academic", label: "Academic" },
                    { value: "event", label: "Event" },
                  ]}
                />
              </div>

              <div className="flex items-center space-x-2 pt-6">
                <Checkbox
                  id="pinned"
                  checked={form.pinned}
                  onCheckedChange={(c) => setForm({ ...form, pinned: Boolean(c) })}
                />
                <Label htmlFor="pinned" className="text-xs font-medium cursor-pointer">
                  Pin to Top of Bulletin
                </Label>
              </div>
            </div>

            <div>
              <Label htmlFor="anContent">Message Body *</Label>
              <Textarea
                id="anContent"
                required
                rows={4}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="Write announcement details…"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Publish Bulletin</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

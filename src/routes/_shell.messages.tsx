import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Download,
  FileText,
  Mail,
  MessageSquare,
  Plus,
  Send,
  Smartphone,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { communicationService } from "@/services/communicationService";
import { classService } from "@/services/schoolService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, fmtDateTime, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BroadcastMessage, MessageTemplate } from "@/types";

export const Route = createFileRoute("/_shell/messages")({
  head: () => ({ meta: [{ title: "Communication & Messaging — GISS Portal" }] }),
  component: CommunicationPage,
});

const blankBroadcast = {
  subject: "",
  body: "",
  channel: "SMS" as BroadcastMessage["channel"],
  targetAudience: "All Parents" as BroadcastMessage["targetAudience"],
  targetClassSectionId: "",
};

const blankTemplate = {
  name: "",
  category: "General Notice" as MessageTemplate["category"],
  body: "",
};

function CommunicationPage() {
  const { user, hasRole } = useAuth();
  const canSend = hasRole("administrator", "principal", "accountant");

  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [sendForm, setSendForm] = useState(blankBroadcast);

  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [templateForm, setTemplateForm] = useState(blankTemplate);

  const { data, loading, refresh } = useLiveData(() => {
    const broadcasts = communicationService.getBroadcasts();
    const templates = communicationService.getTemplates();
    const sections = classService.getSections();
    return { broadcasts, templates, sections };
  });

  function handleSendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (!sendForm.subject.trim() || !sendForm.body.trim()) {
      toast.error("Subject and message body are required");
      return;
    }

    const b = communicationService.sendBroadcast({
      subject: sendForm.subject,
      body: sendForm.body,
      channel: sendForm.channel,
      targetAudience: sendForm.targetAudience,
      targetClassSectionId: sendForm.targetClassSectionId || undefined,
      sentBy: user ? `${user.name} (${user.role})` : "School Portal",
    });

    toast.success(
      `Broadcast dispatched to ${b.totalRecipients} recipients via ${sendForm.channel}`,
    );
    setSendDialogOpen(false);
    setSendForm(blankBroadcast);
    refresh();
  }

  function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!templateForm.name.trim() || !templateForm.body.trim()) {
      toast.error("Template name and body are required");
      return;
    }

    communicationService.createTemplate(templateForm);
    toast.success("Message template saved");
    setTemplateDialogOpen(false);
    setTemplateForm(blankTemplate);
    refresh();
  }

  function handleLoadTemplate(tpl: MessageTemplate) {
    setSendForm((prev) => ({
      ...prev,
      subject: tpl.name,
      body: tpl.body,
    }));
    toast.info(`Loaded template "${tpl.name}" into composer`);
    setSendDialogOpen(true);
  }

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Subject",
      "Audience",
      "Channel",
      "Recipients",
      "Delivered",
      "Failed",
      "Sent At",
      "Sent By",
    ];
    const rows = data.broadcasts.map((b) => [
      b.subject,
      b.targetAudience,
      b.channel,
      b.totalRecipients,
      b.deliveredCount,
      b.failedCount,
      b.sentAt,
      b.sentBy,
    ]);
    downloadCsv("communication-broadcasts.csv", toCsv(headers, rows));
    toast.success("Communication logs exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Communication & Messages" description="Loading dispatch history…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Communication & Messages Center"
        description="Broadcast notifications, SMS and Email dispatch to parents and staff, message templates and delivery audit."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canSend ? (
              <Button size="sm" onClick={() => setSendDialogOpen(true)}>
                <Send className="mr-1.5 size-4" /> Compose Broadcast
              </Button>
            ) : null}
          </div>
        }
      />

      <Tabs defaultValue="history" className="space-y-4">
        <TabsList>
          <TabsTrigger value="history" className="flex items-center gap-1.5">
            <MessageSquare className="size-4" /> Broadcast History ({data.broadcasts.length})
          </TabsTrigger>
          <TabsTrigger value="templates" className="flex items-center gap-1.5">
            <FileText className="size-4" /> Message Templates ({data.templates.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <DataTable
                rows={data.broadcasts}
                rowKey={(b) => b.id}
                empty={
                  <EmptyState
                    icon={<Send className="size-10" />}
                    title="No broadcasts dispatched"
                    description="Compose an announcement broadcast to reach parents or teachers."
                  />
                }
                columns={[
                  {
                    header: "Subject & Message",
                    cell: (b) => (
                      <div className="max-w-md">
                        <div className="font-semibold text-foreground">{b.subject}</div>
                        <div className="text-xs text-muted-foreground line-clamp-2">{b.body}</div>
                      </div>
                    ),
                  },
                  {
                    header: "Audience",
                    cell: (b) => <span className="font-medium text-xs">{b.targetAudience}</span>,
                  },
                  {
                    header: "Channel",
                    cell: (b) => (
                      <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-xs font-mono">
                        {b.channel === "SMS" ? (
                          <Smartphone className="size-3" />
                        ) : b.channel === "Email" ? (
                          <Mail className="size-3" />
                        ) : (
                          <Users className="size-3" />
                        )}
                        {b.channel}
                      </span>
                    ),
                  },
                  {
                    header: "Delivery Stats",
                    cell: (b) => (
                      <div className="text-xs">
                        <span className="font-bold text-emerald-700">
                          {b.deliveredCount} delivered
                        </span>{" "}
                        / {b.totalRecipients} sent
                        {b.failedCount > 0 ? (
                          <span className="text-destructive ml-1">({b.failedCount} failed)</span>
                        ) : null}
                      </div>
                    ),
                  },
                  {
                    header: "Sent At",
                    cell: (b) => (
                      <span className="text-xs text-muted-foreground">{fmtDateTime(b.sentAt)}</span>
                    ),
                  },
                  {
                    header: "Status",
                    cell: (b) => <StatusBadge status={b.status} />,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <Card>
            <CardContent className="space-y-4 p-4">
              <div className="flex justify-between items-center border-b pb-3">
                <span className="text-xs text-muted-foreground">
                  Standardized notification templates
                </span>
                {canSend ? (
                  <Button size="xs" onClick={() => setTemplateDialogOpen(true)}>
                    <Plus className="mr-1 size-3" /> New Template
                  </Button>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {data.templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-col justify-between rounded-lg border bg-card p-4 transition-all hover:border-primary/40"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-semibold">
                          {tpl.category}
                        </span>
                        <Button
                          size="xs"
                          variant="ghost"
                          className="text-primary hover:underline"
                          onClick={() => handleLoadTemplate(tpl)}
                        >
                          Use in Broadcast
                        </Button>
                      </div>
                      <h4 className="mt-2 font-semibold text-foreground">{tpl.name}</h4>
                      <p className="mt-1 text-xs text-muted-foreground leading-relaxed whitespace-pre-line">
                        {tpl.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Compose Broadcast Dialog */}
      <Dialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Compose Broadcast Notification</DialogTitle>
            <DialogDescription>
              Dispatch direct SMS and Email announcements to parents or teachers.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSendBroadcast} className="space-y-4">
            <div>
              <Label htmlFor="bSubj">Broadcast Title / Subject *</Label>
              <Input
                id="bSubj"
                required
                placeholder="e.g. First Term PTA General Meeting Reminder"
                value={sendForm.subject}
                onChange={(e) => setSendForm({ ...sendForm, subject: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Target Audience</Label>
                <SelectField
                  value={sendForm.targetAudience}
                  onChange={(v) =>
                    setSendForm({
                      ...sendForm,
                      targetAudience: v as BroadcastMessage["targetAudience"],
                    })
                  }
                  options={[
                    { value: "All Parents", label: "All Parents / Guardians" },
                    { value: "All Teachers", label: "All Teachers & Staff" },
                    { value: "Debtors Only", label: "Fee Debtors Only" },
                    { value: "Class Specific", label: "Specific Class Section" },
                  ]}
                />
              </div>

              <div>
                <Label>Delivery Channel</Label>
                <SelectField
                  value={sendForm.channel}
                  onChange={(v) =>
                    setSendForm({ ...sendForm, channel: v as BroadcastMessage["channel"] })
                  }
                  options={[
                    { value: "SMS", label: "SMS Broadcast" },
                    { value: "Email", label: "Email Circular" },
                    { value: "Both", label: "Both (SMS & Email)" },
                    { value: "In-App", label: "In-App Only" },
                  ]}
                />
              </div>
            </div>

            {sendForm.targetAudience === "Class Specific" ? (
              <div>
                <Label>Class Section</Label>
                <SelectField
                  value={sendForm.targetClassSectionId}
                  onChange={(v) => setSendForm({ ...sendForm, targetClassSectionId: v })}
                  options={data.sections.map((s) => ({ value: s.id, label: s.name }))}
                />
              </div>
            ) : null}

            <div>
              <Label htmlFor="bBody">Message Body *</Label>
              <Textarea
                id="bBody"
                required
                rows={4}
                placeholder="Compose announcement message…"
                value={sendForm.body}
                onChange={(e) => setSendForm({ ...sendForm, body: e.target.value })}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Character count: {sendForm.body.length} (~{Math.ceil(sendForm.body.length / 160)}{" "}
                SMS pages)
              </p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSendDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <Send className="mr-1.5 size-4" /> Dispatch Broadcast
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Template Dialog */}
      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Notification Template</DialogTitle>
            <DialogDescription>Save reusable message template with variables.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateTemplate} className="space-y-4">
            <div>
              <Label htmlFor="tName">Template Name *</Label>
              <Input
                id="tName"
                required
                placeholder="e.g. Mid-term Report Alert"
                value={templateForm.name}
                onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
              />
            </div>

            <div>
              <Label>Category</Label>
              <SelectField
                value={templateForm.category}
                onChange={(v) =>
                  setTemplateForm({ ...templateForm, category: v as MessageTemplate["category"] })
                }
                options={[
                  { value: "Fee Reminder", label: "Fee Reminder" },
                  { value: "General Notice", label: "General Notice" },
                  { value: "Term Resumption", label: "Term Resumption" },
                  { value: "Discipline", label: "Discipline Alert" },
                  { value: "Exam Schedule", label: "Exam Schedule" },
                ]}
              />
            </div>

            <div>
              <Label htmlFor="tBody">Template Text *</Label>
              <Textarea
                id="tBody"
                required
                rows={4}
                placeholder="Dear [Guardian Name], please be informed that..."
                value={templateForm.body}
                onChange={(e) => setTemplateForm({ ...templateForm, body: e.target.value })}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTemplateDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Template</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

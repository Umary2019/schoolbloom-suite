import { getDb, mutate, uid, nowIso } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { BroadcastMessage, ID, MessageTemplate } from "@/types";

export const communicationService = {
  getBroadcasts(): BroadcastMessage[] {
    return getDb().broadcasts;
  },

  sendBroadcast(data: {
    subject: string;
    body: string;
    channel: BroadcastMessage["channel"];
    targetAudience: BroadcastMessage["targetAudience"];
    targetClassSectionId?: ID;
    sentBy: string;
  }): BroadcastMessage {
    const db = getDb();
    let recipientCount = 0;
    if (data.targetAudience === "All Parents") {
      recipientCount = db.guardians.length;
    } else if (data.targetAudience === "All Teachers") {
      recipientCount = db.teachers.length;
    } else if (data.targetAudience === "Debtors Only") {
      recipientCount = db.invoices.filter((i) => i.balance > 0).length;
    } else if (data.targetAudience === "Class Specific" && data.targetClassSectionId) {
      recipientCount = db.students.filter(
        (s) => s.classSectionId === data.targetClassSectionId,
      ).length;
    } else {
      recipientCount = db.students.length;
    }

    const broadcast: BroadcastMessage = {
      id: uid("bc"),
      subject: data.subject,
      body: data.body,
      channel: data.channel,
      targetAudience: data.targetAudience,
      targetClassSectionId: data.targetClassSectionId,
      sentAt: nowIso(),
      sentBy: data.sentBy,
      totalRecipients: recipientCount,
      deliveredCount: Math.max(0, recipientCount - (recipientCount > 10 ? 1 : 0)),
      failedCount: recipientCount > 10 ? 1 : 0,
      status: "delivered",
    };

    mutate((draft) => {
      draft.broadcasts.unshift(broadcast);
    });

    auditService.log(
      "Broadcast Sent",
      "BroadcastMessage",
      `Sent ${data.channel} broadcast "${data.subject}" to ${recipientCount} recipients`,
    );

    return broadcast;
  },

  getTemplates(): MessageTemplate[] {
    return getDb().messageTemplates;
  },

  createTemplate(data: Omit<MessageTemplate, "id">): MessageTemplate {
    const tpl: MessageTemplate = { ...data, id: uid("tpl") };
    mutate((db) => {
      db.messageTemplates.push(tpl);
    });
    auditService.log(
      "Message Template Created",
      "MessageTemplate",
      `Created template: ${data.name}`,
    );
    return tpl;
  },

  updateTemplate(id: ID, data: Partial<MessageTemplate>): void {
    mutate((db) => {
      const idx = db.messageTemplates.findIndex((t) => t.id === id);
      if (idx !== -1) {
        db.messageTemplates[idx] = { ...db.messageTemplates[idx], ...data };
      }
    });
    auditService.log("Message Template Updated", "MessageTemplate", `Updated template ${id}`);
  },

  deleteTemplate(id: ID): void {
    mutate((db) => {
      db.messageTemplates = db.messageTemplates.filter((t) => t.id !== id);
    });
    auditService.log("Message Template Deleted", "MessageTemplate", `Deleted template ${id}`);
  },
};

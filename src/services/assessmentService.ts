import { delay, getDb, mutate, uid } from "@/lib/db";
import { componentsTotal } from "@/lib/engine";
import type { AssessmentComponent, AssessmentScheme, ID } from "@/types";

export const assessmentService = {
  getSchemes(): AssessmentScheme[] {
    return getDb().schemes;
  },
  getComponents(schemeId?: ID): AssessmentComponent[] {
    const db = getDb();
    const id = schemeId ?? db.schemes.find((s) => s.active)?.id ?? db.schemes[0]?.id;
    return db.components
      .filter((c) => c.schemeId === id)
      .sort((a, b) => a.order - b.order);
  },
  activeScheme(): AssessmentScheme | undefined {
    const db = getDb();
    return db.schemes.find((s) => s.active) ?? db.schemes[0];
  },
  totalFor(schemeId?: ID) {
    return componentsTotal(assessmentService.getComponents(schemeId));
  },
  async createScheme(data: Omit<AssessmentScheme, "id">) {
    await delay();
    const id = uid("sch");
    mutate((db) => {
      db.schemes.push({ ...data, id });
    });
    return id;
  },
  async addComponent(data: Omit<AssessmentComponent, "id">) {
    await delay();
    const id = uid("cmp");
    mutate((db) => {
      db.components.push({ ...data, id });
    });
    return id;
  },
  async updateComponent(id: ID, data: Partial<AssessmentComponent>) {
    await delay();
    mutate((db) => {
      const idx = db.components.findIndex((c) => c.id === id);
      if (idx >= 0) db.components[idx] = { ...db.components[idx], ...data };
    });
  },
  async deleteComponent(id: ID) {
    await delay();
    mutate((db) => {
      db.components = db.components.filter((c) => c.id !== id);
      db.scores.forEach((s) => delete s.values[id]);
    });
  },
  async reorder(id: ID, direction: "up" | "down") {
    await delay(80);
    mutate((db) => {
      const target = db.components.find((c) => c.id === id);
      if (!target) return;
      const siblings = db.components
        .filter((c) => c.schemeId === target.schemeId)
        .sort((a, b) => a.order - b.order);
      const index = siblings.findIndex((c) => c.id === id);
      const swapWith = direction === "up" ? siblings[index - 1] : siblings[index + 1];
      if (!swapWith) return;
      const tmp = target.order;
      target.order = swapWith.order;
      swapWith.order = tmp;
    });
  },
};

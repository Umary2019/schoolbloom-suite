import { getDb, mutate } from "@/lib/db";
import { componentsTotal } from "@/lib/engine";
import { assessmentRepository, deriveShortName } from "@/repositories";
import type { AssessmentComponent, AssessmentScheme, ID } from "@/types";

export const assessmentService = {
  getSchemes(): AssessmentScheme[] {
    return getDb().schemes;
  },

  getComponents(schemeId?: ID): AssessmentComponent[] {
    const db = getDb();
    const id = schemeId ?? db.schemes.find((s) => s.active)?.id ?? db.schemes[0]?.id;
    return db.components.filter((c) => c.schemeId === id).sort((a, b) => a.order - b.order);
  },

  activeScheme(): AssessmentScheme | undefined {
    const db = getDb();
    return db.schemes.find((s) => s.active) ?? db.schemes[0];
  },

  totalFor(schemeId?: ID): number {
    return componentsTotal(assessmentService.getComponents(schemeId));
  },

  async syncFromRepository(schoolId?: ID): Promise<void> {
    try {
      const [schemes, components] = await Promise.all([
        assessmentRepository.getSchemes(schoolId),
        assessmentRepository.getComponents(),
      ]);
      mutate((db) => {
        if (schemes.length > 0) db.schemes = schemes;
        if (components.length > 0) db.components = components;
      });
    } catch (err) {
      console.error("Failed to sync assessments from repository:", err);
    }
  },

  async createScheme(data: Omit<AssessmentScheme, "id">, schoolId?: ID): Promise<ID> {
    const id = await assessmentRepository.createScheme(data, schoolId);
    mutate((db) => {
      db.schemes.push({ ...data, id, schoolId });
    });
    return id;
  },

  async addComponent(data: Omit<AssessmentComponent, "id">): Promise<ID> {
    const id = await assessmentRepository.addComponent(data);
    const shortName = data.shortName || deriveShortName(data.name);
    mutate((db) => {
      db.components.push({ ...data, id, shortName });
    });
    return id;
  },

  async updateComponent(id: ID, data: Partial<AssessmentComponent>): Promise<void> {
    await assessmentRepository.updateComponent(id, data);
    mutate((db) => {
      const idx = db.components.findIndex((c) => c.id === id);
      if (idx >= 0) {
        db.components[idx] = {
          ...db.components[idx],
          ...data,
          shortName:
            data.shortName ||
            (data.name ? deriveShortName(data.name) : db.components[idx].shortName),
        };
      }
    });
  },

  async deleteComponent(id: ID): Promise<void> {
    await assessmentRepository.deleteComponent(id);
    mutate((db) => {
      db.components = db.components.filter((c) => c.id !== id);
      db.scores.forEach((s) => delete s.values[id]);
    });
  },

  async reorder(id: ID, direction: "up" | "down"): Promise<void> {
    await assessmentRepository.reorder(id, direction);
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

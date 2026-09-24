import { getDb, mutate, uid } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { ID, InventoryAsset } from "@/types";

export const inventoryService = {
  getAssets(): InventoryAsset[] {
    return getDb().assets;
  },

  createAsset(data: Omit<InventoryAsset, "id">): InventoryAsset {
    const asset: InventoryAsset = { ...data, id: uid("ast") };
    mutate((db) => {
      db.assets.unshift(asset);
    });
    auditService.log(
      "Asset Added",
      "InventoryAsset",
      `Added asset ${data.name} (${data.assetTag})`,
    );
    return asset;
  },

  updateAsset(id: ID, data: Partial<InventoryAsset>): void {
    mutate((db) => {
      const idx = db.assets.findIndex((a) => a.id === id);
      if (idx !== -1) {
        db.assets[idx] = { ...db.assets[idx], ...data };
      }
    });
    auditService.log("Asset Updated", "InventoryAsset", `Updated asset ${id}`);
  },

  deleteAsset(id: ID): void {
    mutate((db) => {
      db.assets = db.assets.filter((a) => a.id !== id);
    });
    auditService.log("Asset Deleted", "InventoryAsset", `Deleted asset ${id}`);
  },
};

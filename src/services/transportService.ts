import { getDb, mutate, uid } from "@/lib/db";
import { auditService } from "@/services/auditService";
import type { ID, TransportRoute, Vehicle } from "@/types";

export const transportService = {
  getVehicles(): Vehicle[] {
    return getDb().vehicles;
  },

  createVehicle(data: Omit<Vehicle, "id">): Vehicle {
    const vehicle: Vehicle = { ...data, id: uid("veh") };
    mutate((db) => {
      db.vehicles.push(vehicle);
    });
    auditService.log(
      "Vehicle Added",
      "Vehicle",
      `Added vehicle ${data.model} (${data.plateNumber})`,
    );
    return vehicle;
  },

  updateVehicle(id: ID, data: Partial<Vehicle>): void {
    mutate((db) => {
      const idx = db.vehicles.findIndex((v) => v.id === id);
      if (idx !== -1) {
        db.vehicles[idx] = { ...db.vehicles[idx], ...data };
      }
    });
    auditService.log("Vehicle Updated", "Vehicle", `Updated vehicle ${id}`);
  },

  deleteVehicle(id: ID): void {
    mutate((db) => {
      db.vehicles = db.vehicles.filter((v) => v.id !== id);
    });
    auditService.log("Vehicle Deleted", "Vehicle", `Deleted vehicle ${id}`);
  },

  getRoutes(): TransportRoute[] {
    return getDb().routes;
  },

  createRoute(data: Omit<TransportRoute, "id">): TransportRoute {
    const route: TransportRoute = { ...data, id: uid("rt") };
    mutate((db) => {
      db.routes.push(route);
    });
    auditService.log("Route Added", "TransportRoute", `Added route ${data.name}`);
    return route;
  },

  updateRoute(id: ID, data: Partial<TransportRoute>): void {
    mutate((db) => {
      const idx = db.routes.findIndex((r) => r.id === id);
      if (idx !== -1) {
        db.routes[idx] = { ...db.routes[idx], ...data };
      }
    });
    auditService.log("Route Updated", "TransportRoute", `Updated route ${id}`);
  },

  deleteRoute(id: ID): void {
    mutate((db) => {
      db.routes = db.routes.filter((r) => r.id !== id);
    });
    auditService.log("Route Deleted", "TransportRoute", `Deleted route ${id}`);
  },

  assignStudent(routeId: ID, studentId: ID): { success: boolean; error?: string } {
    const db = getDb();
    const route = db.routes.find((r) => r.id === routeId);
    if (!route) return { success: false, error: "Route not found." };

    const vehicle = db.vehicles.find((v) => v.id === route.vehicleId);
    if (vehicle && route.studentIds.length >= vehicle.capacity) {
      return {
        success: false,
        error: `Cannot assign student: Vehicle capacity limit (${vehicle.capacity} seats) reached.`,
      };
    }

    if (route.studentIds.includes(studentId)) {
      return { success: true };
    }

    mutate((draft) => {
      const targetRoute = draft.routes.find((r) => r.id === routeId);
      if (targetRoute && !targetRoute.studentIds.includes(studentId)) {
        targetRoute.studentIds.push(studentId);
      }
    });

    auditService.log(
      "Student Assigned to Route",
      "TransportRoute",
      `Assigned student ${studentId} to route ${route.name}`,
    );

    return { success: true };
  },

  removeStudent(routeId: ID, studentId: ID): void {
    mutate((db) => {
      const route = db.routes.find((r) => r.id === routeId);
      if (route) {
        route.studentIds = route.studentIds.filter((id) => id !== studentId);
      }
    });
    auditService.log(
      "Student Removed from Route",
      "TransportRoute",
      `Removed student ${studentId} from route ${routeId}`,
    );
  },
};

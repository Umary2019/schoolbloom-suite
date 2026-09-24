import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertCircle, Bus, Download, MapPin, Plus, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { transportService } from "@/services/transportService";
import { studentService } from "@/services/studentService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { TransportRoute, Vehicle } from "@/types";

export const Route = createFileRoute("/_shell/transport")({
  head: () => ({ meta: [{ title: "Transport & Bus Routes — GISS Portal" }] }),
  component: TransportPage,
});

const blankRoute = {
  name: "",
  vehicleId: "veh-1",
  morningDeparture: "06:45",
  afternoonDeparture: "15:30",
  stopsStr: "School Gate, Central Roundabout, Market Junction",
  farePerTerm: 30000,
};

const blankVehicle = {
  plateNumber: "",
  model: "",
  driverName: "",
  driverPhone: "",
  capacity: 25,
  status: "active" as Vehicle["status"],
};

function TransportPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal", "accountant");

  const [routeDialogOpen, setRouteDialogOpen] = useState(false);
  const [routeForm, setRouteForm] = useState(blankRoute);

  const [vehicleDialogOpen, setVehicleDialogOpen] = useState(false);
  const [vehicleForm, setVehicleForm] = useState(blankVehicle);

  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedRouteId, setSelectedRouteId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");

  const { data, loading, refresh } = useLiveData(() => {
    const routes = transportService.getRoutes();
    const vehicles = transportService.getVehicles();
    const students = studentService.getStudents();
    return { routes, vehicles, students };
  });

  function handleCreateRoute(e: React.FormEvent) {
    e.preventDefault();
    if (!routeForm.name.trim()) {
      toast.error("Route name is required");
      return;
    }
    const stops = routeForm.stopsStr
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    transportService.createRoute({
      name: routeForm.name,
      vehicleId: routeForm.vehicleId,
      morningDeparture: routeForm.morningDeparture,
      afternoonDeparture: routeForm.afternoonDeparture,
      stops,
      farePerTerm: Number(routeForm.farePerTerm) || 0,
      studentIds: [],
    });

    toast.success("Transport route established");
    setRouteDialogOpen(false);
    setRouteForm(blankRoute);
    refresh();
  }

  function handleCreateVehicle(e: React.FormEvent) {
    e.preventDefault();
    if (!vehicleForm.plateNumber.trim() || !vehicleForm.model.trim()) {
      toast.error("Plate number and vehicle model are required");
      return;
    }

    transportService.createVehicle({
      ...vehicleForm,
      capacity: Number(vehicleForm.capacity) || 10,
    });

    toast.success("School vehicle added to fleet");
    setVehicleDialogOpen(false);
    setVehicleForm(blankVehicle);
    refresh();
  }

  function handleAssignStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRouteId || !selectedStudentId) {
      toast.error("Please select a route and student");
      return;
    }

    const res = transportService.assignStudent(selectedRouteId, selectedStudentId);
    if (!res.success) {
      toast.error(res.error ?? "Failed to assign student");
      return;
    }

    toast.success("Student allocated to transport route");
    setAssignDialogOpen(false);
    setSelectedRouteId("");
    setSelectedStudentId("");
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Route Name",
      "Vehicle",
      "Departure Morning",
      "Departure Afternoon",
      "Fare (NGN)",
      "Enrolled Students",
      "Stops",
    ];
    const rows = data.routes.map((r) => {
      const v = data.vehicles.find((veh) => veh.id === r.vehicleId);
      return [
        r.name,
        v ? `${v.model} (${v.plateNumber})` : r.vehicleId,
        r.morningDeparture,
        r.afternoonDeparture,
        r.farePerTerm,
        r.studentIds.length,
        r.stops.join("; "),
      ];
    });
    downloadCsv("transport-routes.csv", toCsv(headers, rows));
    toast.success("Transport routes exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Transport Management" description="Loading routes & fleet…" />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transport & School Bus Routes"
        description="Manage vehicles fleet, bus routes, pick-up stops, passenger seating capacity, and student allocations."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
            {canManage ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedRouteId(data.routes[0]?.id ?? "");
                    setSelectedStudentId(data.students[0]?.id ?? "");
                    setAssignDialogOpen(true);
                  }}
                >
                  <UserPlus className="mr-1.5 size-4" /> Allocate Student
                </Button>
                <Button size="sm" onClick={() => setRouteDialogOpen(true)}>
                  <Plus className="mr-1.5 size-4" /> Add Route
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      <Tabs defaultValue="routes" className="space-y-4">
        <TabsList>
          <TabsTrigger value="routes" className="flex items-center gap-1.5">
            <MapPin className="size-4" /> Bus Routes ({data.routes.length})
          </TabsTrigger>
          <TabsTrigger value="fleet" className="flex items-center gap-1.5">
            <Bus className="size-4" /> Fleet Vehicles ({data.vehicles.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="routes" className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <DataTable
                rows={data.routes}
                rowKey={(r) => r.id}
                empty={
                  <EmptyState
                    icon={<Bus className="size-10" />}
                    title="No routes configured"
                    description="Click 'Add Route' above to map bus routes."
                  />
                }
                columns={[
                  {
                    header: "Route Name",
                    cell: (r) => <span className="font-semibold text-foreground">{r.name}</span>,
                  },
                  {
                    header: "Vehicle & Capacity",
                    cell: (r) => {
                      const veh = data.vehicles.find((v) => v.id === r.vehicleId);
                      const full = veh ? r.studentIds.length >= veh.capacity : false;
                      return (
                        <div>
                          <div className="font-medium text-foreground">
                            {veh ? veh.model : r.vehicleId}
                          </div>
                          <div
                            className={`text-xs ${full ? "font-semibold text-destructive" : "text-muted-foreground"}`}
                          >
                            {r.studentIds.length} / {veh?.capacity ?? "—"} seats occupied{" "}
                            {full ? "(FULL)" : ""}
                          </div>
                        </div>
                      );
                    },
                  },
                  {
                    header: "Schedule",
                    cell: (r) => (
                      <div className="text-xs">
                        <div>Morning: {r.morningDeparture}</div>
                        <div className="text-muted-foreground">
                          Afternoon: {r.afternoonDeparture}
                        </div>
                      </div>
                    ),
                  },
                  {
                    header: "Pick-up Stops",
                    cell: (r) => (
                      <div className="max-w-xs text-xs text-muted-foreground line-clamp-2">
                        {r.stops.join(" • ")}
                      </div>
                    ),
                  },
                  {
                    header: "Term Fare",
                    cell: (r) => (
                      <span className="font-mono text-xs font-semibold">
                        ₦{r.farePerTerm.toLocaleString()}
                      </span>
                    ),
                  },
                  {
                    header: "Action",
                    cell: (r) =>
                      canManage ? (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setSelectedRouteId(r.id);
                            setSelectedStudentId(data.students[0]?.id ?? "");
                            setAssignDialogOpen(true);
                          }}
                        >
                          Add Passenger
                        </Button>
                      ) : null,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fleet" className="space-y-4">
          <Card>
            <CardContent className="space-y-4 p-4">
              <div className="flex justify-between items-center border-b pb-3">
                <span className="text-xs text-muted-foreground">
                  Registered School Transport Vehicles
                </span>
                {canManage ? (
                  <Button size="xs" onClick={() => setVehicleDialogOpen(true)}>
                    <Plus className="mr-1 size-3" /> Add Vehicle
                  </Button>
                ) : null}
              </div>

              <DataTable
                rows={data.vehicles}
                rowKey={(v) => v.id}
                empty={
                  <EmptyState title="No vehicles in fleet" description="Add school buses above." />
                }
                columns={[
                  {
                    header: "Plate Number",
                    cell: (v) => (
                      <span className="font-mono text-xs font-bold">{v.plateNumber}</span>
                    ),
                  },
                  {
                    header: "Model & Description",
                    cell: (v) => <span className="font-medium text-foreground">{v.model}</span>,
                  },
                  {
                    header: "Seating Capacity",
                    cell: (v) => <span className="font-semibold">{v.capacity} Passengers</span>,
                  },
                  {
                    header: "Assigned Driver",
                    cell: (v) => (
                      <div className="text-xs">
                        <div className="font-medium text-foreground">{v.driverName}</div>
                        <div className="text-muted-foreground">{v.driverPhone}</div>
                      </div>
                    ),
                  },
                  {
                    header: "Status",
                    cell: (v) => <StatusBadge status={v.status} />,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Route Dialog */}
      <Dialog open={routeDialogOpen} onOpenChange={setRouteDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Transport Route</DialogTitle>
            <DialogDescription>
              Define bus route path, timetable departures, and fare levy.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateRoute} className="space-y-4">
            <div>
              <Label htmlFor="rtName">Route Name *</Label>
              <Input
                id="rtName"
                required
                placeholder="e.g. Route A - GRA & Federal Low Cost"
                value={routeForm.name}
                onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Vehicle</Label>
                <SelectField
                  value={routeForm.vehicleId}
                  onChange={(v) => setRouteForm({ ...routeForm, vehicleId: v })}
                  options={data.vehicles.map((v) => ({
                    value: v.id,
                    label: `${v.model} (${v.plateNumber})`,
                  }))}
                />
              </div>
              <div>
                <Label htmlFor="rtFare">Termly Transport Fare (NGN)</Label>
                <Input
                  id="rtFare"
                  type="number"
                  value={routeForm.farePerTerm}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, farePerTerm: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="mDep">Morning Departure Time</Label>
                <Input
                  id="mDep"
                  type="time"
                  value={routeForm.morningDeparture}
                  onChange={(e) => setRouteForm({ ...routeForm, morningDeparture: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="aDep">Afternoon Departure Time</Label>
                <Input
                  id="aDep"
                  type="time"
                  value={routeForm.afternoonDeparture}
                  onChange={(e) =>
                    setRouteForm({ ...routeForm, afternoonDeparture: e.target.value })
                  }
                />
              </div>
            </div>

            <div>
              <Label htmlFor="rtStops">Pick-up / Drop-off Stops (comma-separated)</Label>
              <Input
                id="rtStops"
                value={routeForm.stopsStr}
                onChange={(e) => setRouteForm({ ...routeForm, stopsStr: e.target.value })}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRouteDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Route</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Vehicle Dialog */}
      <Dialog open={vehicleDialogOpen} onOpenChange={setVehicleDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Vehicle to School Fleet</DialogTitle>
            <DialogDescription>Register school bus or van.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateVehicle} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="vPlate">Plate Number *</Label>
                <Input
                  id="vPlate"
                  required
                  placeholder="e.g. GMB-402-AA"
                  value={vehicleForm.plateNumber}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, plateNumber: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="vCap">Passenger Seats *</Label>
                <Input
                  id="vCap"
                  type="number"
                  min="4"
                  value={vehicleForm.capacity}
                  onChange={(e) =>
                    setVehicleForm({ ...vehicleForm, capacity: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div>
              <Label htmlFor="vMod">Vehicle Model & Make *</Label>
              <Input
                id="vMod"
                required
                placeholder="e.g. Toyota Coaster 32-Seater"
                value={vehicleForm.model}
                onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="dName">Driver Name</Label>
                <Input
                  id="dName"
                  value={vehicleForm.driverName}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, driverName: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="dPhone">Driver Phone</Label>
                <Input
                  id="dPhone"
                  value={vehicleForm.driverPhone}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, driverPhone: e.target.value })}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setVehicleDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add to Fleet</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Allocate Student Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Allocate Student to Bus Route</DialogTitle>
            <DialogDescription>
              Assign a student passenger to an active transport route.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAssignStudent} className="space-y-4">
            <div>
              <Label>Select Bus Route</Label>
              <SelectField
                value={selectedRouteId}
                onChange={setSelectedRouteId}
                options={data.routes.map((r) => {
                  const veh = data.vehicles.find((v) => v.id === r.vehicleId);
                  return {
                    value: r.id,
                    label: `${r.name} (${r.studentIds.length}/${veh?.capacity ?? "?"} seats)`,
                  };
                })}
              />
            </div>

            <div>
              <Label>Select Student</Label>
              <SelectField
                value={selectedStudentId}
                onChange={setSelectedStudentId}
                options={data.students.map((s) => ({
                  value: s.id,
                  label: `${s.firstName} ${s.lastName} (${s.admissionNo})`,
                }))}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAssignDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Confirm Allocation</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

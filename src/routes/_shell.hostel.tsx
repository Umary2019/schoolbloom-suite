import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bed, BedDouble, Download, Home, Plus, UserMinus, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { hostelService } from "@/services/hostelService";
import { studentService } from "@/services/studentService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, SelectField, downloadCsv, toCsv } from "@/components/app/kit";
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
import type { HostelBed } from "@/types";

export const Route = createFileRoute("/_shell/hostel")({
  head: () => ({ meta: [{ title: "Hostel & Boarding Accommodation — GISS Portal" }] }),
  component: HostelPage,
});

function HostelPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("administrator", "principal");

  const [selectedHostelId, setSelectedHostelId] = useState("hst-1");
  const [selectedRoomId, setSelectedRoomId] = useState("");

  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [targetBedId, setTargetBedId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");

  const { data, loading, refresh } = useLiveData(() => {
    const hostels = hostelService.getHostels();
    const rooms = hostelService.getRooms();
    const beds = hostelService.getBeds();
    const students = studentService.getStudents();
    return { hostels, rooms, beds, students };
  });

  const currentHostel = useMemo(
    () => data?.hostels.find((h) => h.id === selectedHostelId),
    [data, selectedHostelId],
  );

  const hostelRooms = useMemo(
    () => (data ? data.rooms.filter((r) => r.hostelId === selectedHostelId) : []),
    [data, selectedHostelId],
  );

  const displayedBeds = useMemo(() => {
    if (!data) return [];
    const validRoomIds = new Set(hostelRooms.map((r) => r.id));
    return data.beds.filter((b) => {
      const matchHostel = validRoomIds.has(b.roomId);
      const matchRoom = !selectedRoomId || b.roomId === selectedRoomId;
      return matchHostel && matchRoom;
    });
  }, [data, hostelRooms, selectedRoomId]);

  function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!targetBedId || !selectedStudentId) {
      toast.error("Please select a student and bed");
      return;
    }

    const res = hostelService.assignBed(targetBedId, selectedStudentId);
    if (!res.success) {
      toast.error(res.error ?? "Failed to assign bed");
      return;
    }

    toast.success("Student assigned to hostel bed");
    setAssignDialogOpen(false);
    setTargetBedId("");
    setSelectedStudentId("");
    refresh();
  }

  function handleVacate(bedId: string) {
    hostelService.vacateBed(bedId);
    toast.success("Bed vacated and marked available");
    refresh();
  }

  function handleStatusChange(bedId: string, status: HostelBed["status"]) {
    hostelService.updateBedStatus(bedId, status);
    toast.success(`Bed status updated to ${status}`);
    refresh();
  }

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Hostel",
      "Room",
      "Bed Number",
      "Status",
      "Student Admission No",
      "Student Name",
    ];
    const rows = displayedBeds.map((b) => {
      const room = data.rooms.find((r) => r.id === b.roomId);
      const hostel = data.hostels.find((h) => h.id === room?.hostelId);
      const st = data.students.find((s) => s.id === b.studentId);
      return [
        hostel?.name ?? "",
        room?.roomNumber ?? "",
        b.bedNumber,
        b.status,
        st?.admissionNo ?? "",
        st ? `${st.firstName} ${st.lastName}` : "",
      ];
    });
    downloadCsv("hostel-occupancy.csv", toCsv(headers, rows));
    toast.success("Hostel occupancy exported to CSV");
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Hostel & Boarding" description="Loading rooms & beds…" />
        <TableSkeleton rows={6} cols={5} />
      </div>
    );
  }

  const occupiedCount = displayedBeds.filter((b) => b.status === "occupied").length;
  const availableCount = displayedBeds.filter((b) => b.status === "available").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hostel & Boarding Accommodation"
        description="Room and bed matrix, student boarder allocations, occupancy tracking, and hall warden management."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="mr-1.5 size-4" /> Export CSV
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {data.hostels.map((hst) => (
          <button
            type="button"
            key={hst.id}
            onClick={() => {
              setSelectedHostelId(hst.id);
              setSelectedRoomId("");
            }}
            className={`rounded-lg border p-4 text-left transition-all ${
              selectedHostelId === hst.id
                ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                : "bg-card hover:border-muted-foreground/30"
            }`}
          >
            <div className="flex items-center gap-2">
              <Home className="size-4 text-primary" />
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {hst.gender} Hostel
              </span>
            </div>
            <h3 className="mt-1 font-semibold text-foreground truncate">{hst.name}</h3>
            <p className="mt-1 text-xs text-muted-foreground">Warden: {hst.wardenName}</p>
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium">Filter by Room:</span>
              <SelectField
                value={selectedRoomId}
                onChange={setSelectedRoomId}
                allLabel="All Rooms in Hostel"
                options={hostelRooms.map((r) => ({ value: r.id, label: r.roomNumber }))}
                className="w-56"
              />
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                {availableCount} Available Beds
              </span>
              <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                {occupiedCount} Occupied
              </span>
            </div>
          </div>

          <DataTable
            rows={displayedBeds}
            rowKey={(b) => b.id}
            empty={
              <EmptyState
                icon={<BedDouble className="size-10" />}
                title="No beds configured"
                description="Select another room or hostel."
              />
            }
            columns={[
              {
                header: "Room Number",
                cell: (b) => {
                  const room = data.rooms.find((r) => r.id === b.roomId);
                  return <span className="font-medium text-foreground">{room?.roomNumber}</span>;
                },
              },
              {
                header: "Bed Tag",
                cell: (b) => <span className="font-mono text-xs font-bold">{b.bedNumber}</span>,
              },
              {
                header: "Occupant Student",
                cell: (b) => {
                  if (!b.studentId) {
                    return <span className="text-xs text-muted-foreground italic">Vacant</span>;
                  }
                  const st = data.students.find((s) => s.id === b.studentId);
                  return st ? (
                    <div>
                      <div className="font-medium text-foreground">
                        {st.firstName} {st.lastName}
                      </div>
                      <div className="text-[11px] text-muted-foreground">{st.admissionNo}</div>
                    </div>
                  ) : (
                    b.studentId
                  );
                },
              },
              {
                header: "Status",
                cell: (b) => <StatusBadge status={b.status} />,
              },
              {
                header: "Actions",
                cell: (b) =>
                  canManage ? (
                    <div className="flex items-center gap-1.5">
                      {b.status === "available" ? (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setTargetBedId(b.id);
                            const eligible = data.students.filter(
                              (s) => s.gender === currentHostel?.gender && s.status === "active",
                            );
                            setSelectedStudentId(eligible[0]?.id ?? data.students[0]?.id ?? "");
                            setAssignDialogOpen(true);
                          }}
                        >
                          <UserPlus className="mr-1 size-3" /> Assign
                        </Button>
                      ) : b.status === "occupied" ? (
                        <Button
                          size="xs"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10"
                          onClick={() => handleVacate(b.id)}
                        >
                          <UserMinus className="mr-1 size-3" /> Vacate
                        </Button>
                      ) : null}

                      {b.status === "available" ? (
                        <Button
                          size="xs"
                          variant="ghost"
                          className="text-xs text-muted-foreground"
                          onClick={() => handleStatusChange(b.id, "maintenance")}
                        >
                          Maintenance
                        </Button>
                      ) : b.status === "maintenance" ? (
                        <Button
                          size="xs"
                          variant="ghost"
                          className="text-xs text-emerald-700"
                          onClick={() => handleStatusChange(b.id, "available")}
                        >
                          Restore Available
                        </Button>
                      ) : null}
                    </div>
                  ) : null,
              },
            ]}
          />
        </CardContent>
      </Card>

      {/* Assign Bed Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Bed to Boarding Student</DialogTitle>
            <DialogDescription>Allocate student to bed in {currentHostel?.name}.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAssign} className="space-y-4">
            <div>
              <Label>Select Student ({currentHostel?.gender} Boarders)</Label>
              <SelectField
                value={selectedStudentId}
                onChange={setSelectedStudentId}
                options={data.students
                  .filter((s) => s.gender === currentHostel?.gender && s.status === "active")
                  .map((s) => ({
                    value: s.id,
                    label: `${s.firstName} ${s.lastName} (${s.admissionNo})`,
                  }))}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAssignDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Confirm Bed Assignment</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

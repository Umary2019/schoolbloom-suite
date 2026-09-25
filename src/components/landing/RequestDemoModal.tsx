import { useState } from "react";
import { CheckCircle2, Loader2, School } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface RequestDemoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RequestDemoModal({ open, onOpenChange }: RequestDemoModalProps) {
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    schoolName: "",
    role: "Administrator",
    email: "",
    phone: "",
    studentCount: "500-1000",
    notes: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.fullName || !form.schoolName || !form.email) {
      toast.error("Please fill in all required fields.");
      return;
    }

    setLoading(true);
    // Simulate API request delay
    await new Promise((resolve) => setTimeout(resolve, 800));
    setLoading(false);
    setSubmitted(true);
    toast.success("Demo request received! Our team will contact you shortly.");
  }

  function handleClose() {
    onOpenChange(false);
    if (submitted) {
      setTimeout(() => {
        setSubmitted(false);
        setForm({
          fullName: "",
          schoolName: "",
          role: "Administrator",
          email: "",
          phone: "",
          studentCount: "500-1000",
          notes: "",
        });
      }, 300);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[520px]">
        {submitted ? (
          <div className="py-8 text-center space-y-4">
            <div className="mx-auto size-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 grid place-items-center">
              <CheckCircle2 className="size-8" />
            </div>
            <DialogTitle className="text-2xl font-bold">Request Received!</DialogTitle>
            <DialogDescription className="text-base max-w-sm mx-auto">
              Thank you, <span className="font-semibold text-foreground">{form.fullName}</span>. An
              educational consultant will reach out to schedule a live walkthrough for{" "}
              <span className="font-semibold text-foreground">{form.schoolName}</span> within 24
              hours.
            </DialogDescription>
            <div className="pt-4">
              <Button onClick={handleClose} className="w-full bg-emerald-600 hover:bg-emerald-700">
                Back to SchoolBloom
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <DialogHeader className="space-y-1">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <School className="size-5" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  SchoolBloom Suite
                </span>
              </div>
              <DialogTitle className="text-xl font-bold">Request a Personalized Demo</DialogTitle>
              <DialogDescription>
                Discover how SchoolBloom streamlines attendance, continuous assessments, and term
                report collation for your institution.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3.5 py-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="demo-name" className="text-xs">
                    Your Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="demo-name"
                    placeholder="e.g. Dr. Amina Bello"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="demo-role" className="text-xs">
                    Role in School
                  </Label>
                  <select
                    id="demo-role"
                    className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                  >
                    <option value="Proprietor / Board Chair">Proprietor / Board Chair</option>
                    <option value="Principal / Head of School">Principal / Head of School</option>
                    <option value="Vice Principal / Dean">Vice Principal / Dean</option>
                    <option value="Administrator">Administrator / Registrar</option>
                    <option value="Exam Officer">Exam Officer</option>
                    <option value="IT Director">IT Director</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="demo-school" className="text-xs">
                  School / Institution Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="demo-school"
                  placeholder="e.g. Gombe International Secondary School"
                  value={form.schoolName}
                  onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="demo-email" className="text-xs">
                    Work / Official Email <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="demo-email"
                    type="email"
                    placeholder="admin@school.edu.ng"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="demo-phone" className="text-xs">
                    Phone / WhatsApp
                  </Label>
                  <Input
                    id="demo-phone"
                    placeholder="+234 803 000 0000"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="demo-count" className="text-xs">
                  Estimated Student Enrollment
                </Label>
                <select
                  id="demo-count"
                  className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={form.studentCount}
                  onChange={(e) => setForm({ ...form, studentCount: e.target.value })}
                >
                  <option value="under-250">Under 250 Students</option>
                  <option value="250-500">250 - 500 Students</option>
                  <option value="500-1000">500 - 1,000 Students</option>
                  <option value="1000-2500">1,000 - 2,500 Students</option>
                  <option value="2500+">2,500+ Students (Multi-Campus Network)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="demo-notes" className="text-xs">
                  Specific Requirements or Priority Modules (Optional)
                </Label>
                <Textarea
                  id="demo-notes"
                  placeholder="e.g. Continuous assessment schemes, automated WAEC-style report cards, fee billing..."
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
              >
                {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
                Submit Request
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

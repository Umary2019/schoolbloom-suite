import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Save, Shield, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { userService } from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { PageHeader } from "@/components/app/PageHeader";
import { InfoRow } from "@/components/app/kit";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_LABELS } from "@/types";

export const Route = createFileRoute("/_shell/profile")({
  head: () => ({ meta: [{ title: "My Profile — GISS Portal" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      toast.error("Name and email are required.");
      return;
    }
    setBusy(true);
    try {
      await userService.updateUser(user!.id, {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
      });
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Profile Updated",
        entity: "User",
        description: `Updated personal profile for ${name}`,
      });
      toast.success("Profile updated successfully. Refresh to see session changes.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="My Profile"
        description="Manage your personal contact details and review your access privileges."
      />

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-1 p-6 text-center space-y-4">
          <span className="inline-grid size-20 place-items-center rounded-full bg-primary/10 text-primary font-bold text-2xl mx-auto">
            {name[0] || "U"}
          </span>
          <div>
            <h2 className="font-bold text-base">{name}</h2>
            <p className="text-xs text-muted-foreground">{email}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-semibold">
            <Shield className="size-3 text-primary" /> {ROLE_LABELS[user.role]}
          </span>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Personal Details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-1.5">
                <Label htmlFor="p-name">Full Name</Label>
                <Input
                  id="p-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="p-email">Email Address</Label>
                <Input
                  id="p-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="p-phone">Phone Number</Label>
                <Input
                  id="p-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234..."
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Assigned Role (System Managed)</Label>
                <Input value={ROLE_LABELS[user.role]} disabled className="bg-muted/50" />
              </div>
              <div className="pt-2">
                <Button type="submit" disabled={busy}>
                  <Save className="mr-1.5 size-4" /> Save Profile Changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

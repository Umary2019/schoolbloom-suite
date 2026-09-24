import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { settingsService, sessionService } from "@/services/schoolService";
import { auditService } from "@/services/auditService";
import { PageHeader } from "@/components/app/PageHeader";
import { SelectField } from "@/components/app/kit";
import { TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { GradeBand, RankingMethod } from "@/types";

export const Route = createFileRoute("/_shell/settings")({
  head: () => ({ meta: [{ title: "School Settings — GISS Portal" }] }),
  component: SchoolSettingsPage,
});

function SchoolSettingsPage() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);

  const { data, loading, refresh } = useLiveData(() => {
    const school = settingsService.getSchool();
    const settings = settingsService.getSettings();
    const sessions = sessionService.getSessions();
    const terms = sessionService.getTerms();
    return { school, settings, sessions, terms };
  });

  const [schoolForm, setSchoolForm] = useState(data?.school);
  const [settingsForm, setSettingsForm] = useState(data?.settings);

  // Sync state once loaded
  if (data && !schoolForm) setSchoolForm(data.school);
  if (data && !settingsForm) setSettingsForm(data.settings);

  async function handleSaveSchool() {
    if (!schoolForm) return;
    setBusy(true);
    try {
      await settingsService.updateSchool(schoolForm);
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "School Info Updated",
        entity: "School",
        description: "Updated institution profile and contact details",
      });
      toast.success("School information saved");
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveAcademic() {
    if (!settingsForm) return;
    setBusy(true);
    try {
      await settingsService.updateSettings(settingsForm);
      auditService.record({
        userId: user!.id,
        userName: user!.name,
        action: "Academic Rules Updated",
        entity: "Settings",
        description: `Updated grading bands, pass mark (${settingsForm.passMark}), and ranking method (${settingsForm.rankingMethod})`,
      });
      toast.success("Academic settings saved");
      refresh();
    } finally {
      setBusy(false);
    }
  }

  function updateGradeBand(index: number, field: keyof GradeBand, val: unknown) {
    if (!settingsForm) return;
    const bands = [...settingsForm.gradeBands];
    bands[index] = { ...bands[index], [field]: val };
    setSettingsForm({ ...settingsForm, gradeBands: bands });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="School Settings"
        description="Configure institution identity, academic grading scales, and ranking rules."
      />

      {loading || !schoolForm || !settingsForm ? (
        <TableSkeleton />
      ) : (
        <Tabs defaultValue="info" className="space-y-4">
          <TabsList className="grid w-full max-w-md grid-cols-3">
            <TabsTrigger value="info">Institution Profile</TabsTrigger>
            <TabsTrigger value="academic">Grading & Ranking</TabsTrigger>
            <TabsTrigger value="calendar">Session & Term</TabsTrigger>
          </TabsList>

          <TabsContent value="info">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Institution Identity & Contact</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="s-name">School Full Name</Label>
                    <Input
                      id="s-name"
                      value={schoolForm.name}
                      onChange={(e) => setSchoolForm({ ...schoolForm, name: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label htmlFor="s-code">School Code</Label>
                      <Input
                        id="s-code"
                        value={schoolForm.code}
                        onChange={(e) => setSchoolForm({ ...schoolForm, code: e.target.value })}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="s-logo">Logo Text</Label>
                      <Input
                        id="s-logo"
                        value={schoolForm.logoText}
                        onChange={(e) => setSchoolForm({ ...schoolForm, logoText: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5 sm:col-span-2">
                    <Label htmlFor="s-motto">School Motto</Label>
                    <Input
                      id="s-motto"
                      value={schoolForm.motto}
                      onChange={(e) => setSchoolForm({ ...schoolForm, motto: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1.5 sm:col-span-2">
                    <Label htmlFor="s-address">Postal Address</Label>
                    <Input
                      id="s-address"
                      value={schoolForm.address}
                      onChange={(e) => setSchoolForm({ ...schoolForm, address: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="s-phone">Official Phone</Label>
                    <Input
                      id="s-phone"
                      value={schoolForm.phone}
                      onChange={(e) => setSchoolForm({ ...schoolForm, phone: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="s-email">Official Email</Label>
                    <Input
                      id="s-email"
                      value={schoolForm.email}
                      onChange={(e) => setSchoolForm({ ...schoolForm, email: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-4 border-t">
                  <Button onClick={handleSaveSchool} disabled={busy}>
                    <Save className="mr-1.5 size-4" /> Save Profile
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="academic">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Grading Scale & Ranking Engine</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>Ranking Algorithm</Label>
                    <SelectField
                      value={settingsForm.rankingMethod}
                      onChange={(v) =>
                        setSettingsForm({ ...settingsForm, rankingMethod: v as RankingMethod })
                      }
                      options={[
                        { value: "competition", label: "Competition Ranking (1, 2, 2, 4)" },
                        { value: "dense", label: "Dense Ranking (1, 2, 2, 3)" },
                      ]}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="pass-mark">Subject Pass Mark</Label>
                    <Input
                      id="pass-mark"
                      type="number"
                      value={settingsForm.passMark}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, passMark: Number(e.target.value) || 40 })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Configured Grade Bands</Label>
                  <div className="overflow-x-auto border rounded-lg">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b bg-muted/40 text-left text-muted-foreground uppercase font-semibold">
                          <th className="p-2.5">Grade</th>
                          <th className="p-2.5">Min Mark</th>
                          <th className="p-2.5">Max Mark</th>
                          <th className="p-2.5">Remark</th>
                        </tr>
                      </thead>
                      <tbody>
                        {settingsForm.gradeBands.map((band, idx) => (
                          <tr key={band.grade} className="border-b last:border-0">
                            <td className="p-2.5 font-bold font-mono text-sm">{band.grade}</td>
                            <td className="p-2.5">
                              <Input
                                type="number"
                                className="w-20 h-7 text-xs font-mono"
                                value={band.min}
                                onChange={(e) =>
                                  updateGradeBand(idx, "min", Number(e.target.value) || 0)
                                }
                              />
                            </td>
                            <td className="p-2.5">
                              <Input
                                type="number"
                                className="w-20 h-7 text-xs font-mono"
                                value={band.max}
                                onChange={(e) =>
                                  updateGradeBand(idx, "max", Number(e.target.value) || 0)
                                }
                              />
                            </td>
                            <td className="p-2.5">
                              <Input
                                className="h-7 text-xs max-w-xs"
                                value={band.remark}
                                onChange={(e) => updateGradeBand(idx, "remark", e.target.value)}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex justify-end pt-4 border-t">
                  <Button onClick={handleSaveAcademic} disabled={busy}>
                    <Save className="mr-1.5 size-4" /> Save Academic Rules
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="calendar">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Active School Calendar Period</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label>Active Academic Session</Label>
                    <SelectField
                      value={settingsForm.currentSessionId}
                      onChange={(v) => setSettingsForm({ ...settingsForm, currentSessionId: v })}
                      options={(data?.sessions ?? []).map((s) => ({ value: s.id, label: s.name }))}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Active Academic Term</Label>
                    <SelectField
                      value={settingsForm.currentTermId}
                      onChange={(v) => setSettingsForm({ ...settingsForm, currentTermId: v })}
                      options={(data?.terms ?? []).map((t) => ({ value: t.id, label: t.name }))}
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-4 border-t">
                  <Button onClick={handleSaveAcademic} disabled={busy}>
                    <Save className="mr-1.5 size-4" /> Update Active Calendar
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

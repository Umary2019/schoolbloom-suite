import type { ReactNode } from "react";
import { isValidElement } from "react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon | ReactNode;
}) {
  const renderIcon = () => {
    if (!icon) return null;
    if (isValidElement(icon)) return icon;
    const IconComponent = icon as LucideIcon;
    return <IconComponent className="size-5" aria-hidden />;
  };

  return (
    <Card className="rounded-md border-border shadow-none transition-shadow hover:shadow-md">
      <CardContent className="flex min-h-32 items-start justify-between gap-3 pt-6">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase text-muted-foreground">{label}</p>
          <p className="mt-3 font-display text-3xl font-bold">{value}</p>
          {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        {icon ? (
          <span className="border border-primary/15 bg-primary/5 p-2.5 text-primary">{renderIcon()}</span>
        ) : null}
      </CardContent>
    </Card>
  );
}

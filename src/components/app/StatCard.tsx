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
    <Card>
      <CardContent className="flex items-start justify-between gap-3 pt-6">
        <div className="min-w-0">
          <p className="truncate text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
          {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        {icon ? (
          <span className="rounded-md bg-primary/10 p-2 text-primary">{renderIcon()}</span>
        ) : null}
      </CardContent>
    </Card>
  );
}

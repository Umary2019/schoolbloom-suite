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
    <Card className="border-border/80 bg-gradient-to-br from-card to-card/80 shadow-[0_12px_30px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-[0_18px_36px_rgba(15,23,42,0.08)]">
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground/80">
            {label}
          </p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
          {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        {icon ? (
          <span className="grid size-11 place-items-center rounded-xl bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/10 dark:text-emerald-300">
            {renderIcon()}
          </span>
        ) : null}
      </CardContent>
    </Card>
  );
}

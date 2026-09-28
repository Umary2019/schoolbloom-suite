import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  actions,
  action,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  action?: ReactNode;
}) {
  const content = actions ?? action;
  return (
    <div className="border-b border-border pb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase text-accent">GISS · 2026/2027</p>
        <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
          {title}
        </h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {content ? <div className="flex flex-wrap items-center gap-2">{content}</div> : null}
    </div>
  );
}

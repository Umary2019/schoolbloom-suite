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
    <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 px-4 py-4 shadow-[0_12px_30px_rgba(15,23,42,0.03)] sm:flex-row sm:items-end sm:justify-between sm:px-5">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground/80">
          Overview
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          {title}
        </h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {content ? <div className="flex flex-wrap items-center gap-2">{content}</div> : null}
    </div>
  );
}

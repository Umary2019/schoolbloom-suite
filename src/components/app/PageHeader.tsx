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
    <div className="relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-card/95 px-5 py-5 shadow-[0_14px_38px_rgba(15,23,42,.055)] backdrop-blur sm:flex-row sm:items-end sm:justify-between sm:px-6">
      <div className="pointer-events-none absolute inset-y-0 right-0 w-1/3 bg-[radial-gradient(circle_at_top_right,rgba(216,165,45,.16),transparent_68%)]" />
      <div className="pointer-events-none absolute bottom-0 left-0 h-1 w-28 bg-amber-300" />
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#9a6b12]">
          Overview
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {content ? (
        <div className="relative flex flex-wrap items-center gap-2 sm:justify-end">{content}</div>
      ) : null}
    </div>
  );
}

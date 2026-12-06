import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "../../lib/utils";

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
  icon?: ReactNode;
  breadcrumbs?: BreadcrumbItem[];
}

export function PageHeader({ title, description, actions, eyebrow, icon, breadcrumbs }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
        <div className="min-w-0">
          {breadcrumbs && breadcrumbs.length > 0 ? (
            <nav aria-label="Breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-1 text-xs text-text-faint">
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <span key={`${crumb.label}-${index}`} className="flex items-center gap-1">
                    {index > 0 && <ChevronRight size={12} className="shrink-0" />}
                    {crumb.to && !isLast ? (
                      <Link to={crumb.to} className="truncate hover:text-text hover:underline">{crumb.label}</Link>
                    ) : (
                      <span className={cn("truncate", isLast && "font-medium text-text-muted")}>{crumb.label}</span>
                    )}
                  </span>
                );
              })}
            </nav>
          ) : (
            eyebrow && <p className="mb-1 text-xs font-medium uppercase tracking-wider text-text-faint">{eyebrow}</p>
          )}
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-text">{title}</h1>
          {description && <p className="mt-1 max-w-3xl text-pretty text-sm text-text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className={cn("flex items-center gap-2", icon && "sm:pl-0")}>{actions}</div>}
    </div>
  );
}

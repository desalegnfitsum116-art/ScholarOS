import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, BookOpen, CalendarDays, CalendarClock, Briefcase, FolderOpen,
  Target, Settings, Database, PanelLeftClose, PanelLeftOpen, GraduationCap,
  Calculator, Microscope, Landmark, Plus, Search, FlaskConical,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import logo from "../../assets/scholaros-light-logo.png";
import { cn } from "../../lib/utils";
import { useUIStore } from "../../stores/uiStore";
import { useSubjectStore } from "../../stores/subjectStore";

const mainNav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/subjects", label: "My Subjects", icon: BookOpen },
  { to: "/timetable", label: "Timetable", icon: CalendarClock },
  { to: "/assignments", label: "Assignments", icon: Briefcase },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/portfolio", label: "Academic Portfolio", icon: GraduationCap },
  { to: "/resources", label: "Resources", icon: FolderOpen },
  { to: "/goals", label: "Goals", icon: Target },
];

const bottomNav = [
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/data-management", label: "Data Management", icon: Database },
];

const iconMap: Record<string, LucideIcon> = { Calculator, Microscope, Landmark, BookOpen, FlaskConical, Briefcase, GraduationCap, Target };

function NavItem({ to, label, icon: Icon, collapsed }: { to: string; label: string; icon: LucideIcon; collapsed: boolean }) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
          isActive ? "bg-bg-muted text-text" : "text-text-muted hover:bg-bg-muted/70 hover:text-text",
          collapsed && "justify-center px-2",
        )
      }
      title={collapsed ? label : undefined}
    >
      <Icon size={18} className="shrink-0" />
      {!collapsed && <span className="truncate">{label}</span>}
    </NavLink>
  );
}

export function Sidebar({ onOpenSearch, onAddSubject }: { onOpenSearch: () => void; onAddSubject: () => void }) {
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggle = useUIStore((s) => s.toggleSidebar);
  const subjects = useSubjectStore((s) => s.subjects);
  const loading = useSubjectStore((s) => s.loading);
  const initialized = useSubjectStore((s) => s.initialized);

  return (
    <aside className={cn("flex h-full shrink-0 flex-col border-r border-border bg-bg-subtle transition-[width] duration-200", collapsed ? "w-16" : "w-64")}>
      <div className={cn("flex items-center gap-2 border-b border-border px-3 py-3", collapsed ? "justify-center" : "justify-between")}>
        <div className={cn("flex items-center gap-2 overflow-hidden", collapsed && "justify-center")}>
          <img src={logo} alt="ScholarOS" className="h-8 w-8 rounded-md object-contain dark:brightness-110 dark:contrast-110" />
          {!collapsed && <span className="truncate text-sm font-semibold tracking-tight text-text">ScholarOS</span>}
        </div>
        {!collapsed && (
          <button onClick={toggle} className="rounded-md p-1.5 text-text-muted hover:bg-bg-muted hover:text-text" aria-label="Collapse sidebar">
            <PanelLeftClose size={16} />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="px-2 pt-2">
          <button onClick={toggle} className="flex w-full items-center justify-center rounded-md p-2 text-text-muted hover:bg-bg-muted hover:text-text" aria-label="Expand sidebar">
            <PanelLeftOpen size={18} />
          </button>
        </div>
      )}

      <div className="px-2 pt-3">
        <button
          onClick={onOpenSearch}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-md border border-border bg-surface px-2.5 py-2 text-sm text-text-muted hover:bg-surface-hover hover:text-text",
            collapsed && "justify-center px-2",
          )}
          title={collapsed ? "Search" : undefined}
        >
          <Search size={16} className="shrink-0" />
          {!collapsed && <span>Search...</span>}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3">
        <div className="space-y-0.5">
          {mainNav.map((item) => <NavItem key={item.to} {...item} collapsed={collapsed} />)}
        </div>

        <div className="mt-6">
          {!collapsed && (
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-xs font-medium uppercase tracking-wider text-text-faint">Subjects</span>
              <button className="rounded p-1 text-text-faint hover:bg-bg-muted hover:text-text" aria-label="Add subject" title="Add subject" onClick={onAddSubject}>
                <Plus size={14} />
              </button>
            </div>
          )}
          <div className="space-y-0.5">
            {subjects.map((subject) => {
              const Icon = iconMap[subject.icon] ?? BookOpen;
              return (
                <NavLink
                  key={subject.id}
                  to={`/subjects/${subject.id}`}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
                      isActive ? "bg-bg-muted text-text" : "text-text-muted hover:bg-bg-muted/70 hover:text-text",
                      collapsed && "justify-center px-2",
                    )
                  }
                  title={collapsed ? subject.name : undefined}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded" style={{ color: subject.color, backgroundColor: `color-mix(in srgb, ${subject.color} 14%, transparent)` }}>
                    <Icon size={13} />
                  </span>
                  {!collapsed && <span className="truncate">{subject.name}</span>}
                </NavLink>
              );
            })}
            {!loading && initialized && subjects.length === 0 && !collapsed && (
              <p className="px-2 py-2 text-xs text-text-faint">No subjects yet. Add your first subject.</p>
            )}
          </div>
        </div>
      </nav>

      <div className="border-t border-border px-2 py-3 space-y-0.5">
        {bottomNav.map((item) => <NavItem key={item.to} {...item} collapsed={collapsed} />)}
      </div>
    </aside>
  );
}

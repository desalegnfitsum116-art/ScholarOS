import { useMemo } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, BookOpen, CalendarDays, CalendarClock, Briefcase, FolderOpen,
  Target, Settings, Database, PanelLeftClose, PanelLeftOpen, GraduationCap,
  Plus, Search, Star, ChevronDown, ChevronRight, Folder,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import logo from "../../assets/scholaros-light-logo.png";
import { cn } from "../../lib/utils";
import { subjectColorVar } from "../../lib/subjects";
import { useUIStore } from "../../stores/uiStore";
import { useSubjectStore } from "../../stores/subjectStore";
import { SubjectAvatar } from "../ui/SubjectAvatar";
import { useCollapsedGroups } from "../../lib/subjectGroups";
import type { Subject } from "../../types/database";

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

function NavItem({ to, label, icon: Icon, collapsed }: { to: string; label: string; icon: LucideIcon; collapsed: boolean }) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
          isActive ? "bg-primary-soft font-medium text-primary" : "text-text-muted hover:bg-bg-muted/70 hover:text-text",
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

function SubjectNavLink({ subject, collapsed, showStar = false }: { subject: Subject; collapsed: boolean; showStar?: boolean }) {
  return (
    <NavLink
      to={`/subjects/${subject.id}`}
      style={subjectColorVar(subject.color)}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
          isActive ? "subject-tint font-medium" : "text-text-muted hover:bg-bg-muted/70 hover:text-text",
          collapsed && "justify-center px-2",
        )
      }
      title={collapsed ? subject.name : undefined}
    >
      <SubjectAvatar icon={subject.icon} color={subject.color} size="sm" />
      {!collapsed && (
        <>
          <span className="truncate">{subject.name}</span>
          {showStar && subject.isFavorite && <Star size={12} className="ml-auto shrink-0 fill-current text-warning" aria-label="Favorite" />}
        </>
      )}
    </NavLink>
  );
}

export function Sidebar({ onOpenSearch, onAddSubject }: { onOpenSearch: () => void; onAddSubject: () => void }) {
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggle = useUIStore((s) => s.toggleSidebar);
  const subjects = useSubjectStore((s) => s.subjects);
  const groups = useSubjectStore((s) => s.groups);
  const loading = useSubjectStore((s) => s.loading);
  const initialized = useSubjectStore((s) => s.initialized);
  const { collapsedGroups, toggleGroup } = useCollapsedGroups();

  const favorites = useMemo(() => subjects.filter((subject) => subject.isFavorite), [subjects]);
  const groupedSubjects = useMemo(() => {
    const map = new Map<string, Subject[]>();
    for (const group of groups) map.set(group.id, []);
    for (const subject of subjects) {
      if (subject.groupId && map.has(subject.groupId)) {
        map.get(subject.groupId)!.push(subject);
      }
    }
    return map;
  }, [groups, subjects]);
  const ungrouped = useMemo(
    () => subjects.filter((subject) => !subject.groupId || !groups.some((group) => group.id === subject.groupId)),
    [subjects, groups],
  );
  const hasGroups = groups.length > 0;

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

          {favorites.length > 0 && (
            <div className="mb-3">
              {!collapsed && (
                <p className="mb-1 flex items-center gap-1.5 px-2 text-[11px] font-medium uppercase tracking-wider text-text-faint">
                  <Star size={11} className="fill-current text-warning" /> Favorites
                </p>
              )}
              <div className="space-y-0.5">
                {favorites.map((subject) => (
                  <SubjectNavLink key={`favorite-${subject.id}`} subject={subject} collapsed={collapsed} />
                ))}
              </div>
            </div>
          )}

          {collapsed ? (
            <div className="space-y-0.5">
              {subjects.map((subject) => <SubjectNavLink key={subject.id} subject={subject} collapsed />)}
            </div>
          ) : hasGroups ? (
            <div className="space-y-2">
              {groups.map((group) => {
                const members = groupedSubjects.get(group.id) ?? [];
                const isCollapsed = collapsedGroups.has(group.id);
                return (
                  <div key={group.id}>
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs font-medium text-text-muted hover:bg-bg-muted/60 hover:text-text"
                      aria-expanded={!isCollapsed}
                      title={isCollapsed ? `Expand ${group.name}` : `Collapse ${group.name}`}
                    >
                      {isCollapsed ? <ChevronRight size={13} className="shrink-0" /> : <ChevronDown size={13} className="shrink-0" />}
                      <Folder size={13} className="shrink-0 text-text-faint" />
                      <span className="truncate">{group.name}</span>
                      <span className="ml-auto shrink-0 text-[10px] text-text-faint">{members.length}</span>
                    </button>
                    {!isCollapsed && (
                      <div className="mt-0.5 space-y-0.5 pl-1">
                        {members.length === 0 ? (
                          <p className="px-2 py-1 text-[11px] text-text-faint">No subjects in this group.</p>
                        ) : (
                          members.map((subject) => (
                            <SubjectNavLink key={subject.id} subject={subject} collapsed={false} showStar />
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              <div>
                {ungrouped.length > 0 && (
                  <p className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-text-faint">Ungrouped</p>
                )}
                <div className="space-y-0.5">
                  {ungrouped.map((subject) => <SubjectNavLink key={subject.id} subject={subject} collapsed={false} showStar />)}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-0.5">
              {subjects.map((subject) => <SubjectNavLink key={subject.id} subject={subject} collapsed={false} showStar />)}
            </div>
          )}

          {!loading && initialized && subjects.length === 0 && !collapsed && (
            <p className="px-2 py-2 text-xs text-text-faint">No subjects yet. Add your first subject.</p>
          )}
        </div>
      </nav>

      <div className="border-t border-border px-2 py-3 space-y-0.5">
        {bottomNav.map((item) => <NavItem key={item.to} {...item} collapsed={collapsed} />)}
      </div>
    </aside>
  );
}

import { Moon, Sun, Monitor, Info } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { useUIStore } from "../../stores/uiStore";
import { cn } from "../../lib/utils";
import type { ThemeMode } from "../../types";
import { UpdatesSection } from "./UpdatesSection";

const themes: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function SettingsPage() {
  const { theme, setTheme, displayName, setDisplayName } = useUIStore();

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Settings" description="Customize your ScholarOS experience. Preferences are stored locally on this device." />
      <div className="max-w-3xl space-y-6">
        <Card>
          <CardHeader><CardTitle>Appearance</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-text-muted">Choose how ScholarOS looks.</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {themes.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => setTheme(value)}
                  className={cn("flex items-center gap-2 rounded-md border px-3 py-2 text-sm", theme === value ? "border-primary bg-primary-soft text-primary" : "border-border text-text-muted hover:bg-surface-hover hover:text-text")}
                >
                  <Icon size={16} /> {label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <label className="block text-sm font-medium text-text" htmlFor="displayName">Display name</label>
            <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your name" className="max-w-sm" />
            <p className="text-xs text-text-muted">Used for the dashboard greeting. Stored locally in app preferences.</p>
          </CardContent>
        </Card>

        <UpdatesSection />

        <Card>
          <CardHeader><CardTitle>Local-first data</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm text-text-muted">
            <p>ScholarOS stores your academic records in a local SQLite database and keeps uploaded attachments in an app-managed attachments folder on this device.</p>
            <p>Use <span className="font-medium text-text">Data Management</span> for backups, restore, export/import, and integrity checks.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>About</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm text-text-muted">
            <div className="flex items-start gap-2"><Info size={16} className="mt-0.5 shrink-0" /><div><p className="font-medium text-text">ScholarOS</p><p>Local-first, open-source desktop academic productivity app. Version 0.1.0.</p><p className="mt-1">No telemetry. No cloud backend. No embedded private API keys.</p></div></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

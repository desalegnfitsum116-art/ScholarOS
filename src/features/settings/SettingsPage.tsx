import { Moon, Sun, Monitor, Info } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { ColorSwatchPicker } from "../../components/ui/ColorSwatchPicker";
import { Field } from "../../components/ui/Field";
import { Input } from "../../components/ui/Input";
import { useUIStore } from "../../stores/uiStore";
import { cn } from "../../lib/utils";
import { ACCENT_OPTIONS, isAccent } from "../../lib/accents";
import type { ThemeMode } from "../../types";
import { UpdatesSection } from "./UpdatesSection";

const themes: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

const shortcuts: { label: string; keys: string[] }[] = [
  { label: "Open global search", keys: ["Ctrl", "K"] },
  { label: "New note while viewing a subject's Notes tab", keys: ["Ctrl", "N"] },
  { label: "Create a new subject", keys: ["Ctrl", "Shift", "N"] },
  { label: "Open settings", keys: ["Ctrl", ","] },
];

export function SettingsPage() {
  const { theme, setTheme, accent, setAccent, displayName, setDisplayName } = useUIStore();

  return (
    <div className="p-6 lg:p-8">
      <PageHeader title="Settings" description="Customize your ScholarOS experience. Preferences are stored locally on this device." />
      <div className="max-w-3xl space-y-6">
        <Card>
          <CardHeader><CardTitle>Appearance</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <p className="text-sm font-medium text-text">Theme</p>
              <p className="text-sm text-text-muted">Choose how ScholarOS looks.</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {themes.map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={theme === value}
                    onClick={() => setTheme(value)}
                    className={cn(
                      "flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                      theme === value ? "border-primary bg-primary-soft text-primary" : "border-border text-text-muted hover:bg-surface-hover hover:text-text",
                    )}
                  >
                    <Icon size={16} /> {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <p className="mb-1 text-sm font-medium text-text">Accent colour</p>
              <p className="mb-3 text-sm text-text-muted">Used for primary actions, links, focus rings, and selected states.</p>
              <ColorSwatchPicker
                label="Accent colour"
                value={ACCENT_OPTIONS.find((option) => option.value === accent)?.color ?? ACCENT_OPTIONS[0].color}
                options={ACCENT_OPTIONS.map((option) => ({ value: option.value, label: option.label, color: option.color }))}
                showLabels
                onChange={(value) => { if (isAccent(value)) setAccent(value); }}
              />
            </div>

            <div className="rounded-lg border border-border bg-bg-subtle/40 p-3">
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-text-faint">Preview</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" size="sm">Primary action</Button>
                <Badge tone="primary">Accent badge</Badge>
                <span className="text-sm font-medium text-primary">Accent text</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Field label="Display name" htmlFor="displayName" hint="Used for the dashboard greeting. Stored locally in app preferences." className="max-w-sm">
              <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your name" />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Keyboard shortcuts</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-text-muted">Shortcuts work anywhere outside a text field so they never interrupt typing. On macOS, use ⌘ instead of Ctrl.</p>
            <div className="divide-y divide-border overflow-hidden rounded-md border border-border">
              {shortcuts.map((shortcut) => (
                <div key={shortcut.label} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="text-sm text-text">{shortcut.label}</span>
                  <span className="flex items-center gap-1">
                    {shortcut.keys.map((key) => (
                      <kbd key={key} className="rounded border border-border bg-bg-subtle px-1.5 py-0.5 font-mono text-[11px] text-text-muted">{key}</kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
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
            <div className="flex items-start gap-2"><Info size={16} className="mt-0.5 shrink-0" /><div><p className="font-medium text-text">ScholarOS</p><p>Local-first, open-source desktop academic productivity app. Version 1.1.0 — The Personalization Update.</p><p className="mt-1">No telemetry. No cloud backend. No embedded private API keys.</p></div></div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

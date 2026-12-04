import { Outlet } from "react-router-dom";
import { useState } from "react";
import { Search } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { ThemeSync } from "./ThemeSync";
import { Modal } from "../ui/Modal";
import { Input } from "../ui/Input";
import { EmptyState } from "../ui/EmptyState";

export function AppShell() {
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg text-text">
      <ThemeSync />
      <Sidebar onOpenSearch={() => setSearchOpen(true)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Search"
        description="Global search will index your academic records locally."
        wide
      >
        <div className="space-y-4">
          <Input placeholder="Search subjects, notes, assignments..." aria-label="Search" autoFocus />
          <EmptyState
            icon={Search}
            title="Global search coming in Phase 6"
            description="This foundation modal is in place. Local search across subjects, notes, assignments, resources, and more will be implemented in Phase 6."
          />
        </div>
      </Modal>
    </div>
  );
}

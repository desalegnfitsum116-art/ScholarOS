import type { LucideIcon } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { EmptyState } from "../../components/ui/EmptyState";

interface Props {
  title: string;
  description: string;
  icon: LucideIcon;
  planned: string;
}

export function PlaceholderPage({ title, description, icon, planned }: Props) {
  return (
    <div className="p-6 lg:p-8">
      <PageHeader title={title} description={description} />
      <EmptyState icon={icon} title={`${title} is planned`} description={planned} />
    </div>
  );
}

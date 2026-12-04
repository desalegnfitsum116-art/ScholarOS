import { BookOpen, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { DEMO_SUBJECTS } from "../../data/demo";

export function SubjectsPage() {
  const navigate = useNavigate();
  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="My Subjects"
        description="Organize your academic life by subject. Demo subjects are shown until database-backed subject management is implemented in Phase 3."
        actions={<Button variant="primary" disabled title="Subject creation will be implemented in Phase 3"><Plus size={16} /> Add subject</Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {DEMO_SUBJECTS.map((subject) => (
          <Card key={subject.id} className="overflow-hidden">
            <CardContent className="p-0">
              <button onClick={() => navigate(`/subjects/${subject.id}`)} className="w-full p-5 text-left hover:bg-surface-hover transition-colors">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ color: subject.color, backgroundColor: `color-mix(in srgb, ${subject.color} 14%, transparent)` }}>
                      <BookOpen size={18} />
                    </span>
                    <div>
                      <p className="font-medium text-text">{subject.name}</p>
                      <p className="text-sm text-text-muted">{subject.teacher}</p>
                    </div>
                  </div>
                  {subject.upcomingAssessments > 0 && <Badge tone="warning">{subject.upcomingAssessments} upcoming</Badge>}
                </div>
                <p className="mt-4 text-sm text-text-muted">{subject.recentActivity}</p>
              </button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

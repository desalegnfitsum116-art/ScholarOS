import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { SubjectsPage } from "./features/subjects/SubjectsPage";
import { SubjectWorkspacePage } from "./features/subjects/SubjectWorkspacePage";
import { TimetablePage } from "./features/timetable/TimetablePage";
import { AssignmentsPage } from "./features/assignments/AssignmentsPage";
import { CalendarPage } from "./features/calendar/CalendarPage";
import { PortfolioPage } from "./features/portfolio/PortfolioPage";
import { ResourcesPage } from "./features/resources/ResourcesPage";
import { GoalsPage } from "./features/goals/GoalsPage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { DataManagementPage } from "./features/data-management/DataManagementPage";

function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/subjects" element={<SubjectsPage />} />
          <Route path="/subjects/:id" element={<SubjectWorkspacePage />} />
          <Route path="/timetable" element={<TimetablePage />} />
          <Route path="/assignments" element={<AssignmentsPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/portfolio" element={<PortfolioPage />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/data-management" element={<DataManagementPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default App;

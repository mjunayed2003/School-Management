export interface DashboardNotice {
  id: string;
  title: string;
  publishedAt?: string;
  createdAt?: string;
}

export interface DashboardAssignedSection {
  id: string;
  name: string;
  levelId: string;
  levelName: string;
  levelNameBn: string;
  classTeacherName?: string | null;
}

export interface DashboardKpis {
  totalStudents: number;
  totalStaff: number;
  activeAdmissions: number;
  totalExams: number;
  branchesCount: number;
  assignedClassesCount: number;
  assignedSectionsCount: number;
  assignedSections: DashboardAssignedSection[];
  activeYearName: string | null;
  recentNotices: DashboardNotice[];
  loaded: boolean;
}

export interface DashboardInitialData {
  hydratedFromServer: boolean;
  kpis: DashboardKpis;
}

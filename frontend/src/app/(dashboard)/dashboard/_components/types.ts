export interface DashboardNotice {
  id: string;
  title: string;
  publishedAt?: string;
  createdAt?: string;
}

export interface DashboardKpis {
  totalStudents: number;
  totalStaff: number;
  activeAdmissions: number;
  totalExams: number;
  branchesCount: number;
  activeYearName: string | null;
  recentNotices: DashboardNotice[];
  loaded: boolean;
}

export interface DashboardInitialData {
  hydratedFromServer: boolean;
  kpis: DashboardKpis;
}

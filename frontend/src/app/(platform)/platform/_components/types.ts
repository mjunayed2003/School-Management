export interface LiveApplicationItem {
  id: string;
  nameBn: string;
  nameEn: string;
  institutionType: string;
  district: string;
  studentCountEstimate?: number;
  contactName?: string;
  contactRole?: string;
  preferredPlan?: string;
  status: 'PENDING' | 'CONTACTED' | 'APPROVED' | 'REJECTED' | 'SPAM';
  createdAt: string;
}

export interface DisplayApplicationRow {
  no: string;
  date: string;
  name: string;
  type: string;
  district: string;
  status: string;
  statusColor: string;
}

export interface PlatformOverviewInitialData {
  hydratedFromServer: boolean;
  totalInstitutionsCount: number | null;
  totalApplicationsCount: number | null;
  recentApplications: DisplayApplicationRow[] | null;
}

export function mapApplicationsToDisplayRows(
  items: LiveApplicationItem[],
): DisplayApplicationRow[] {
  return items.map((app, index) => {
    let statusLabel = 'Pending';
    let statusColor = 'bg-amber-50 text-amber-600 border-amber-200';

    if (app.status === 'APPROVED') {
      statusLabel = 'Approved';
      statusColor = 'bg-emerald-50 text-emerald-600 border-emerald-200';
    } else if (app.status === 'CONTACTED') {
      statusLabel = 'Contacted';
      statusColor = 'bg-blue-50 text-blue-600 border-blue-200';
    } else if (app.status === 'REJECTED') {
      statusLabel = 'Rejected';
      statusColor = 'bg-rose-50 text-rose-600 border-rose-200';
    } else if (app.status === 'SPAM') {
      statusLabel = 'Spam';
      statusColor = 'bg-slate-100 text-slate-600 border-slate-200';
    }

    const formattedDate = new Date(app.createdAt).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Dhaka',
    });

    return {
      no: String(index + 1),
      date: formattedDate,
      name: app.nameBn || app.nameEn,
      type: app.institutionType,
      district: app.district || 'ঢাকা',
      status: statusLabel,
      statusColor,
    };
  });
}

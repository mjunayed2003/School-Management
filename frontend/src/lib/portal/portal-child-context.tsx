'use client';

import React, { createContext, useContext, useState, useMemo } from 'react';
import { useAuth } from '../auth/auth-context';

export interface PortalChild {
  id: string;
  studentId: string;
  nameBn: string;
  nameEn: string;
  level: string;
  section: string;
  roll: number;
  attendancePercentage: number;
  unpaidFeesPoisha: number;
  latestGpa: number;
  latestGrade: string;
  guardianNameBn: string;
  guardianPhoneMasked: string;
}

const DEFAULT_CHILDREN: PortalChild[] = [
  {
    id: 'child-1',
    studentId: 'ST-2026-001',
    nameBn: 'আব্দুর রহমান',
    nameEn: 'Abdur Rahman',
    level: 'দশম শ্রেণি (Class 10)',
    section: 'ক (পদ্মা)',
    roll: 1,
    attendancePercentage: 94.5,
    unpaidFeesPoisha: 160000, // ৳ 1,600.00
    latestGpa: 4.85,
    latestGrade: 'A',
    guardianNameBn: 'মোঃ রফিকুল ইসলাম',
    guardianPhoneMasked: '017****5678',
  },
  {
    id: 'child-2',
    studentId: 'ST-2026-042',
    nameBn: 'আয়েশা খাতুন',
    nameEn: 'Ayesha Khatun',
    level: 'ষষ্ঠ শ্রেণি (Class 6)',
    section: 'খ (মেঘনা)',
    roll: 7,
    attendancePercentage: 98.2,
    unpaidFeesPoisha: 0, // ৳ 0.00 (All cleared)
    latestGpa: 5.0,
    latestGrade: 'A+',
    guardianNameBn: 'মোঃ রফিকুল ইসলাম',
    guardianPhoneMasked: '017****5678',
  },
];

interface PortalChildContextValue {
  childrenList: PortalChild[];
  activeChild: PortalChild | null;
  setActiveChildId: (childId: string) => void;
  isGuardian: boolean;
}

const PortalChildContext = createContext<PortalChildContextValue | null>(null);

export function PortalChildProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const isGuardian = user?.role === 'GUARDIAN' || !user || user.role !== 'STUDENT';

  // If student role, scope to single child matching the student
  const childrenList = useMemo(() => {
    if (user?.role === 'STUDENT') {
      return [DEFAULT_CHILDREN[0]!];
    }
    return DEFAULT_CHILDREN;
  }, [user]);

  const [activeChildId, setActiveChildId] = useState<string>(DEFAULT_CHILDREN[0]!.id);

  // Fallback to first child if current active is not in allowed list
  const activeChild = useMemo(() => {
    return childrenList.find((c) => c.id === activeChildId) || childrenList[0] || null;
  }, [childrenList, activeChildId]);

  return (
    <PortalChildContext.Provider
      value={{
        childrenList,
        activeChild,
        setActiveChildId,
        isGuardian,
      }}
    >
      {children}
    </PortalChildContext.Provider>
  );
}

export function usePortalChild(): PortalChildContextValue {
  const context = useContext(PortalChildContext);
  if (!context) {
    throw new Error('usePortalChild must be used within a PortalChildProvider');
  }
  return context;
}

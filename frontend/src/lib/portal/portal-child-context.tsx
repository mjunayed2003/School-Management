'use client';

import React, { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import { apiClient } from '../api-client';
import { useAuth } from '../auth/auth-context';

export interface PortalChild {
  id: string;
  studentId: string;
  nameBn: string;
  nameEn: string;
  level: string;
  levelId?: string | null;
  section: string;
  sectionId?: string | null;
  roll: number | string;
  attendancePercentage: number;
  unpaidFeesPoisha: number;
  latestGpa: number;
  latestGrade: string;
  guardianNameBn: string;
  guardianPhoneMasked: string;
}

interface RawStudentRecord {
  id: string;
  studentCode?: string;
  nameBn?: string;
  nameEn?: string;
  currentLevelId?: string | null;
  currentSectionId?: string | null;
  currentRollNumber?: string | null;
  attendancePercentage?: number;
  unpaidFeesPoisha?: number;
  latestGpa?: number;
  latestGrade?: string;
  guardians?: Array<{
    nameBn?: string | null;
    nameEn?: string;
    phone?: string;
  }>;
}

interface PortalChildContextValue {
  childrenList: PortalChild[];
  activeChild: PortalChild | null;
  setActiveChildId: (childId: string) => void;
  isGuardian: boolean;
  isLoading: boolean;
  refreshChildren: () => Promise<void>;
}

const PortalChildContext = createContext<PortalChildContextValue | null>(null);

export function PortalChildProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const isGuardian = user?.role === 'GUARDIAN' || !user || user.role !== 'STUDENT';

  const [childrenList, setChildrenList] = useState<PortalChild[]>([]);
  const [activeChildId, setActiveChildId] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadChildren = useCallback(async () => {
    if (!user) {
      setChildrenList([]);
      setActiveChildId('');
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const [studentsRes, levelsRes, sectionsRes] = await Promise.all([
        apiClient
          .get<{ data?: RawStudentRecord[] } | RawStudentRecord[]>('/api/v1/students?limit=50')
          .catch(() => null),
        apiClient
          .get<Array<{ id: string; name: string; nameBn?: string | null }>>(
            '/api/v1/academic-structure/levels',
          )
          .catch(() => []),
        apiClient
          .get<Array<{ id: string; name: string }>>('/api/v1/academic-structure/sections')
          .catch(() => []),
      ]);

      const rawStudents: RawStudentRecord[] = Array.isArray(studentsRes)
        ? studentsRes
        : Array.isArray(studentsRes?.data)
          ? studentsRes.data
          : [];
      const levels = Array.isArray(levelsRes) ? levelsRes : [];
      const sections = Array.isArray(sectionsRes) ? sectionsRes : [];

      const mapped: PortalChild[] = rawStudents.map((s) => {
        const lvl = levels.find((l) => l.id === s.currentLevelId);
        const sec = sections.find((sc) => sc.id === s.currentSectionId);
        const primaryGuardian = s.guardians?.[0];
        const parsedRoll = Number(s.currentRollNumber);
        return {
          id: s.id,
          studentId: s.studentCode || s.id.slice(0, 8),
          nameBn: s.nameBn || s.nameEn || 'শিক্ষার্থী',
          nameEn: s.nameEn || s.nameBn || 'Student',
          level: lvl?.nameBn || lvl?.name || 'অনির্ধারিত',
          levelId: s.currentLevelId ?? null,
          section: sec?.name || 'অনির্ধারিত',
          sectionId: s.currentSectionId ?? null,
          roll:
            Number.isFinite(parsedRoll) && parsedRoll > 0 ? parsedRoll : s.currentRollNumber || '-',
          attendancePercentage:
            typeof s.attendancePercentage === 'number' ? s.attendancePercentage : 0,
          unpaidFeesPoisha: typeof s.unpaidFeesPoisha === 'number' ? s.unpaidFeesPoisha : 0,
          latestGpa: typeof s.latestGpa === 'number' ? s.latestGpa : 0,
          latestGrade: s.latestGrade || '-',
          guardianNameBn: primaryGuardian?.nameBn || primaryGuardian?.nameEn || '',
          guardianPhoneMasked: primaryGuardian?.phone || '',
        };
      });

      const scoped = user?.role === 'STUDENT' ? mapped.slice(0, 1) : mapped;
      setChildrenList(scoped);
      setActiveChildId((prev) =>
        scoped.some((c) => c.id === prev) ? prev : (scoped[0]?.id ?? ''),
      );
    } finally {
      setIsLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    void loadChildren();
  }, [loadChildren]);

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
        isLoading,
        refreshChildren: loadChildren,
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

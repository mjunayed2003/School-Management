'use client';

import React from 'react';
import { ClassicAcademicTemplate } from '@/components/public/templates/ClassicAcademicTemplate';
import { MadrasaHeritageTemplate } from '@/components/public/templates/MadrasaHeritageTemplate';
import { ModernCampusTemplate } from '@/components/public/templates/ModernCampusTemplate';
import { TechPolytechnicTemplate } from '@/components/public/templates/TechPolytechnicTemplate';
import { VibrantKgTemplate } from '@/components/public/templates/VibrantKgTemplate';
import type { TemplateRenderContext } from '@/components/public/templates/template-helpers';
import { useAuth } from '@/lib/auth/auth-context';
import { resolveCmsSiteConfig, type CmsSiteConfig, type CmsTemplateKey } from '@/lib/cms-templates';
import { useI18n } from '@/lib/i18n/i18n-context';
import type { TenantPublicHomeData } from '@/lib/tenant-public-server';

export interface TenantHomeProps {
  data?: TenantPublicHomeData | undefined;
  /** Optional override used by Principal's live template preview modal */
  previewTemplateKey?: CmsTemplateKey | undefined;
  overrideSiteConfig?: Partial<CmsSiteConfig> | undefined;
  isPreview?: boolean | undefined;
}

export function TenantHome({
  data,
  previewTemplateKey,
  overrideSiteConfig,
  isPreview = false,
}: TenantHomeProps) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const isBn = locale === 'bn';

  const site = data?.site;
  const mergedConfig = resolveCmsSiteConfig(
    overrideSiteConfig ? { ...site?.siteConfig, ...overrideSiteConfig } : site?.siteConfig,
    previewTemplateKey,
  );

  const dashboardHref =
    user?.role === 'SUPER_ADMIN'
      ? '/platform'
      : user?.role === 'STUDENT' || user?.role === 'GUARDIAN'
        ? '/portal'
        : '/dashboard';

  const ctx: TemplateRenderContext = {
    site,
    config: mergedConfig,
    notices: data?.notices ?? [],
    news: data?.news ?? [],
    galleryPhotos: data?.galleryPhotos ?? [],
    staffCount: data?.staffCount ?? 0,
    isBn,
    isAuthenticated: Boolean(user),
    dashboardHref,
    isPreview,
  };

  switch (mergedConfig.templateKey) {
    case 'classic-academic':
      return <ClassicAcademicTemplate {...ctx} />;
    case 'madrasa-heritage':
      return <MadrasaHeritageTemplate {...ctx} />;
    case 'vibrant-kg':
      return <VibrantKgTemplate {...ctx} />;
    case 'tech-polytechnic':
      return <TechPolytechnicTemplate {...ctx} />;
    case 'modern-campus':
    default:
      return <ModernCampusTemplate {...ctx} />;
  }
}

export interface PublicSubscriptionPlan {
  tier: string;
  code: string;
  name: string;
  nameBn: string;
  description: string | null;
  perStudentMonthlyPoisha: number;
  minimumMonthlyFeePoisha: number;
  annualDiscountBasisPoints: number;
  oneTimeSetupFeePoisha: number;
  trialPeriodDays: number;
  includedModules: string[];
  notes: {
    sms: string;
    hardware: string;
  };
}

export type MarketingLocale = 'bn' | 'en';

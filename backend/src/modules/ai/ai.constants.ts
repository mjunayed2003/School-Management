export const AI_PERMISSIONS = {
  AI_USE: 'ai.use',
  AI_REVIEW: 'ai.review',
  AI_ADMIN: 'ai.admin',
  INSIGHTS_READ: 'insights.read',
} as const;

export type AiPermission = (typeof AI_PERMISSIONS)[keyof typeof AI_PERMISSIONS];

export const AI_MODELS = {
  ANTHROPIC_CLAUDE_3_5_SONNET: 'claude-3-5-sonnet-20241022',
  ANTHROPIC_CLAUDE_3_5_HAIKU: 'claude-3-5-haiku-20241022',
  FAKE_MODEL: 'fake-deterministic-model-v1',
} as const;

// Token pricing in USD cents per 1,000 tokens
// Claude 3.5 Sonnet: $3.00 / MTok prompt (0.3c / 1k), $15.00 / MTok completion (1.5c / 1k)
export const TOKEN_COST_USD_CENTS = {
  [AI_MODELS.ANTHROPIC_CLAUDE_3_5_SONNET]: {
    promptPer1k: 0.3,
    completionPer1k: 1.5,
  },
  [AI_MODELS.ANTHROPIC_CLAUDE_3_5_HAIKU]: {
    promptPer1k: 0.08,
    completionPer1k: 0.4,
  },
  [AI_MODELS.FAKE_MODEL]: {
    promptPer1k: 0.0,
    completionPer1k: 0.0,
  },
};

export const AI_LIMITS = {
  DEFAULT_MONTHLY_COST_CAP_USD_CENTS: 5000, // $50.00
  DEFAULT_RATE_LIMIT_PER_MINUTE: 20,
  DEFAULT_PER_USER_RATE_LIMIT_PER_MINUTE: 10,
  MAX_QUESTIONS_PER_REQUEST: 20,
  AI_GATEWAY_TIMEOUT_MS: 30000, // 30s
  MAX_PII_SCAN_LENGTH: 50000,
};

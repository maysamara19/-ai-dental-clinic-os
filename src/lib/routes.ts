export const PUBLIC_ROUTES = {
  login: '/login',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  twoFactor: '/2fa',
  unauthorized: '/unauthorized',
} as const;

export const CLINIC_ROUTES = {
  dashboard: '/dashboard',
  patients: '/patients',
  appointments: '/appointments',
  calendar: '/calendar',
  clinicalRecords: '/clinical-records',
  treatmentPlans: '/treatment-plans',
  odontogram: '/odontogram',
  prescriptions: '/prescriptions',
  finance: '/finance',
  invoices: '/invoices',
  payments: '/payments',
  expenses: '/expenses',
  cashRegister: '/cash-register',
  inventory: '/inventory',
  documents: '/documents',
  inbox: '/inbox',
  knowledgeBase: '/knowledge-base',
  automations: '/automations',
  notifications: '/notifications',
  reports: '/reports',
  settings: '/settings',
  team: '/team',
  billing: '/billing',
} as const;

export const PLATFORM_ROUTES = {
  overview: '/platform',
  clinics: '/platform/clinics',
  users: '/platform/users',
  plans: '/platform/plans',
  billing: '/platform/billing',
  usage: '/platform/usage',
  auditLogs: '/platform/audit-logs',
  support: '/platform/support',
} as const;

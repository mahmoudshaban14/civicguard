import type { Language } from '@/lib/LanguageContext';

export function rtlLayout(lang: Language) {
  const isRTL = lang === 'ar';
  return {
    isRTL,
    flexDirection: (isRTL ? 'row-reverse' : 'row') as 'row' | 'row-reverse',
    textAlign: (isRTL ? 'right' : 'left') as 'left' | 'right',
    alignStart: (isRTL ? 'flex-end' : 'flex-start') as 'flex-start' | 'flex-end',
    alignEnd: (isRTL ? 'flex-start' : 'flex-end') as 'flex-start' | 'flex-end',
    flipIcon: isRTL ? { transform: [{ scaleX: -1 }] } : undefined,
  };
}

const STATUS_LABELS_AR: Record<string, string> = {
  Reported: 'تم الإبلاغ',
  Assigned: 'تم التعيين',
  'In Progress': 'قيد التنفيذ',
  Resolved: 'تم الحل',
};

const SEVERITY_LABELS_AR: Record<string, string> = {
  Critical: 'حرج',
  High: 'مرتفع',
  Medium: 'متوسط',
  Low: 'منخفض',
  'Requires Review': 'يتطلب مراجعة',
};

export function localizeStatus(status: string, lang: Language): string {
  if (lang === 'ar') return STATUS_LABELS_AR[status] ?? status;
  return status;
}

export function localizeSeverity(severity: string, lang: Language): string {
  if (lang === 'ar') return SEVERITY_LABELS_AR[severity] ?? severity;
  return severity;
}

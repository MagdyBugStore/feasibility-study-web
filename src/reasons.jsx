// Why a branch ends at a leaf: one badge per leaf, each with its own colour and icon.
const I = {
  labor: <><circle cx="12" cy="7" r="4" /><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" /></>,
  energy: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  rent: <><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M17 6l3 3M14 9l2 2" /></>,
  raw: <><path d="M12 3 3 8v8l9 5 9-5V8z" /><path d="m3 8 9 5 9-5M12 13v8" /></>,
  packaging: <><rect x="3" y="7" width="18" height="14" rx="1" /><path d="M3 7l3-4h12l3 4M10 7v5h4V7" /></>,
  service: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z" />,
  profit: <><path d="M3 17 9 11l4 4 8-8" /><path d="M15 7h6v6" /></>,
  linked: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  pending: <><circle cx="12" cy="12" r="9" strokeDasharray="3 3" /><path d="M12 7v5l3 2" /></>,
}

export const REASONS = {
  labor: { label: 'أجر عمالة', hint: 'شغل بشري' },
  energy: { label: 'طاقة / وقود', hint: 'كهرباء، سولار، غاز' },
  rent: { label: 'إيجار', hint: 'أرض أو معدات أو عربية' },
  raw: { label: 'خامة أولية', hint: 'مدخل بيتشترى زي ما هو' },
  packaging: { label: 'مستلزم تعبئة', hint: 'أكياس وكراتين' },
  service: { label: 'خدمة خارجية', hint: 'طبيب، تحاليل، مطبعة، وكالة' },
  profit: { label: 'هامش ربح', hint: 'ربح المصنع أو الموزع أو التاجر' },
  linked: { label: 'له تفصيل منفصل', hint: 'مربوط بمنتج ليه شجرة توزيع خاصة' },
  pending: { label: 'لسه محتاج تفصيل', hint: 'البند ده لسه ما اتقسمش' },
}
export const REASON_ORDER = Object.keys(REASONS)

export function ReasonIcon({ reason }) {
  return (
    <svg className="r-icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {I[reason] || I.pending}
    </svg>
  )
}

export function ReasonBadge({ reason, title }) {
  const r = REASONS[reason] ? reason : 'pending'
  return (
    <span className={`reason r-${r}`} title={title || REASONS[r].hint}>
      <ReasonIcon reason={r} />
      {REASONS[r].label}
    </span>
  )
}

// Where a branch ends: labor / energy / profit / scattered are real ends; linked and pending are not.
const I = {
  labor: <><circle cx="12" cy="7" r="4" /><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" /></>,
  energy: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  rent: <><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M17 6l3 3M14 9l2 2" /></>,
  scattered: <><circle cx="6" cy="7" r="1.5" /><circle cx="17" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="5" cy="18" r="1.5" /><circle cx="18" cy="17" r="1.5" /></>,
  profit: <><path d="M3 17 9 11l4 4 8-8" /><path d="M15 7h6v6" /></>,
  linked: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  pending: <><circle cx="12" cy="12" r="9" strokeDasharray="3 3" /><path d="M12 7v5l3 2" /></>,
}

export const REASONS = {
  labor: { label: 'أجر عمالة', hint: 'شغل بشري مباشر', end: true },
  energy: { label: 'طاقة', hint: 'كهرباء، سولار، غاز، وقود', end: true },
  profit: { label: 'هامش ربح', hint: 'ربح الطرف ده في مرحلته', end: true },
  rent: { label: 'إيجار', hint: 'استخدام أي معدة أو مكان، مستأجر أو مملوك (إهلاك)، وما بيتفصّلش أكتر', end: true },
  scattered: { label: 'مشتّت', hint: 'أقل من 1% من البند اللي فوقه', end: true },
  linked: { label: 'له تفصيل منفصل', hint: 'كمّل في شجرة المنتج ده', end: false },
  pending: { label: 'لسه محتاج تفصيل', hint: 'مش نهاية؛ البند ده لسه هيتقسم', end: false },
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

import Link from "next/link";

// The ‹ and › that step a calendar or chart to the previous or next period. Greyed out when
// there is nothing to step to.
export function StepLink({ enabled, href, label, arrow }: { enabled: boolean; href: string; label: string; arrow: string }) {
  return enabled ? (
    <Link href={href} className="cal-step" aria-label={label}>
      {arrow}
    </Link>
  ) : (
    <span className="cal-step" aria-hidden>
      {arrow}
    </span>
  );
}

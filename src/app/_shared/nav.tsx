import Link from "next/link";

const LINKS = [
  { href: "/", label: "Today" },
  { href: "/history", label: "History" },
  { href: "/scores", label: "Scores" },
  { href: "/settings", label: "Settings" },
] as const;

export function Nav({ current }: { current: (typeof LINKS)[number]["href"] }) {
  return (
    <nav className="nav" aria-label="Main">
      {LINKS.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={href === current ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

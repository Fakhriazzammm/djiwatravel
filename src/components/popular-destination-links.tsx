import { Link } from "@tanstack/react-router";

// Server-rendered internal links so crawlers reach the country pages that matter most.
const POPULAR = [
  ["jp", "Jepang"],
  ["kr", "Korea Selatan"],
  ["sg", "Singapura"],
  ["my", "Malaysia"],
  ["th", "Thailand"],
  ["cn", "Tiongkok"],
  ["sa", "Arab Saudi"],
  ["vn", "Vietnam"],
  ["hk", "Hong Kong"],
  ["tw", "Taiwan"],
  ["au", "Australia"],
  ["tr", "Turki"],
  ["us", "Amerika Serikat"],
] as const;

export function PopularDestinationLinks({ exclude }: { exclude?: string }) {
  return (
    <nav className="mt-3" aria-label="eSIM negara populer">
      <h2 className="text-xs font-bold text-muted-foreground">eSIM negara populer</h2>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {POPULAR.filter(([code]) => code !== exclude?.toLowerCase()).map(([code, name]) => (
          <li key={code}>
            <Link
              to="/destination/$code"
              params={{ code }}
              className="tap inline-flex min-h-9 items-center rounded-full bg-surface px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

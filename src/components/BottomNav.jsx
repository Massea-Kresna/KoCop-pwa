import { Link, useLocation } from "react-router-dom";
import { Cpu, Layers, PlaneTakeoff, User } from "lucide-react";

const NAV_ITEMS = [
  {
    to: "/",
    label: "Komponen",
    icon: Cpu,
    match: (p) => p === "/" || p.startsWith("/components"),
  },
  {
    to: "/airframes",
    label: "Airframe",
    icon: Layers,
    match: (p) => p.startsWith("/airframes"),
  },
  {
    to: "/flight-logs",
    label: "Log Terbang",
    icon: PlaneTakeoff,
    match: (p) => p.startsWith("/flight-logs"),
  },
  {
    to: "/profile",
    label: "Profil",
    icon: User,
    match: (p) => p.startsWith("/profile"),
  },
];

export default function BottomNav() {
  const { pathname } = useLocation();

  return (
    <nav className="bottom-nav" aria-label="Navigasi Utama">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.match(pathname);

        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? "page" : undefined}
            className={`bottom-nav__item ${active ? "active" : ""}`}
          >
            <Icon size={20} strokeWidth={active ? 2.25 : 1.75} />
            <span className="bottom-nav__label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
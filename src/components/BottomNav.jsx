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
    <nav className="bottom-nav" aria-label="Navigasi utama">
      <div className="bottom-nav-inner">
        {NAV_ITEMS.map(({ to, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`bottom-nav-item${active ? " active" : ""}`}
            >
              <span className="bottom-nav-icon">
                <Icon size={20} />
              </span>
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

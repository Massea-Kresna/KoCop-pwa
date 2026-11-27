import { Link, useLocation } from "react-router-dom";
import { Cpu, Layers, PlaneTakeoff, User } from "lucide-react";
import BottomNav from "./BottomNav";
import "../App.css";

const DESKTOP_NAV = [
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

export default function Layout({ children }) {
  const { pathname } = useLocation();

  return (
    <div className="shell">
      <header className="header">
        <div className="header-inner">
          <div className="header-left">
            <Link to="/" className="brand-wrap">
              <span className="brand-badge">
                <img src="/favicon.svg" alt="KoCop" className="brand-logo" />
              </span>
              <span className="brand-text">
                <span className="brand-name">KoCop</span>
                <span className="brand-sub">Katalog Copter</span>
              </span>
            </Link>

            <nav className="desktop-nav" aria-label="Navigasi desktop">
              {DESKTOP_NAV.map(({ to, label, icon: Icon, match }) => {
                const active = match(pathname);
                return (
                  <Link
                    key={to}
                    to={to}
                    aria-current={active ? "page" : undefined}
                    className={`desktop-nav-item${active ? " active" : ""}`}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      <main className="main">{children}</main>

      <BottomNav />
    </div>
  );
}

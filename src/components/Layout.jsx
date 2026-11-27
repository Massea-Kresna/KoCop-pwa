import { Link } from "react-router-dom";
import BottomNav from "./BottomNav";
import "../App.css";

export default function Layout({ children }) {
  return (
    <div className="shell">
      <header className="header">
        <div className="header-inner">
          <Link to="/" className="brand-wrap">
            <span className="brand-badge">
              <img src="/favicon.svg" alt="KoCop" className="brand-logo" />
            </span>
            <span className="brand-text">
              <span className="brand-name">KoCop</span>
              <span className="brand-sub">Katalog Copter</span>
            </span>
          </Link>
        </div>
      </header>

      <main className="main">{children}</main>

      <BottomNav />
    </div>
  );
}

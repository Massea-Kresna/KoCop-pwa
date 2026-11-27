import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Layers,
  Plus,
  AlertCircle,
  PackageOpen,
  ChevronRight,
  CheckCircle2,
  Cpu,
} from "lucide-react";
import { api } from "../services/api";
import { useQuery } from "../hooks/useQuery";
import Pagination from "../components/Pagination";

const PAGE_SIZE = 6;

const statusClass = (status = "") => {
  if (status === "Active") return "badge--ok";
  if (status === "Retired") return "badge--bad";
  return "badge--warn";
};

export default function AirframesPage() {
  const [page, setPage] = useState(1);
  const { data, loading, error } = useQuery("airframes", () => api.fetchAirframesRaw());
  const airframes = useMemo(() => data || [], [data]);

  const totalPages = Math.max(1, Math.ceil(airframes.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedAirframes = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return airframes.slice(start, start + PAGE_SIZE);
  }, [airframes, safePage]);

  const stats = useMemo(() => {
    const activeCount = airframes.filter((a) => a.status === "Active").length;
    const totalParts = airframes.reduce(
      (sum, a) =>
        sum +
        (a.components || []).reduce((s, c) => s + (Number(c.qty) || 0), 0),
      0
    );
    return {
      total: airframes.length,
      active: activeCount,
      parts: totalParts,
    };
  }, [airframes]);

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <div className="page-banner">
        <div className="masthead">
          <span className="masthead-eyebrow">Integrasi Wahana</span>
          <h1>Daftar Airframe</h1>
          <p className="lede">
            Susunan komponen terpasang pada setiap wahana (frame, FC, companion, telemetri, GPS, dll).
          </p>
        </div>

        <div className="page-banner-actions">
          <Link to="/airframes/new" className="btn btn--primary">
            <Plus size={16} /> Tambah Airframe
          </Link>
        </div>
      </div>

      <div className="stats-strip stats-strip--3">
        <div className="stat-card">
          <span className="stat-icon">
            <Layers size={18} />
          </span>
          <div className="stat-body">
            <span className="stat-label">Total Airframe</span>
            <span className="stat-value">{stats.total}</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon stat-icon--ok">
            <CheckCircle2 size={18} />
          </span>
          <div className="stat-body">
            <span className="stat-label">Status Active</span>
            <span className="stat-value">{stats.active}</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon stat-icon--accent">
            <Cpu size={18} />
          </span>
          <div className="stat-body">
            <span className="stat-label">Komponen Terpasang</span>
            <span className="stat-value">{stats.parts}</span>
          </div>
        </div>
      </div>

      <div className="list-head">
        <h2>Konfigurasi Airframe</h2>
        <div className="list-head-actions">
          <span className="count">{airframes.length} unit</span>
        </div>
      </div>

      {loading && (
        <div className="state-box">
          <p>Memuat daftar airframe…</p>
        </div>
      )}

      {!loading && error && (
        <div className="state-box state-box--error">
          <AlertCircle size={26} />
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && airframes.length === 0 && (
        <div className="state-box">
          <PackageOpen size={28} />
          <p>Belum ada konfigurasi airframe.</p>
        </div>
      )}

      {!loading && !error && paginatedAirframes.length > 0 && (
        <>
          <ul className="catalog-grid catalog-grid--logs">
            {paginatedAirframes.map((af) => {
              const comps = af.components || [];
              const totalQty = comps.reduce((s, c) => s + (Number(c.qty) || 0), 0);
              return (
                <li key={af.id}>
                  <Link to={`/airframes/${af.id}`} className="catalog-card">
                    <div className="catalog-card-body">
                      <div className="catalog-card-top">
                        <span className="card-sku">{af.airframe_type}</span>
                        <span className={`badge ${statusClass(af.status)}`}>
                          {af.status}
                        </span>
                      </div>

                      <h3 className="name">{af.name}</h3>

                      {comps.length > 0 ? (
                        <div className="af-chip-list">
                          {comps.slice(0, 4).map((c) => (
                            <span key={c.id} className="af-chip">
                              <strong>{c.role}:</strong> {c.name}
                              {c.qty > 1 ? ` ×${c.qty}` : ""}
                            </span>
                          ))}
                          {comps.length > 4 && (
                            <span className="af-chip af-chip--more">
                              +{comps.length - 4} lainnya
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="type">Belum ada komponen terpasang</span>
                      )}

                      <div className="catalog-card-footer">
                        <span className="stock-chip">
                          <Cpu size={12} /> {totalQty} komponen terpasang
                        </span>
                        <ChevronRight size={16} className="card-arrow" />
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>

          <Pagination
            currentPage={safePage}
            totalItems={airframes.length}
            pageSize={PAGE_SIZE}
            onPageChange={handlePageChange}
            itemLabel="airframe"
          />
        </>
      )}
    </>
  );
}

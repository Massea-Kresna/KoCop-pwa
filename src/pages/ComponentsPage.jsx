import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  Package,
  AlertCircle,
  PackageOpen,
  Plus,
  ChevronRight,
  Cpu,
  CheckCircle2,
  Wrench,
  Layers,
} from "lucide-react";
import { api } from "../services/api";
import { useQuery } from "../hooks/useQuery";
import {
  COMPONENT_CATEGORIES,
  getEffectiveConditionStatus,
} from "../constants/categories";
import Pagination from "../components/Pagination";

const CATEGORIES = ["All", ...COMPONENT_CATEGORIES];
const PAGE_SIZE = 8;

export default function ComponentsPage() {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data, loading, error } = useQuery(
    `components:${selectedCategory}`,
    () => api.fetchComponentsRaw(selectedCategory)
  );

  const components = useMemo(() => data || [], [data]);

  const handleCategoryChange = (cat) => {
    if (cat === selectedCategory) return;
    setSelectedCategory(cat);
    setPage(1);
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  const filteredComponents = useMemo(() => {
    if (!search.trim()) return components;
    const q = search.toLowerCase();
    return components.filter(
      (item) =>
        (item.name || "").toLowerCase().includes(q) ||
        (item.sku || "").toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q)
    );
  }, [components, search]);

  const totalPages = Math.max(1, Math.ceil(filteredComponents.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedComponents = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredComponents.slice(start, start + PAGE_SIZE);
  }, [filteredComponents, safePage]);

  // Prefetch gambar halaman berikutnya di latar belakang agar pindah pagination instan
  useEffect(() => {
    if (safePage >= totalPages) return undefined;
    const nextStart = safePage * PAGE_SIZE;
    const nextItems = filteredComponents.slice(nextStart, nextStart + PAGE_SIZE);
    const timer = setTimeout(() => {
      for (const item of nextItems) {
        if (item.image_url) {
          const img = new window.Image();
          img.decoding = "async";
          img.src = item.image_url;
        }
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [filteredComponents, safePage, totalPages]);

  const stats = useMemo(() => {
    const readyCount = components.filter(
      (c) => getEffectiveConditionStatus(c.stock_qty, c.condition_status) === "Ready"
    ).length;
    const maintCount = components.length - readyCount;
    const totalStock = components.reduce(
      (sum, c) => sum + (Number(c.stock_qty) || 0),
      0
    );
    return {
      total: components.length,
      ready: readyCount,
      maintenance: maintCount,
      stock: totalStock,
    };
  }, [components]);

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <div className="page-banner">
        <div className="masthead">
          <span className="masthead-eyebrow">Inventaris Wahana Nirawak</span>
          <h1>Katalog Komponen</h1>
          <p className="lede">
            Kelola komponen, kode SKU, kategori perangkat keras, dan ketersediaan stok.
          </p>
        </div>

        <div className="page-banner-actions">
          <Link to="/components/new" className="btn btn--primary">
            <Plus size={16} /> Tambah Komponen
          </Link>
        </div>
      </div>

      {/* Ringkasan metrik */}
      <div className="stats-strip">
        <div className="stat-card">
          <span className="stat-icon">
            <Cpu size={18} />
          </span>
          <div className="stat-body">
            <span className="stat-label">Jenis Komponen</span>
            <span className="stat-value">{stats.total}</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon stat-icon--ok">
            <CheckCircle2 size={18} />
          </span>
          <div className="stat-body">
            <span className="stat-label">Siap Pakai</span>
            <span className="stat-value">{stats.ready}</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon stat-icon--warn">
            <Wrench size={18} />
          </span>
          <div className="stat-body">
            <span className="stat-label">Maintenance</span>
            <span className="stat-value">{stats.maintenance}</span>
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-icon stat-icon--accent">
            <Layers size={18} />
          </span>
          <div className="stat-body">
            <span className="stat-label">Total Unit Stok</span>
            <span className="stat-value">{stats.stock}</span>
          </div>
        </div>
      </div>

      {/* Filter & Pencarian */}
      <div className="toolbar">
        <div className="adv-filter__search">
          <Search size={16} className="adv-filter__icon" />
          <input
            type="search"
            placeholder="Cari nama, SKU, atau kategori…"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="adv-filter__input"
            aria-label="Cari komponen"
          />
        </div>
        <div className="adv-filter__select-wrap">
          <select
            value={selectedCategory}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="adv-filter__select"
            aria-label="Filter kategori"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "All" ? "Semua Kategori" : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Header daftar */}
      <div className="list-head">
        <h2>Daftar Komponen</h2>
        <div className="list-head-actions">
          <span className="count">{filteredComponents.length} item</span>
        </div>
      </div>

      {/* State: loading */}
      {loading && (
        <div className="state-box">
          <p>Memuat komponen…</p>
        </div>
      )}

      {/* State: error */}
      {!loading && error && (
        <div className="state-box state-box--error">
          <AlertCircle size={26} />
          <p>{error}</p>
        </div>
      )}

      {/* State: kosong */}
      {!loading && !error && filteredComponents.length === 0 && (
        <div className="state-box">
          <PackageOpen size={28} />
          <p>Tidak ada komponen yang cocok.</p>
        </div>
      )}

      {/* Grid penuh kiri ke kanan */}
      {!loading && !error && paginatedComponents.length > 0 && (
        <>
          <ul className="catalog-grid">
            {paginatedComponents.map((item, idx) => {
              const effectiveStatus = getEffectiveConditionStatus(
                item.stock_qty,
                item.condition_status
              );
              const isReady = effectiveStatus === "Ready";
              return (
                <li key={item.id}>
                  <Link to={`/components/${item.id}`} className="catalog-card">
                    <div className="catalog-card-media">
                      <img
                        className="catalog-card-img"
                        src={
                          item.image_url ||
                          "https://images.unsplash.com/photo-1518770660439-4636190af475?w=480&q=75"
                        }
                        alt={item.name}
                        loading={idx < 4 ? "eager" : "lazy"}
                        fetchPriority={idx < 4 ? "high" : "auto"}
                        decoding="async"
                      />
                      <span
                        className={`badge catalog-card-status-float ${isReady ? "badge--ok" : "badge--warn"
                          }`}
                      >
                        {effectiveStatus}
                      </span>
                    </div>

                    <div className="catalog-card-body">
                      <div className="catalog-card-top">
                        <span className="card-sku">{item.sku}</span>
                        <span className="type">{item.category}</span>
                      </div>

                      <h3 className="name">{item.name}</h3>

                      <div className="catalog-card-footer">
                        <span className="stock-chip">
                          <Package size={12} /> {item.stock_qty} unit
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
            totalItems={filteredComponents.length}
            pageSize={PAGE_SIZE}
            onPageChange={handlePageChange}
            itemLabel="komponen"
          />
        </>
      )}
    </>
  );
}

import { User, GraduationCap, Hash, Layers, Server } from "lucide-react";

export default function ProfilePage() {
  return (
    <div className="detail">
      {/* Hero */}
      <header className="profile-hero">
        <div className="avatar">
          <User size={34} />
        </div>
        <div className="profile-hero-text">
          <h1>Massea Kresna Aravena Putra Febrianto</h1>
          <p>S1 Teknik Komputer - Universitas Diponegoro</p>
        </div>
      </header>

      {/* Bento Grid Full Width */}
      <div className="profile-grid">
        {/* Identitas */}
        <section className="detail-section">
          <h2>
            <Hash size={15} /> Identitas Mahasiswa
          </h2>
          <div className="info-row">
            <span className="info-icon">
              <Hash size={16} />
            </span>
            <div>
              <span className="info-label">NIM</span>
              <span className="info-val">21120124120027</span>
            </div>
          </div>
          <div className="info-row">
            <span className="info-icon">
              <GraduationCap size={16} />
            </span>
            <div>
              <span className="info-label">Mata Kuliah</span>
              <span className="info-val">
                Tugas Akhir Praktikum Pemrograman Perangkat Bergerak
              </span>
            </div>
          </div>
        </section>

        {/* Tentang */}
        <section className="detail-section">
          <h2>
            <Layers size={15} /> Tentang KoCop
          </h2>
          <p className="detail-text">
            KoCop v1.0.0 adalah Progressive Web App (PWA) untuk mengelola
            inventaris komponen UAV dan mendokumentasikan uji terbang secara
            terpusat.
          </p>
        </section>

        {/* Arsitektur */}
        <section className="detail-section">
          <h2>
            <Server size={15} /> Arsitektur Sistem
          </h2>
          <ul className="tech-list">
            <li>Frontend: React + Vite PWA + Tailwind CSS</li>
            <li>Backend API: Node.js + Express.js (Vercel Serverless)</li>
            <li>Database: PostgreSQL (Neon Serverless)</li>
          </ul>
        </section>
      </div>
    </div>
  );
}

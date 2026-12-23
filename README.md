# Peta Sentralitas Provinsi Jawa Barat

Dashboard 3D interaktif analisis **Hirarki Pusat Pelayanan (Indeks Sentralitas Marshall)** dan **Gap Fasilitas Publik (SNI 03-1733-2004)** untuk 27 Kabupaten/Kota di Provinsi Jawa Barat.

## Sumber Data
- **Statistik & Fasilitas**: BPS — *Provinsi Jawa Barat Dalam Angka 2026* (Data 2025/2026), 10 jenis fasilitas publik (Kesehatan, Pendidikan, Ekonomi & Jasa).
- **Klasifikasi Orde I–IV**: Metode Interval Sama (*Equal Interval*) $I = (C_{\max} - C_{\min}) / 4$ pada Indeks Sentralitas Marshall.
- **Batas Administrasi**: GeoJSON 27 Kabupaten/Kota Provinsi Jawa Barat (disederhanakan & lubang enklave dipertahankan).

## Struktur File Utama
- `index.html`, `gaya.css`, `main.js`, `adegan.js` — Aplikasi web 3D (Three.js + Vanilla ES Modules, tanpa build step).
- `data.json` — Data terkompilasi (poligon + hasil perhitungan Skalogram & Gap SNI).
- `data_fasilitas_jabar.csv` & `build_data.py` — Data mentah yang mudah diedit & script pembuat `data.json`.
- `serve.ps1` — Script server lokal untuk preview di Windows (`http://127.0.0.1:8765/`).

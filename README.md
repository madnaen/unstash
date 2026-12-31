# Unstash

`git stash pop --year`

Kilas balik tahunan untuk profil GitHub dalam format majalah/arsip editorial: **streak**, **peta kontribusi 365 hari**, **bahasa utama**, **pola kategori project**, **kolaborasi (PR, issue, review)**, **persona developer**, dan ekspor **kartu PNG 1080x1350** siap bagikan.

Tersedia sebagai **web app** (Story Mode + Overview) dan **CLI terminal** tanpa dependensi tambahan.

## Fitur Utama

- **Mode Cerita (7 Bab) & Mode Ringkasan:** navigasi interaktif dengan tombol, tab progres, atau panah kiri/kanan keyboard.
- **Zero-login REST mode:** masukkan username GitHub publik langsung tanpa login untuk membaca profil, repo baru, repo aktif, bahasa utama, kategori project, PR, issue, dan stars.
- **Full GraphQL mode (opsional):** tambahkan GitHub token sementara (`read:user`, disimpan hanya di `sessionStorage`) atau set env `GITHUB_TOKEN` di Cloudflare Pages Functions untuk membuka heatmap 365 hari penuh, streak terpanjang/terakhir, grafik hari tersibuk, code review, dan kontribusi repo privat.
- **Ekspor Kartu PNG (1080x1350):** dirender langsung melalui HTML5 Canvas mengikuti tema terang (`Paper Archive`) atau gelap (`Darkroom Film`).
- **Bilingual (ID / EN):** ganti bahasa antarmuka langsung dari header.
- **CLI Terminal:** lihat ringkasan profil langsung di terminal tanpa install library tambahan.

## Menjalankan Web App

```bash
npm install
npm run dev
```

Build produksi:

```bash
npm run build
npm run preview
```

## Menjalankan CLI

```bash
# Mode publik REST
node cli/unstash.mjs torvalds --year 2026

# Mode GraphQL penuh (streak + heatmap sparkline)
GITHUB_TOKEN=ghp_xxx node cli/unstash.mjs username --year 2026

# Output JSON
GITHUB_TOKEN=ghp_xxx node cli/unstash.mjs username --json
```

## Deploy ke Cloudflare Pages (Opsional Server Token)

Repositori ini menyertakan `functions/api/unstash.ts`. Saat di-deploy ke Cloudflare Pages:
1. Build command: `npm run build`
2. Output directory: `dist`
3. Tambahkan secret `GITHUB_TOKEN` (fine-grained atau classic read-only) agar pengunjung tidak perlu memasukkan token sendiri untuk melihat heatmap dan streak profil publik.

## Pengujian

```bash
npm test
```

## Struktur Proyek

```text
unstash/
├── cli/unstash.mjs          # CLI terminal tanpa dependensi
├── functions/api/unstash.ts # Opsional Cloudflare Pages Function (GraphQL proxy)
├── src/
│   ├── components/          # Chapter slides, heatmap, token modal, poster preview
│   ├── lib/                 # Analytics, GitHub client, i18n, Canvas PNG exporter
│   ├── App.tsx
│   └── index.css
├── tests/analytics.test.mjs # Unit test streak, bahasa, kategori, persona
└── DESIGN.md                # Arah desain & token warna WCAG AA
```

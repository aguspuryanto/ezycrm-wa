# EzyTemplate — Pola Desain

Semua menu memakai satu kerangka yang sama supaya terasa seperti satu produk. Komponen dasar ada di `src/components/crm/ui.tsx`.

## Kerangka halaman
- **Sidebar** dan **PageHeader** diatur di `src/routes/index.tsx` lewat array `NAV`. Halaman baru cukup didaftarkan di sana (id, label, ikon, judul, subjudul). Hapus `soon: true` jika halaman sudah siap.
- Ada dua pola isi halaman:
  - **Form + daftar** (Template, Kirim Pesan, Broadcast, FB Auto Post): kiri = form (`5fr`), kanan = daftar kartu (`6fr`). Di layar < 1280px menjadi satu kolom.
  - **Tabel lebar** (Kontak): satu `card` penuh berisi header (judul + tombol utama di kanan), toolbar (cari + filter), tabel, dan paginasi. Form tambah dibuka di `SidePanel` dari kanan.
- Ringkasan angka di atas halaman memakai `StatCard` dalam `statGrid`.

## Komponen
| Kebutuhan | Pakai |
|---|---|
| Panel | `card` + `p-6 sm:p-7` |
| Judul panel | `SectionHeader` (`solid` untuk panel aksi utama) |
| Label field | `Label` (selalu dengan ikon) |
| Input / select / textarea | `field` (select ditambah `appearance-none` + `<Chevron />`) |
| Tombol | `btnPrimary` (1 per panel), `btnSecondary` |
| Pencarian | `SearchInput` |
| Tag kategori / tipe | `Chip` |
| Status | `StatusBadge` atau `templateStatus()` |
| Aksi per item | `KebabMenu` |
| Daftar kosong | `Empty` |
| Form tambah/edit di atas tabel | `SidePanel` |
| Angka ringkasan | `StatCard` + `statGrid` |
| Error | `Err` |

## Warna
Hijau emerald = aksi utama dan status aktif. Sky = info/tipe, violet = template/ucapan, amber = menunggu/jadwal, rose = gagal. Gunakan `TONE[...]`, jangan menulis kelas warna baru.

## Status template
`DRAFT` → Draft · `ACTIVE` → Aktif (dibuat lokal, siap kirim) · `APPROVED` → Approved (disetujui Meta). Hanya Aktif dan Approved yang bisa dikirim.

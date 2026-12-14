cat > README.md <<'EOF'
# Sweet Bakery 🍞

Sweet Bakery merupakan aplikasi e-commerce sederhana untuk penjualan produk bakery yang dibangun menggunakan konsep **Distributed Database**.

Aplikasi ini menerapkan fragmentasi horizontal, replikasi data, dan Saga Transaction untuk mengelola transaksi yang melibatkan beberapa database.

## Teknologi yang Digunakan

- Node.js
- Express.js
- MySQL 8.4
- Docker dan Docker Compose
- HTML, CSS, dan JavaScript
- Autocannon untuk pengujian performa

## Arsitektur Database

Sweet Bakery menggunakan tiga database shard yang berjalan dalam container Docker.

| Shard | Port | Fungsi |
|---|---|---|
| Shard 1 | 3307 | Penyimpanan sebagian data customer, pesanan, dan inventory |
| Shard 2 | 3308 | Penyimpanan sebagian data customer, pesanan, dan inventory |
| Shard 3 | 3309 | Penyimpanan sebagian data customer, pesanan, dan inventory |

### Fragmentasi Horizontal

Data customer dan inventory dibagi ke dalam tiga shard berdasarkan ID menggunakan rumus:

`Shard = ((ID - 1) % ACTIVE_SHARDS) + 1`

Data pesanan disimpan pada shard customer yang melakukan pemesanan. Data inventory disimpan pada shard berdasarkan product_id.

### Replikasi Data

Tabel `products` dan `categories` direplikasi secara manual pada ketiga shard agar katalog produk tersedia di setiap database.

## Fitur Aplikasi

- Menampilkan katalog produk bakery.
- Menampilkan produk berdasarkan kategori.
- Menambahkan produk ke keranjang.
- Melakukan checkout pesanan.
- Menampilkan bukti transaksi.
- Mengelola stok produk.
- Menampilkan data customer.
- Menampilkan laporan penjualan.
- Menggunakan Saga Transaction untuk transaksi lintas shard.

## Saga Transaction

Proses pemesanan melibatkan database customer dan inventory yang dapat berada pada shard berbeda.

Alur transaksi:

1. Memeriksa data customer.
2. Memeriksa produk dan ketersediaan stok.
3. Membuat catatan Saga dengan status STARTED.
4. Mengurangi stok pada shard inventory.
5. Membuat reservasi stok.
6. Menyimpan pesanan pada shard customer.
7. Mengubah status Saga menjadi COMPLETED.
8. Mengonfirmasi reservasi stok.

Jika penyimpanan pesanan gagal setelah stok dikurangi, sistem menjalankan proses kompensasi untuk mengembalikan stok dan mencatat status COMPENSATED.

## Struktur Folder

```text
sweet-bakery/
├── database/
│   ├── init/
│   │   ├── shard1/
│   │   ├── shard2/
│   │   └── shard3/
│   ├── schema.sql
│   └── seed.sql
├── docs/
├── public/
│   ├── css/
│   ├── js/
│   └── index.html
├── scripts/
│   └── setup-shards.sh
├── src/
│   ├── config/
│   ├── services/
│   └── server.js
├── .env.example
├── .gitignore
├── docker-compose.yml
├── package.json
└── README.md

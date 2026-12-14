
USE sweet_bakery;

-- Jumlah shard aktif diisi dari konfigurasi
-- Nilai: 1, 2, atau 3

-- Kategori produk direplikasi
INSERT INTO categories (category_id, name) VALUES
(1, 'Roti'),
(2, 'Kue'),
(3, 'Pastry')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Produk direplikasi
INSERT INTO products
(category_id, product_id, name, description, price)
VALUES
(1, 1, 'Roti Cokelat', 'Roti lembut isi cokelat', 8000),
(1, 2, 'Roti Keju', 'Roti dengan isian keju', 10000),
(1, 3, 'Roti Sosis', 'Roti isi sosis', 12000),
(2, 4, 'Brownies', 'Brownies cokelat lembut', 35000),
(2, 5, 'Cheesecake', 'Kue keju lembut', 45000),
(2, 6, 'Red Velvet', 'Kue red velvet', 40000),
(3, 7, 'Croissant', 'Pastry renyah berlapis', 15000),
(3, 8, 'Donat', 'Donat dengan topping gula', 7000),
(3, 9, 'Cinnamon Roll', 'Roti gulung kayu manis', 18000)
ON DUPLICATE KEY UPDATE
name = VALUES(name),
price = VALUES(price);

-- Bersihkan data fragmentasi lama
DELETE FROM customers;
DELETE FROM inventory;

-- Data pelanggan
INSERT INTO customers
(customer_id, name, email, phone, address)
SELECT customer_id, name, email, phone, address
FROM (
    SELECT 1 AS customer_id, 'Andi' AS name, 'andi@email.com' AS email, '0811111111' AS phone, 'Sukabumi' AS address
    UNION ALL SELECT 2, 'Budi', 'budi@email.com', '0812222222', 'Cisaat'
    UNION ALL SELECT 3, 'Citra', 'citra@email.com', '0813333333', 'Cibadak'
    UNION ALL SELECT 4, 'Dina', 'dina@email.com', '0814444444', 'Sukabumi'
    UNION ALL SELECT 5, 'Eka', 'eka@email.com', '0815555555', 'Parungkuda'
    UNION ALL SELECT 6, 'Fajar', 'fajar@email.com', '0816666666', 'Cisaat'
    UNION ALL SELECT 7, 'Gita', 'gita@email.com', '0817777777', 'Sukabumi'
    UNION ALL SELECT 8, 'Hani', 'hani@email.com', '0818888888', 'Cibadak'
    UNION ALL SELECT 9, 'Indra', 'indra@email.com', '0819999999', 'Cisaat'
) AS data_pelanggan
WHERE MOD(customer_id - 1, @ACTIVE_SHARDS) = @SHARD_ID - 1;

-- Data stok
INSERT INTO inventory (product_id, stock)
SELECT product_id, stock
FROM (
    SELECT 1 AS product_id, 50 AS stock
    UNION ALL SELECT 2, 40
    UNION ALL SELECT 3, 35
    UNION ALL SELECT 4, 25
    UNION ALL SELECT 5, 20
    UNION ALL SELECT 6, 30
    UNION ALL SELECT 7, 45
    UNION ALL SELECT 8, 60
    UNION ALL SELECT 9, 25
) AS data_stok
WHERE MOD(product_id - 1, @ACTIVE_SHARDS) = @SHARD_ID - 1;

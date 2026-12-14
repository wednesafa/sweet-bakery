
require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const {
    getShard,
    getShardId,
    getActivePools,
    getShardCount,
    testConnections
} = require('./config/database');

const { createOrder } = require('./services/orderService');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

app.get('/', (req, res) => {
    res.json({
        message: 'Sweet Bakery API berjalan',
        active_shards: getShardCount(),
        endpoints: [
            'GET /health',
            'GET /customers',
            'GET /customers/:id',
            'GET /products',
            'GET /reports/sales',
            'POST /orders'
        ]
    });
});

// HEALTH CHECK
app.get('/health', async (req, res) => {
    const results = {};

    for (const [id, pool] of getActivePools()) {
        try {
            await pool.query('SELECT 1');
            results[`shard${id}`] = 'TERHUBUNG';
        } catch (error) {
            results[`shard${id}`] = 'GAGAL';
        }
    }

    const allConnected = Object.values(results)
        .every(status => status === 'TERHUBUNG');

    res.status(allConnected ? 200 : 503).json({
        status: allConnected ? 'OK' : 'DEGRADED',
        active_shards: getShardCount(),
        databases: results
    });
});

// SINGLE-SHARD QUERY
app.get('/customers/:id', async (req, res) => {
    try {
        const customerId = Number(req.params.id);

        if (!Number.isInteger(customerId) || customerId < 1) {
            return res.status(400).json({
                message: 'ID pelanggan tidak valid'
            });
        }

        const shardId = getShardId(customerId);

        const [rows] = await getShard(shardId).query(
            'SELECT * FROM customers WHERE customer_id = ?',
            [customerId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: 'Pelanggan tidak ditemukan'
            });
        }

        res.json({
            shard: shardId,
            data: rows[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: error.message });
    }
});

// SCATTER-GATHER
app.get('/customers', async (req, res) => {
    try {
        const results = await Promise.all(
            getActivePools().map(async ([id, pool]) => {
                const [rows] = await pool.query(
                    'SELECT * FROM customers'
                );

                return {
                    shard: Number(id),
                    data: rows
                };
            })
        );

        const customers = results
            .flatMap(result => result.data)
            .sort((a, b) => a.customer_id - b.customer_id);

        res.json({
            total: customers.length,
            shards: results.map(result => result.shard),
            data: customers
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: error.message });
    }
});

// REPLIKASI PRODUK
app.get('/products', async (req, res) => {
    try {
        const [rows] = await getShard(1).query(
            `SELECT p.product_id, p.name, p.description,
                    p.price, c.name AS category
             FROM products p
             LEFT JOIN categories c
             ON p.category_id = c.category_id
             WHERE p.is_active = 1
             ORDER BY p.product_id`
        );

        res.json({
            total: rows.length,
            source: 'Shard 1',
            data: rows
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: error.message });
    }
});

// CROSS-SHARD AGGREGATION
app.get('/reports/sales', async (req, res) => {
    try {
        const results = await Promise.all(
            getActivePools().map(async ([id, pool]) => {
                const [rows] = await pool.query(
                    `SELECT COUNT(*) AS total_orders,
                            COALESCE(SUM(total), 0) AS total_revenue
                     FROM orders`
                );

                return {
                    shard: Number(id),
                    total_orders: Number(rows[0].total_orders),
                    total_revenue: Number(rows[0].total_revenue)
                };
            })
        );

        const totalOrders = results.reduce(
            (sum, item) => sum + item.total_orders, 0
        );

        const totalRevenue = results.reduce(
            (sum, item) => sum + item.total_revenue, 0
        );

        res.json({
            message: 'Laporan penjualan seluruh shard',
            total_orders: totalOrders,
            total_revenue: totalRevenue,
            details: results
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: 'Gagal mengambil laporan penjualan',
            error: error.message
        });
    }
});

// PEMBUATAN PESANAN DENGAN SAGA
app.post('/orders', async (req, res) => {
    try {
        const result = await createOrder(req.body);
        res.status(201).json(result);

    } catch (error) {
        console.error('Transaksi Saga gagal:', error.message);

        const statusCode =
            error.message.includes('tidak mencukupi') ? 409 : 400;

        res.status(statusCode).json({
            message: error.message
        });
    }
});

// MENJALANKAN SERVER
async function startServer() {
    try {
        await testConnections();

        app.listen(PORT, () => {
            console.log(
                `Sweet Bakery berjalan di http://localhost:${PORT}`
            );
            console.log(`Jumlah shard aktif: ${getShardCount()}`);
        });

    } catch (error) {
        console.error('Server gagal dijalankan.');
        process.exit(1);
    }
}

startServer();

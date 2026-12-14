
require('dotenv').config();

const mysql = require('mysql2/promise');

const ACTIVE_SHARDS = Number(process.env.ACTIVE_SHARDS || 3);

if (!Number.isInteger(ACTIVE_SHARDS) || ACTIVE_SHARDS < 1 || ACTIVE_SHARDS > 3) {
    throw new Error('ACTIVE_SHARDS harus bernilai 1, 2, atau 3');
}

const databaseConfig = {
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'sweet_bakery',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    allowPublicKeyRetrieval: true
};

const pools = {
    1: mysql.createPool({
        ...databaseConfig,
        port: Number(process.env.SHARD1_PORT || 3307)
    }),
    2: mysql.createPool({
        ...databaseConfig,
        port: Number(process.env.SHARD2_PORT || 3308)
    }),
    3: mysql.createPool({
        ...databaseConfig,
        port: Number(process.env.SHARD3_PORT || 3309)
    })
};

function getActivePools() {
    return Object.entries(pools)
        .filter(([id]) => Number(id) <= ACTIVE_SHARDS);
}

function getShard(shardId) {
    if (!pools[shardId] || shardId > ACTIVE_SHARDS) {
        throw new Error(`Shard ${shardId} tidak aktif`);
    }

    return pools[shardId];
}

function getShardId(id) {
    return ((Number(id) - 1) % ACTIVE_SHARDS) + 1;
}

async function testConnections() {
    for (const [id, pool] of getActivePools()) {
        let connection;

        try {
            connection = await pool.getConnection();
            await connection.query('SELECT 1');
            console.log(`Shard ${id}: TERHUBUNG`);
        } catch (error) {
            console.error(`Shard ${id}: GAGAL - ${error.message}`);
            throw error;
        } finally {
            if (connection) connection.release();
        }
    }
}

module.exports = {
    pools,
    getShard,
    getShardId,
    getActivePools,
    getShardCount: () => ACTIVE_SHARDS,
    testConnections
};

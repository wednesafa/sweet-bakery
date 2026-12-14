
const { randomUUID } = require('crypto');
const {
    getShard,
    getShardId
} = require('../config/database');

async function createOrder({
    customerId,
    productId,
    quantity,
    simulateOrderFailure = false
}) {
    customerId = Number(customerId);
    productId = Number(productId);
    quantity = Number(quantity);

    if (
        !Number.isInteger(customerId) || customerId < 1 ||
        !Number.isInteger(productId) || productId < 1 ||
        !Number.isInteger(quantity) || quantity < 1
    ) {
        throw new Error(
            'customerId, productId, dan quantity harus berupa angka positif'
        );
    }

    const customerShardId = getShardId(customerId);
    const inventoryShardId = getShardId(productId);

    const customerPool = getShard(customerShardId);
    const inventoryPool = getShard(inventoryShardId);

    const sagaId = randomUUID();

    const [customers] = await customerPool.query(
        'SELECT customer_id FROM customers WHERE customer_id = ?',
        [customerId]
    );

    if (customers.length === 0) {
        throw new Error('Pelanggan tidak ditemukan');
    }

    const [products] = await getShard(1).query(
        `SELECT product_id, name, price
         FROM products
         WHERE product_id = ? AND is_active = 1`,
        [productId]
    );

    if (products.length === 0) {
        throw new Error('Produk tidak ditemukan atau tidak aktif');
    }

    const product = products[0];
    const total = Number(product.price) * quantity;

    await customerPool.query(
        `INSERT INTO saga_transactions
         (saga_id, customer_id, status)
         VALUES (?, ?, 'STARTED')`,
        [sagaId, customerId]
    );

    let stockReserved = false;
    let orderCreated = false;

    try {
        const inventoryConnection = await inventoryPool.getConnection();

        try {
            await inventoryConnection.beginTransaction();

            const [stockRows] = await inventoryConnection.query(
                `SELECT stock FROM inventory
                 WHERE product_id = ? FOR UPDATE`,
                [productId]
            );

            if (stockRows.length === 0) {
                throw new Error('Data stok produk tidak ditemukan');
            }

            if (stockRows[0].stock < quantity) {
                throw new Error('Stok produk tidak mencukupi');
            }

            await inventoryConnection.query(
                `UPDATE inventory
                 SET stock = stock - ?
                 WHERE product_id = ?`,
                [quantity, productId]
            );

            await inventoryConnection.query(
                `INSERT INTO inventory_reservations
                 (reservation_id, order_id, product_id, quantity, status)
                 VALUES (?, ?, ?, ?, 'RESERVED')`,
                [sagaId, sagaId, productId, quantity]
            );

            await inventoryConnection.commit();
            stockReserved = true;

        } catch (error) {
            await inventoryConnection.rollback();
            throw error;
        } finally {
            inventoryConnection.release();
        }

        if (simulateOrderFailure === true) {
            throw new Error('Simulasi kegagalan penyimpanan pesanan');
        }

        const orderConnection = await customerPool.getConnection();

        try {
            await orderConnection.beginTransaction();

            await orderConnection.query(
                `INSERT INTO orders
                 (order_id, customer_id, status, total)
                 VALUES (?, ?, 'CONFIRMED', ?)`,
                [sagaId, customerId, total]
            );

            await orderConnection.query(
                `INSERT INTO order_items
                 (order_id, product_id, quantity, price, subtotal)
                 VALUES (?, ?, ?, ?, ?)`,
                [sagaId, productId, quantity, product.price, total]
            );

            await orderConnection.query(
                `UPDATE saga_transactions
                 SET status = 'COMPLETED'
                 WHERE saga_id = ?`,
                [sagaId]
            );

            await orderConnection.commit();
            orderCreated = true;

        } catch (error) {
            await orderConnection.rollback();
            throw error;
        } finally {
            orderConnection.release();
        }

        await inventoryPool.query(
            `UPDATE inventory_reservations
             SET status = 'CONFIRMED'
             WHERE reservation_id = ?`,
            [sagaId]
        );

        return {
            message: 'Pesanan berhasil dibuat',
            saga_id: sagaId,
            order_id: sagaId,
            customer_id: customerId,
            product: product.name,
            quantity,
            total,
            customer_shard: customerShardId,
            inventory_shard: inventoryShardId
        };

    } catch (error) {
        if (stockReserved && !orderCreated) {
            try {
                const compensationConnection =
                    await inventoryPool.getConnection();

                try {
                    await compensationConnection.beginTransaction();

                    await compensationConnection.query(
                        `UPDATE inventory
                         SET stock = stock + ?
                         WHERE product_id = ?`,
                        [quantity, productId]
                    );

                    await compensationConnection.query(
                        `UPDATE inventory_reservations
                         SET status = 'RELEASED'
                         WHERE reservation_id = ?`,
                        [sagaId]
                    );

                    await compensationConnection.commit();

                } catch (compensationError) {
                    await compensationConnection.rollback();
                    throw compensationError;
                } finally {
                    compensationConnection.release();
                }

                await customerPool.query(
                    `UPDATE saga_transactions
                     SET status = 'COMPENSATED',
                         error_message = ?
                     WHERE saga_id = ?`,
                    [error.message, sagaId]
                );

            } catch (compensationError) {
                await customerPool.query(
                    `UPDATE saga_transactions
                     SET status = 'COMPENSATION_REQUIRED',
                         error_message = ?
                     WHERE saga_id = ?`,
                    [compensationError.message, sagaId]
                );

                throw new Error(
                    'Pesanan gagal dan kompensasi stok juga gagal: ' +
                    compensationError.message
                );
            }

        } else {
            await customerPool.query(
                `UPDATE saga_transactions
                 SET status = 'FAILED',
                     error_message = ?
                 WHERE saga_id = ?`,
                [error.message, sagaId]
            );
        }

        throw error;
    }
}

module.exports = { createOrder };

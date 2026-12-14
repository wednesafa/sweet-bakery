
const API_URL = 'http://localhost:3000';

let products = [];
let customers = [];
let cart = [];
let activeCategory = 'Semua';

const productImages = {
    1: 'https://res.cloudinary.com/anitafamily/image/upload/v1566279610/coklat_wijen.jpg',
    2: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600',
    3: 'https://images.unsplash.com/photo-1509365465985-25d11c17e812?w=600',
    4: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600',
    5: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=600',
    6: 'https://images.unsplash.com/photo-1586788680434-30d324b2d46f?w=600',
    7: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600',
    8: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=600',
    9: 'https://images.unsplash.com/photo-1509365465985-25d11c17e812?w=600'
};

function formatRupiah(value) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0
    }).format(value);
}

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[char]);
}

// NOTIFIKASI WEBSITE
function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');

    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    toast.innerHTML = `
        <span class="toast-icon">${type === 'success' ? '✓' : '!'}</span>
        <span>${escapeHTML(message)}</span>
    `;

    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('show'));

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// AMBIL PRODUK
async function loadProducts() {
    const container = document.getElementById('product-list');

    try {
        const response = await fetch(`${API_URL}/products`);
        if (!response.ok) throw new Error('Produk gagal dimuat.');

        const result = await response.json();
        products = result.data || [];

        renderProducts();
    } catch (error) {
        container.innerHTML = `
            <p class="empty-message">
                Produk belum dapat dimuat. Silakan coba kembali.
            </p>
        `;
        showToast(error.message, 'error');
    }
}

// TAMPILKAN PRODUK
function renderProducts() {
    const container = document.getElementById('product-list');

    const filtered = activeCategory === 'Semua'
        ? products
        : products.filter(product => product.category === activeCategory);

    if (!filtered.length) {
        container.innerHTML = '<p class="empty-message">Produk tidak ditemukan.</p>';
        return;
    }

    container.innerHTML = filtered.map(product => `
        <div class="product-card">
            <div class="product-image">
                <img
                    src="${productImages[product.product_id] || productImages[1]}"
                    alt="${escapeHTML(product.name)}"
                    onerror="this.onerror=null;this.src='https://placehold.co/600x400/f5e8df/593c32?text=Sweet+Bakery';"
                >
            </div>

            <div class="product-info">
                <span class="product-category">
                    ${escapeHTML(product.category || 'Bakery')}
                </span>

                <h3>${escapeHTML(product.name)}</h3>

                <p>${escapeHTML(product.description || 'Freshly baked with love.')}</p>

                <div class="product-bottom">
                    <span class="product-price">
                        ${formatRupiah(product.price)}
                    </span>

                    <button class="add-button"
                        onclick="addToCart(${Number(product.product_id)})">
                        + Tambah
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

// FILTER KATEGORI
function filterProducts(category, button) {
    activeCategory = category;

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    button.classList.add('active');
    renderProducts();
}

// TAMBAH KE KERANJANG
function addToCart(productId) {
    const product = products.find(
        item => Number(item.product_id) === productId
    );

    if (!product) return;

    const existing = cart.find(item => item.productId === productId);

    if (existing) {
        existing.quantity++;
    } else {
        cart.push({
            productId,
            name: product.name,
            price: Number(product.price),
            quantity: 1
        });
    }

    updateCart();
    showToast(`${product.name} ditambahkan ke keranjang.`);
}

// UPDATE KERANJANG
function updateCart() {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);

    document.getElementById('cart-count').textContent = count;

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity, 0
    );

    document.getElementById('cart-total').textContent = formatRupiah(total);

    const container = document.getElementById('cart-items');

    if (!cart.length) {
        container.innerHTML = `
            <p class="empty-message">Keranjang masih kosong.</p>
        `;
        return;
    }

    container.innerHTML = cart.map(item => `
        <div class="cart-item">
            <div>
                <strong>${escapeHTML(item.name)}</strong>
                <small>${formatRupiah(item.price)} × ${item.quantity}</small>
            </div>

            <div class="cart-controls">
                <button onclick="changeQuantity(${item.productId}, -1)">−</button>
                <span>${item.quantity}</span>
                <button onclick="changeQuantity(${item.productId}, 1)">+</button>
            </div>
        </div>
    `).join('');
}

// UBAH JUMLAH PRODUK
function changeQuantity(productId, change) {
    const item = cart.find(item => item.productId === productId);
    if (!item) return;

    item.quantity += change;

    if (item.quantity <= 0) {
        cart = cart.filter(item => item.productId !== productId);
    }

    updateCart();
}

// BUKA DAN TUTUP KERANJANG
function openCart() {
    document.getElementById('cart-modal').classList.add('show');
    updateCart();
}

function closeCart() {
    document.getElementById('cart-modal').classList.remove('show');
}

// CHECKOUT
async function checkout() {
    if (!cart.length) {
        showToast('Keranjang belanja masih kosong.', 'error');
        return;
    }

    closeCart();

    const modal = document.getElementById('checkout-modal');
    modal.classList.add('show');

    const select = document.getElementById('customer-select');
    select.innerHTML = '<option value="">Memuat pelanggan...</option>';

    renderCheckoutSummary();

    try {
        const response = await fetch(`${API_URL}/customers`);

        if (!response.ok) {
            throw new Error('Data pelanggan gagal dimuat.');
        }

        const result = await response.json();
        customers = result.data || [];

        select.innerHTML = `
            <option value="">Pilih nama pelanggan</option>
            ${customers.map(customer => `
                <option value="${Number(customer.customer_id)}">
                    ${escapeHTML(customer.name)}
                </option>
            `).join('')}
        `;

        showCustomerAddress();

    } catch (error) {
        select.innerHTML = '<option value="">Gagal memuat pelanggan</option>';
        showToast(error.message, 'error');
    }
}

function closeCheckout() {
    document.getElementById('checkout-modal').classList.remove('show');
}

// ALAMAT PELANGGAN
function showCustomerAddress() {
    const customerId = Number(
        document.getElementById('customer-select').value
    );

    const customer = customers.find(
        item => Number(item.customer_id) === customerId
    );

    const address = document.getElementById('customer-address');

    if (!customer) {
        address.textContent = 'Pilih pelanggan untuk melihat alamat.';
        return;
    }

    address.innerHTML = `
        <strong>${escapeHTML(customer.name)}</strong><br>
        ${escapeHTML(customer.phone || 'Nomor telepon belum tersedia')}<br>
        ${escapeHTML(customer.address || 'Alamat belum tersedia')}
    `;
}

// RINGKASAN CHECKOUT
function renderCheckoutSummary() {
    const container = document.getElementById('checkout-items');

    container.innerHTML = cart.map(item => `
        <div class="checkout-item">
            <div>
                <strong>${escapeHTML(item.name)}</strong>
                <small>${item.quantity} produk</small>
            </div>
            <span>${formatRupiah(item.price * item.quantity)}</span>
        </div>
    `).join('');

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity, 0
    );

    document.getElementById('checkout-total').textContent =
        formatRupiah(total);
}

// PROSES PESANAN
async function placeOrder() {
    const customerId = Number(
        document.getElementById('customer-select').value
    );

    const customer = customers.find(
        item => Number(item.customer_id) === customerId
    );

    if (!customer) {
        showToast('Silakan pilih pelanggan terlebih dahulu.', 'error');
        return;
    }

    if (!cart.length) {
        showToast('Keranjang belanja kosong.', 'error');
        return;
    }

    const button = document.getElementById('confirm-order-button');
    button.disabled = true;
    button.textContent = 'Memproses pesanan...';

    const orderedItems = cart.map(item => ({ ...item }));
    const total = orderedItems.reduce(
        (sum, item) => sum + item.price * item.quantity, 0
    );

    let successCount = 0;

    try {
        for (const item of orderedItems) {
            const response = await fetch(`${API_URL}/orders`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    customerId,
                    productId: item.productId,
                    quantity: item.quantity
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Pesanan gagal diproses.');
            }

            successCount++;
        }

        // Semua transaksi berhasil
        cart = [];
        updateCart();
        closeCheckout();

        showSuccessReceipt(customer, orderedItems, total);

    } catch (error) {
        // Hanya hapus item yang transaksinya sudah berhasil
        cart = orderedItems.slice(successCount);
        updateCart();
        renderCheckoutSummary();

        showToast(
            successCount > 0
                ? `${successCount} transaksi berhasil. Sisa pesanan gagal: ${error.message}`
                : error.message,
            'error'
        );

    } finally {
        button.disabled = false;
        button.textContent = 'Buat Pesanan';
    }
}

// TAMPILKAN BUKTI PESANAN BERHASIL
function showSuccessReceipt(customer, items, total) {
    document.getElementById('success-customer').textContent =
        customer.name;

    document.getElementById('success-date').textContent =
        new Date().toLocaleString('id-ID');

    document.getElementById('success-items').innerHTML =
        items.map(item => `
            <div class="receipt-row">
                <span>${escapeHTML(item.name)} × ${item.quantity}</span>
                <strong>${formatRupiah(item.price * item.quantity)}</strong>
            </div>
        `).join('');

    document.getElementById('success-total').textContent =
        formatRupiah(total);

    document.getElementById('success-modal').classList.add('show');
}

// TUTUP BUKTI PESANAN
function closeSuccess() {
    document.getElementById('success-modal').classList.remove('show');
    window.location.hash = 'home';
}

// TUTUP MODAL JIKA KLIK AREA LUAR
document.addEventListener('click', event => {
    if (event.target.id === 'cart-modal') closeCart();
    if (event.target.id === 'checkout-modal') closeCheckout();
});

// JALANKAN WEBSITE
document.addEventListener('DOMContentLoaded', () => {
    loadProducts();
    updateCart();
});

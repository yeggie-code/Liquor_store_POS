// ==== FIREBASE CONFIGURATION ====
// TODO: Replace this with your actual Firebase config from the Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyBDNwixK6q1JUbJyfrPZZycFnYodCQj_BE",
  authDomain: "tasrine-liquor-store.firebaseapp.com",
  databaseURL: "https://tasrine-liquor-store-default-rtdb.firebaseio.com",
  projectId: "tasrine-liquor-store",
  storageBucket: "tasrine-liquor-store.firebasestorage.app",
  messagingSenderId: "418583240320",
  appId: "1:418583240320:web:24c3ea57953d71d56dd065",
  measurementId: "G-JF771WJLNM"
};

// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const auth = firebase.auth();
const db = firebase.firestore();

// Enable robust offline persistence in Firebase!
db.enablePersistence()
  .catch((err) => {
      console.error("Offline persistence could not be enabled:", err);
  });

// ==== STATE & REALTIME SYNC ====
let products = [];
let transactions = [];
let cart = [];

// Listen for Realtime Products
db.collection("products").onSnapshot((snapshot) => {
    products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    updateDashboard();
    renderInventory();
    renderPOSProducts();
});

// Listen for Realtime Transactions
db.collection("transactions").orderBy("date", "desc").onSnapshot((snapshot) => {
    transactions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    updateDashboard();
    renderReports();
});

// ==== AUTHENTICATION LOGIC ====
const loginModal = document.getElementById('login-modal');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const userRoleDiv = document.querySelector('.user-role');

// Auth State Observer
auth.onAuthStateChanged((user) => {
    if (user) {
        loginModal.classList.remove('show');
        userRoleDiv.textContent = user.email;
    } else {
        loginModal.classList.add('show');
    }
});

// Login Handler
loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    // Default fallback to show UI since there are no real Firebase keys yet.
    if(firebaseConfig.apiKey === "YOUR_API_KEY") {
        console.warn("Using placeholder Firebase config. Bypassing auth for demo.");
        loginModal.classList.remove('show');
        userRoleDiv.textContent = email;
        return;
    }

    auth.signInWithEmailAndPassword(email, password)
        .catch((error) => {
            loginError.textContent = "Invalid credentials: " + error.message;
            loginError.style.display = 'block';
        });
});

// ---- Clock functionality ----
function updateClock() {
    const now = new Date();
    document.getElementById('clock').textContent = now.toLocaleTimeString();
}
setInterval(updateClock, 1000);
updateClock();

// ---- View Routing ----
const navLinks = document.querySelectorAll('.nav-links li');
const views = document.querySelectorAll('.view');
const pageTitle = document.getElementById('page-title');

navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        navLinks.forEach(nav => nav.classList.remove('active'));
        views.forEach(v => v.classList.remove('active-view'));
        
        link.classList.add('active');
        const viewId = link.getAttribute('data-view');
        document.getElementById(viewId).classList.add('active-view');
        
        const titleText = link.querySelector('.link_name').textContent;
        pageTitle.textContent = titleText;
    });
});

// ---- Utility Functions ----
function formatCurrency(amount) {
    return `KES ${Number(amount).toLocaleString()}`;
}

// ---- Dashboard Logic ----
function updateDashboard() {
    const todayStr = new Date().toDateString();
    
    const todaysTransactions = transactions.filter(t => new Date(t.date).toDateString() === todayStr);
    
    let todaySales = 0;
    let totalProfit = 0; 
    
    todaysTransactions.forEach(t => todaySales += t.total);
    transactions.forEach(t => totalProfit += t.profit);

    document.getElementById('dash-today-sales').textContent = formatCurrency(todaySales);
    document.getElementById('dash-total-profit').textContent = formatCurrency(totalProfit);
    document.getElementById('dash-total-products').textContent = products.length;
    
    const lowStockItems = products.filter(p => Number(p.stock) <= Number(p.lowStockAt));
    const lowStockElem = document.getElementById('dash-low-stock');
    lowStockElem.textContent = `${lowStockItems.length} Alerts`;
    
    const lowStockList = document.getElementById('low-stock-alerts');
    lowStockList.innerHTML = '';
    
    if (lowStockItems.length === 0) {
        lowStockList.innerHTML = `<li class="alert-item" style="border-left-color: var(--success); background: rgba(16, 185, 129, 0.1);">
                                    <span>All stock levels normal.</span>
                                  </li>`;
    } else {
        lowStockItems.forEach(item => {
            lowStockList.innerHTML += `
                <li class="alert-item">
                    <span class="item-name">${item.name}</span>
                    <span class="item-stock">${item.stock} in stock (Min: ${item.lowStockAt})</span>
                </li>`;
        });
    }

    const recentTxTableBody = document.querySelector('#recent-transactions-table tbody');
    recentTxTableBody.innerHTML = '';
    const recent = [...transactions].slice(0, 5); // already sorted desc
    
    if (recent.length === 0) {
        recentTxTableBody.innerHTML = `<tr><td colspan="3" style="text-align:center;">No recent transactions</td></tr>`;
    } else {
        recent.forEach(tx => {
            const time = new Date(tx.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            recentTxTableBody.innerHTML += `
                <tr>
                    <td>${time}</td>
                    <td>${tx.items.length} items</td>
                    <td style="color:var(--success); font-weight:bold;">${formatCurrency(tx.total)}</td>
                </tr>`;
        });
    }
}

// ---- Inventory Logic ----
const inventoryTableBody = document.querySelector('#inventory-table tbody');
const addProductBtn = document.getElementById('btn-add-product');
const productModal = document.getElementById('product-modal');
const closeModal = document.querySelector('.close-modal');
const productForm = document.getElementById('product-form');

function renderInventory() {
    const searchTerm = document.getElementById('inventory-search').value.toLowerCase();
    inventoryTableBody.innerHTML = '';
    
    const filtered = products.filter(p => p.name.toLowerCase().includes(searchTerm));
    
    filtered.forEach(p => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${p.name}</strong></td>
            <td><span class="badge badge-${p.category}">${p.category}</span></td>
            <td>
                <span class="${Number(p.stock) <= Number(p.lowStockAt) ? 'danger-text font-bold' : ''}">
                    ${p.stock}
                </span>
            </td>
            <td>${p.bp.toLocaleString()}</td>
            <td>${p.sp.toLocaleString()}</td>
            <td>
                <button class="btn btn-secondary btn-sm" onclick="editProduct('${p.id}')" style="padding:4px 8px; font-size:12px;">Edit</button>
                <button class="btn btn-danger-outline btn-sm" onclick="deleteProduct('${p.id}')" style="padding:4px 8px; font-size:12px; margin-left:4px;">Delete</button>
            </td>
        `;
        inventoryTableBody.appendChild(tr);
    });
}

document.getElementById('inventory-search').addEventListener('input', renderInventory);

addProductBtn.addEventListener('click', () => {
    productForm.reset();
    document.getElementById('product-id').value = '';
    document.getElementById('modal-title').textContent = 'Add New Product';
    productModal.classList.add('show');
});

closeModal.addEventListener('click', () => {
    productModal.classList.remove('show');
});

window.addEventListener('click', (e) => {
    if (e.target === productModal) productModal.classList.remove('show');
});

// Save Product to Firebase
productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if(firebaseConfig.apiKey === "YOUR_API_KEY") {
        alert("Firebase not configured! Add your keys to app.js to save products.");
        productModal.classList.remove('show');
        return;
    }

    const id = document.getElementById('product-id').value;
    const prodData = {
        name: document.getElementById('product-name').value,
        category: document.getElementById('product-category').value,
        stock: parseInt(document.getElementById('product-stock').value),
        lowStockAt: parseInt(document.getElementById('product-low-stock').value),
        bp: parseFloat(document.getElementById('product-bp').value),
        sp: parseFloat(document.getElementById('product-sp').value)
    };

    try {
        if (id) {
            await db.collection('products').doc(id).update(prodData);
        } else {
            await db.collection('products').add(prodData);
        }
        productModal.classList.remove('show');
    } catch(err) {
        console.error("Error saving product: ", err);
        alert("Action completed offline or failed. Data will sync automatically.");
        productModal.classList.remove('show');
    }
});

window.editProduct = function(id) {
    const product = products.find(p => p.id == id);
    if(product) {
        document.getElementById('product-id').value = product.id;
        document.getElementById('product-name').value = product.name;
        document.getElementById('product-category').value = product.category;
        document.getElementById('product-stock').value = product.stock;
        document.getElementById('product-low-stock').value = product.lowStockAt;
        document.getElementById('product-bp').value = product.bp;
        document.getElementById('product-sp').value = product.sp;
        
        document.getElementById('modal-title').textContent = 'Edit Product';
        productModal.classList.add('show');
    }
}

window.deleteProduct = async function(id) {
    if(confirm("Are you sure you want to delete this product?")) {
        if(firebaseConfig.apiKey !== "YOUR_API_KEY") {
            await db.collection('products').doc(id).delete();
        }
    }
}

// ---- POS Logic ----
let currentCategory = 'all';
const posGrid = document.getElementById('pos-products-grid');

document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentCategory = e.target.getAttribute('data-category');
        renderPOSProducts();
    });
});

document.getElementById('pos-search').addEventListener('input', renderPOSProducts);

function renderPOSProducts() {
    const search = document.getElementById('pos-search').value.toLowerCase();
    posGrid.innerHTML = '';
    
    products.forEach(p => {
        const matchesCategory = currentCategory === 'all' || p.category === currentCategory;
        const matchesSearch = p.name.toLowerCase().includes(search);
        
        if (matchesCategory && matchesSearch) {
            const outOfStock = Number(p.stock) <= 0;
            const card = document.createElement('div');
            card.className = `product-card ${outOfStock ? 'out-of-stock' : ''}`;
            card.onclick = () => !outOfStock && addToCart(p);
            
            card.innerHTML = `
                <h4>${p.name}</h4>
                <div class="price">${p.sp.toLocaleString()} KES</div>
                <div class="stock">${outOfStock ? 'Out of Stock' : p.stock + ' in stock'}</div>
            `;
            posGrid.appendChild(card);
        }
    });
}

function addToCart(product) {
    const cartItem = cart.find(c => c.id === product.id);
    if (cartItem) {
        if (cartItem.qty < product.stock) {
            cartItem.qty++;
        } else {
            alert(`Only ${product.stock} available!`);
            return;
        }
    } else {
        cart.push({ ...product, qty: 1 });
    }
    renderCart();
}

function updateCartQty(id, delta) {
    const item = cart.find(c => c.id === id);
    if (!item) return;
    
    const product = products.find(p => p.id === id);
    
    if (delta > 0 && item.qty >= product.stock) {
        alert("Cannot add beyond available stock.");
        return;
    }
    
    item.qty += delta;
    if (item.qty <= 0) {
        cart = cart.filter(c => c.id !== id);
    }
    renderCart();
}

function renderCart() {
    const cartItemsDiv = document.getElementById('cart-items');
    cartItemsDiv.innerHTML = '';
    let subtotal = 0;
    
    if (cart.length === 0) {
        cartItemsDiv.innerHTML = `<div class="empty-cart-msg">Cart is empty.</div>`;
        document.getElementById('btn-checkout').disabled = true;
    } else {
        document.getElementById('btn-checkout').disabled = false;
        cart.forEach(item => {
            const itemTotal = item.sp * item.qty;
            subtotal += itemTotal;
            
            cartItemsDiv.innerHTML += `
                <div class="cart-item">
                    <div class="cart-item-info">
                        <h4>${item.name}</h4>
                        <div class="price">${item.sp.toLocaleString()} KES</div>
                    </div>
                    <div class="cart-item-actions">
                        <button class="qty-btn" onclick="updateCartQty('${item.id}', -1)">-</button>
                        <span>${item.qty}</span>
                        <button class="qty-btn" onclick="updateCartQty('${item.id}', 1)">+</button>
                    </div>
                </div>
            `;
        });
    }
    document.getElementById('cart-subtotal').textContent = formatCurrency(subtotal);
    document.getElementById('cart-total').textContent = formatCurrency(subtotal);
}

document.getElementById('btn-clear-cart').addEventListener('click', () => {
    cart = [];
    renderCart();
});

// Process Firebase Sale
document.getElementById('btn-checkout').addEventListener('click', async () => {
    if (cart.length === 0) return;
    if(firebaseConfig.apiKey === "YOUR_API_KEY") {
        alert("Firebase not configured! Configure app.js to process sales.");
        return;
    }
    
    let saleProfit = 0;
    let saleTotal = 0;
    
    // Batch write to update all stock counts at once safely
    const batch = db.batch();
    
    cart.forEach(item => {
        saleTotal += (item.qty * item.sp);
        saleProfit += (item.qty * (item.sp - item.bp));
        
        // Deduct stock
        const productRef = db.collection('products').doc(item.id);
        const newStock = item.stock - item.qty;
        batch.update(productRef, { stock: newStock });
    });
    
    const transactionData = {
        date: new Date().toISOString(),
        items: [...cart],
        total: saleTotal,
        profit: saleProfit
    };
    
    // Add transaction document
    const rxnRef = db.collection('transactions').doc();
    batch.set(rxnRef, transactionData);
    
    try {
        await batch.commit();
        cart = [];
        renderCart();
        alert("Transaction Successful! Stock updated.");
    } catch(err) {
        console.error("Sale commit Error: ", err);
        alert("Sale saved locally. It will sync to cloud when internet returns.");
        // Clear cart anyway, firestore offline handles the retry
        cart = [];
        renderCart();
    }
});

// ==== Reports View Logic ====
function renderReports() {
    const tableBody = document.querySelector('#all-transactions-table tbody');
    tableBody.innerHTML = '';
    
    if (transactions.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="5" style="text-align:center;">No transactions recorded yet</td></tr>`;
        return;
    }
    
    transactions.forEach(tx => {
        const dateStr = new Date(tx.date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
        let itemsStr = tx.items.map(i => `${i.qty}x ${i.name}`).join(', ');
        if(itemsStr.length > 50) itemsStr = itemsStr.substring(0, 48) + '...';
        
        tableBody.innerHTML += `
            <tr>
                <td>${dateStr}</td>
                <td style="color:var(--text-muted); font-family:var(--font-heading);">${tx.id.substring(0,8)}</td>
                <td><small>${itemsStr}</small></td>
                <td style="color:var(--success); font-weight:bold;">${formatCurrency(tx.total)}</td>
                <td style="color:var(--primary); font-weight:bold;">${formatCurrency(tx.profit)}</td>
            </tr>
        `;
    });
}

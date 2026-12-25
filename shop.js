// ============================================
//  WILDERO SHOP – shop.js
// ============================================

// ---------- Product Catalogue ----------
let PRODUCTS = {};

// Supabase Init
const supabaseUrl = 'https://ttwyryduxqfssyetqhxw.supabase.co'.trim();
// Čistíme klíč od případných skrytých uvozovek z proměnných nebo kopírování
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR0d3lyeWR1eHFmc3N5ZXRxaHh3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ1MzU1ODcsImV4cCI6MjA4MDExMTU4N30.FvW-ejXi8XC4juPYKZkW2lS0CL6ui8bmP9mJblxGvp8'.replace(/^["']|["']$/g, '').trim();
const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);

// Force scroll to top on refresh
if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
}
window.scrollTo(0, 0);
if (window.location.hash) {
    window.history.replaceState(null, null, window.location.pathname);
}

// ---------- Cart State ----------
let cart = JSON.parse(localStorage.getItem('wildero_cart') || '{}');

// Helper to remove accents for filtering
function slugify(text) {
    if (!text) return "";
    return text.toString().toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
}

// ---------- DOM References ----------
const cartDrawer = document.getElementById('cart-drawer');
const cartOverlay = document.getElementById('cart-overlay');
const cartClose = document.getElementById('cart-close');
const cartFab = document.getElementById('cart-fab');
const cartFabCount = document.getElementById('cart-fab-count');
const cartBody = document.getElementById('cart-body');
const cartEmpty = document.getElementById('cart-empty');
const cartItemsList = document.getElementById('cart-items');
const cartFooter = document.getElementById('cart-footer');
const cartTotalPrice = document.getElementById('cart-total-price');
const cartShippingNote = document.getElementById('cart-shipping-note');

// ---------- Open / Close Cart ----------
function openCart() {
    cartDrawer.classList.add('open');
    cartOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeCart() {
    cartDrawer.classList.remove('open');
    cartOverlay.classList.remove('active');
    document.body.style.overflow = '';
}

cartFab.addEventListener('click', openCart);
cartClose.addEventListener('click', closeCart);
cartOverlay.addEventListener('click', closeCart);

// ---------- Add to Cart ----------
function addToCart(productId) {
    const product = PRODUCTS[productId];
    if (!product) return;

    if (!cart[productId]) {
        cart[productId] = 0;
    }
    cart[productId]++;
    saveCart();
    renderCart();
    showAddFeedback(productId);
    openCart();
}

function showAddFeedback(productId) {
    const btn = document.getElementById(`btn-${productId}`);
    if (!btn) return;
    const original = btn.textContent;
    btn.textContent = '✓ Přidáno!';
    btn.classList.add('added');
    setTimeout(() => {
        btn.textContent = original;
        btn.classList.remove('added');
    }, 1800);
}

// ---------- Remove / Change Qty ----------
function removeFromCart(productId) {
    delete cart[productId];
    saveCart();
    renderCart();
}

function changeQty(productId, delta) {
    if (!cart[productId]) return;
    cart[productId] = Math.max(0, cart[productId] + delta);
    if (cart[productId] === 0) {
        delete cart[productId];
    }
    saveCart();
    renderCart();
}

// ---------- Save Cart ----------
function saveCart() {
    localStorage.setItem('wildero_cart', JSON.stringify(cart));
}

// ---------- Render Cart ----------
function renderCart() {
    const itemCount = Object.values(cart).reduce((a, b) => a + b, 0);
    const total = Object.entries(cart).reduce((sum, [id, qty]) => {
        return sum + (PRODUCTS[id]?.price || 0) * qty;
    }, 0);

    // FAB count
    if (itemCount > 0) {
        cartFabCount.textContent = itemCount;
        cartFabCount.style.display = 'inline-flex';
    } else {
        cartFabCount.style.display = 'none';
    }

    // Empty/items toggle
    if (itemCount === 0) {
        cartEmpty.style.display = 'block';
        cartItemsList.style.display = 'none';
        cartFooter.style.display = 'none';
    } else {
        cartEmpty.style.display = 'none';
        cartItemsList.style.display = 'flex';
        cartFooter.style.display = 'block';

        // Render items
        cartItemsList.innerHTML = '';
        Object.entries(cart).forEach(([id, qty]) => {
            const product = PRODUCTS[id];
            if (!product || qty <= 0) return;

            const li = document.createElement('li');
            li.className = 'cart-item';
            li.innerHTML = `
                <img class="cart-item__img" src="${product.img}" alt="${product.name}">
                <div class="cart-item__info">
                    <div class="cart-item__name">${product.name}</div>
                    <div class="cart-item__price">${product.price * qty} Kč</div>
                    <div class="cart-item__qty">
                        <button onclick="changeQty('${id}', -1)" aria-label="Ubrat">−</button>
                        <span>${qty}</span>
                        <button onclick="changeQty('${id}', 1)" aria-label="Přidat">+</button>
                    </div>
                </div>
                <button class="cart-item__remove" onclick="removeFromCart('${id}')" aria-label="Odebrat">×</button>
            `;
            cartItemsList.appendChild(li);
        });

        // Total
        cartTotalPrice.textContent = `${total} Kč`;

        // Shipping note
        const freeFrom = SHIPPING?.free_shipping_from ?? null;
        if (freeFrom === null) {
            cartShippingNote.textContent = '';
        } else if (total >= freeFrom) {
            cartShippingNote.textContent = '🌲 Doprava zdarma!';
        } else {
            cartShippingNote.textContent = `Přidejte zboží za ${freeFrom - total} Kč a máte dopravu zdarma.`;
        }
    }
}

// ---------- Doprava (ceník z administrace, tabulka shop_settings) ----------
let SHIPPING = null; // null = ceník se nenačetl, platí ceny z HTML a doprava zdarma se neslibuje

async function loadShipping() {
    const { data, error } = await supabaseClient.from('shop_settings').select('*').single();
    if (error) {
        console.error('Ceník dopravy se nepodařilo načíst:', error);
        return;
    }
    SHIPPING = data;

    const names = { zasilkovna: 'Zásilkovna', posta: 'Česká pošta', osobni: 'Osobní předání' };
    document.querySelectorAll('#cust-shipping option').forEach(option => {
        const price = data[`price_${option.value}`];
        option.dataset.price = price;
        option.textContent = `${names[option.value]} (${price} Kč)`;
    });

    const fromText = document.getElementById('shipping-from-text');
    if (fromText) fromText.textContent = `Doprava od ${Math.min(data.price_zasilkovna, data.price_posta)} Kč`;
    const freeItem = document.getElementById('free-shipping-item');
    if (freeItem) {
        const on = data.free_shipping_from !== null;
        freeItem.hidden = !on;
        freeItem.style.display = on ? '' : 'none';
        if (on) document.getElementById('free-shipping-title').textContent = `Doprava zdarma od ${data.free_shipping_from} Kč`;
    }
    renderCart();
    updateOrderSummary();
}

function getShippingCost(itemsTotal) {
    const freeFrom = SHIPPING?.free_shipping_from ?? null;
    if (freeFrom !== null && itemsTotal >= freeFrom) return 0;
    const select = document.getElementById('cust-shipping');
    return parseInt(select?.options[select.selectedIndex]?.dataset.price || '79', 10);
}

// ---------- Checkout Navigation ----------
function showCheckoutForm() {
    if (Object.keys(cart).length === 0) {
        alert("Váš košík je prázdný. Přidejte prosím nejprve nějaké produkty.");
        return;
    }
    document.getElementById('cart-summary-step').style.display = 'none';
    document.getElementById('cart-footer').style.display = 'none'; // skryjeme footer úplně
    document.getElementById('cart-items-step').style.display = 'none';
    const checkoutStep = document.getElementById('cart-checkout-step');
    if (checkoutStep) checkoutStep.style.display = 'block';
    const drawerTitle = document.querySelector('.cart-drawer__title');
    if (drawerTitle) drawerTitle.innerText = 'Doprava a platba';
    updateOrderSummary();
    // Scrollneme na vrch košíku
    const body = document.getElementById('cart-body');
    if (body) body.scrollTop = 0;
}

function hideCheckoutForm() {
    document.getElementById('cart-items-step').style.display = 'block';
    const checkoutStep = document.getElementById('cart-checkout-step');
    if (checkoutStep) checkoutStep.style.display = 'none';
    document.getElementById('cart-footer').style.display = 'block';
    document.getElementById('cart-summary-step').style.display = 'block';
    const drawerTitle = document.querySelector('.cart-drawer__title');
    if (drawerTitle) drawerTitle.innerText = '🛒 Váš košík';
}

function resetCartUI() {
    document.getElementById('cart-items-step').style.display = 'block';
    const checkoutStep = document.getElementById('cart-checkout-step');
    if (checkoutStep) checkoutStep.style.display = 'none';
    const successStep = document.getElementById('cart-success-step');
    if (successStep) successStep.style.display = 'none';
    document.getElementById('cart-footer').style.display = 'block';
    document.getElementById('cart-summary-step').style.display = 'block';
    const drawerTitle = document.querySelector('.cart-drawer__title');
    if (drawerTitle) drawerTitle.innerText = '🛒 Váš košík';
    const form = document.getElementById('checkout-form');
    if (form) form.reset();
}

// Aktualizace souhrnu objednavky (zobrazi zbozi + doprava + total)
function updateOrderSummary() {
    const itemsTotal = Object.entries(cart).reduce((sum, [id, qty]) => {
        return sum + (PRODUCTS[id]?.price || 0) * qty;
    }, 0);

    const shippingCost = getShippingCost(itemsTotal);
    const grandTotal = itemsTotal + shippingCost;

    const el = (id) => document.getElementById(id);
    if (el('summary-items-price')) el('summary-items-price').textContent = `${itemsTotal}\u00a0K\u010d`;
    if (el('summary-shipping-price')) el('summary-shipping-price').textContent = shippingCost === 0 ? 'Zdarma' : `${shippingCost}\u00a0K\u010d`;
    if (el('summary-total-price')) el('summary-total-price').textContent = `${grandTotal}\u00a0K\u010d`;
}

// --- Packeta (Zásilkovna) Integration ---
function togglePacketaWidget() {
    const shippingSelect = document.getElementById('cust-shipping');
    const packetaContainer = document.getElementById('packeta-widget-container');
    if (shippingSelect && packetaContainer) {
        if (shippingSelect.value === 'zasilkovna') {
            packetaContainer.style.display = 'flex';
        } else {
            packetaContainer.style.display = 'none';
        }
    }
}

    function openPacketaWidget() {
        const packetaApiKey = "f425b0af33dc5aa1"; // Zákazník si doplní svůj Zásilkovna API klíč
        Packeta.Widget.pick(packetaApiKey, function(point) {
        if (point) {
            // Uložení dat pobočky
            document.getElementById('packeta-point-id').value = point.id;
            document.getElementById('packeta-point-name').value = point.name;
            
            // Zobrazení v UI
            const infoDiv = document.getElementById('packeta-point-info');
            infoDiv.textContent = `Vybráno: ${point.name} (${point.id})`;
            infoDiv.style.display = 'block';
        }
    }, { country: "cz", language: "cs" });
}

// Inicializace stavu při načtení
setTimeout(togglePacketaWidget, 100);

// Odeslání objednávky (pokladna)
async function submitOrder(e) {
    e.preventDefault();
    
    if (Object.keys(cart).length === 0) {
        alert("Váš košík je prázdný. Přidejte prosím nejprve nějaké produkty.");
        return;
    }
    
    const btnSubmit = document.getElementById('btn-order-submit');
    const originalText = btnSubmit.innerText;
    btnSubmit.disabled = true;
    btnSubmit.innerText = 'Odesílám...';
    
    const paymentMethod = document.getElementById('cust-payment')?.value || 'dobirka';

    const currentOrderItems = Object.entries(cart).map(([id, qty]) => {
        const p = PRODUCTS[id];
        return {
            id: id,
            qty: qty,
            price: p?.price || 0
        };
    });
    
    const itemsTotal = currentOrderItems.reduce((sum, item) => sum + (item.price * item.qty), 0);

    // Kdyby se ceník dopravy mezitím změnil, zákazník nejdřív uvidí novou cenu
    const shownShipping = getShippingCost(itemsTotal);
    await loadShipping();
    const shippingCost = getShippingCost(itemsTotal);
    if (shippingCost !== shownShipping) {
        alert('Cena dopravy se právě změnila. Zkontrolujte prosím celkovou cenu a objednávku odešlete znovu.');
        btnSubmit.disabled = false;
        btnSubmit.innerText = originalText;
        return;
    }
    const totalPrice = itemsTotal + shippingCost;

    try {
        // Vyčistíme položky a ujistíme se, že jsou to čisté objekty
        const finalItems = Object.entries(cart).map(([id, qty]) => {
            const p = PRODUCTS[id];
            return {
                id: String(id),
                name: String(p?.name || 'Neznámý produkt'),
                qty: Number(qty),
                price: Number(p?.price || 0)
            };
        });

        let shippingMethod = document.getElementById('cust-shipping').value;
        let finalAddress = document.getElementById('cust-address').value;
        
        if (shippingMethod === 'zasilkovna') {
            const packetaId = document.getElementById('packeta-point-id').value;
            const packetaName = document.getElementById('packeta-point-name').value;
            if (!packetaId) {
                alert('Prosím vyberte výdejní místo Zásilkovny.');
                btnSubmit.disabled = false;
                btnSubmit.innerText = 'Objednat s povinností platby';
                return;
            }
            // Přidáme informaci o pobočce k dodací adrese
            finalAddress += `\n\nZásilkovna: ${packetaName} (ID: ${packetaId})`;
        }

        const finalPayload = {
            customer_name: document.getElementById('cust-name').value,
            customer_email: document.getElementById('cust-email').value,
            customer_phone: document.getElementById('cust-phone').value,
            address: finalAddress,
            delivery_method: shippingMethod,
            payment_method: paymentMethod,
            shipping_cost: shippingCost,
            total_price: Number(totalPrice),
            items: finalItems, 
            status: 'new'
        };

        // ID objednávky vytváříme už v prohlížeči – objednávky nejsou veřejně čitelné.
        // Ceny a celková částka se z bezpečnostních důvodů přepočítají v databázi.
        finalPayload.id = crypto.randomUUID();
        const { error } = await supabaseClient
            .from('orders')
            .insert([finalPayload]);

        if (error) {
            console.error("Supabase Error Object:", error);
            throw error;
        }

        const insertedOrder = { id: finalPayload.id };
        
        // Pokud je zvolen GoPay, vyvolej Edge Function
        if (paymentMethod === 'gopay') {
            const { data: gopayData, error: gopayError } = await supabaseClient.functions.invoke('create-gopay-order', {
                body: { orderId: insertedOrder.id }
            });

            if (gopayError || !gopayData?.gw_url) {
                throw new Error(gopayError?.message || 'Nepodařilo se vytvořit GoPay platbu.');
            }

            // Přesměruj na platební bránu
            window.location.href = gopayData.gw_url;
            return;
        }
        
        // Pro dobírku nebo převod rovnou odešleme potvrzovací e-mail
        try {
            await supabaseClient.functions.invoke('shop-order-email', {
                body: { orderId: insertedOrder.id }
            });
        } catch (emailErr) {
            console.error("Chyba při odesílání e-mailu:", emailErr);
        }

        // Úspěch (dobírka nebo převod)
        cart = {};
        saveCart();
        renderCart();
        
        const checkoutStep = document.getElementById('cart-checkout-step');
        if (checkoutStep) checkoutStep.style.display = 'none';
        const successStep = document.getElementById('cart-success-step');
        if (successStep) successStep.style.display = 'block';
        const drawerTitle = document.querySelector('.cart-drawer__title');
        if (drawerTitle) drawerTitle.innerText = 'Vše v pořádku!';
        
    } catch (err) {
        console.error("Chyba při odesílání objednávky:", err);
        
        alert('Omlouváme se, objednávku se nepodařilo odeslat. Zkuste to prosím znovu nebo nás kontaktujte na e-mailu.');
        btnSubmit.disabled = false;
        btnSubmit.innerText = 'Zkusit znovu odeslat';
    }
}

// ---------- Filter Products ----------
function initFilters() {
    const filterBtns = document.querySelectorAll('.shop-filter-btn');
    const shopCards = document.querySelectorAll('.shop-card');
    const shopEmpty = document.getElementById('shop-empty');

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Update active button
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const filter = slugify(btn.dataset.filter);
            let visibleCount = 0;

            shopCards.forEach(card => {
                const cats = card.dataset.category || '';
                if (filter === 'all' || cats.includes(filter)) {
                    card.style.display = '';
                    card.style.animation = 'none';
                    // Trigger reflow for re-animation
                    void card.offsetWidth;
                    card.style.animation = 'fadeCardIn 0.4s ease forwards';
                    visibleCount++;
                } else {
                    card.style.display = 'none';
                }
            });

            // Show/hide empty state
            shopEmpty.style.display = visibleCount === 0 ? 'block' : 'none';
        });
    });
}

// Inject card animation
const style = document.createElement('style');
style.textContent = `
    @keyframes fadeCardIn {
        from { opacity: 0; transform: translateY(12px); }
        to { opacity: 1; transform: translateY(0); }
    }
`;
document.head.appendChild(style);

// ---------- Smooth scroll for hero CTA ----------
document.querySelector('.shop-btn-scroll')?.addEventListener('click', (e) => {
    e.preventDefault();
    const target = document.getElementById('produkty');
    if (target) {
        const offset = target.getBoundingClientRect().top + window.scrollY - 140;
        window.scrollTo({ top: offset, behavior: 'smooth' });
    }
});

// Karty „Balíčky výprav“ prodávají skutečný produkt z databáze. Když zrovna není v nabídce,
// tlačítko se vypne (objednávka by jinak skončila chybou).
const PACKAGES = { 'balicek-start': 'startovni balicek', 'balicek-rodina': 'rodinny balicek' };

function linkPackages(products) {
    Object.entries(PACKAGES).forEach(([key, name]) => {
        const btn = document.querySelector(`.shop-package button[onclick*="${key}"]`);
        if (!btn) return;
        const product = products.find(p => slugify(p.title).startsWith(name));
        if (product) {
            btn.setAttribute('onclick', `addToCart('${product.id}')`);
            const price = btn.parentElement.querySelector('.shop-package__price');
            if (price && price.lastChild) price.lastChild.textContent = ` ${product.price} Kč`;
        } else {
            btn.disabled = true;
            btn.style.opacity = '0.55';
            btn.style.cursor = 'default';
            btn.textContent = 'Připravujeme';
        }
    });
    // z košíku zmizí to, co už v nabídce není
    Object.keys(cart).forEach(id => { if (!PRODUCTS[id]) delete cart[id]; });
    saveCart();
}

// ---------- Load Shop from Supabase ----------
async function loadShop() {
    try {
        const { data, error } = await supabaseClient.from('products').select('*').eq('status', 'active').order('created_at', { ascending: true });
        if (error) throw error;
        
        PRODUCTS = {};
        const grid = document.getElementById('shop-grid');
        grid.innerHTML = '';
        
        data.forEach(p => {
            const productImages = Array.isArray(p.images) ? p.images : (p.images ? [p.images] : []);
            
            PRODUCTS[p.id] = {
                name: p.title,
                price: p.price,
                img: productImages.length > 0 ? productImages[0] : 'shop_bag.png',
                desc: p.description,
                fullDesc: p.full_description,
                cat: slugify(p.category),
                stock: p.stock,
                images: productImages
            };
            
            const mainImg = PRODUCTS[p.id].img;
            const article = document.createElement('article');
            article.className = 'shop-card';
            article.dataset.category = PRODUCTS[p.id].cat;
            article.id = `product-${p.id}`;
            
            // Multiple image indicator
            const galleryBadge = productImages.length > 1 
                ? `<div class="shop-card__gallery-badge" title="Více fotografií">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
                    <span>${productImages.length}</span>
                   </div>` 
                : '';

            article.innerHTML = `
                <div class="shop-card__img-wrap" style="cursor: pointer;" onclick="openProductModal('${p.id}')">
                    ${galleryBadge}
                    <img src="${mainImg}" alt="${p.title}" class="shop-card__img">
                    <div class="shop-card__overlay">
                        <button class="btn btn--primary" style="pointer-events: none;">Zobrazit detaily</button>
                    </div>
                </div>
                <div class="shop-card__body">
                    <span class="shop-card__cat">${p.category || 'Produkt'}</span>
                    <h2 class="shop-card__title" style="cursor: pointer;" onclick="openProductModal('${p.id}')">${p.title}</h2>
                    <p class="shop-card__desc">${p.description ? p.description.substring(0, 100) + '...' : ''}</p>
                    <div class="shop-card__footer">
                        <div class="shop-card__price">
                            <span class="shop-card__price-current">${p.price} Kč</span>
                        </div>
                        <button class="btn btn--primary shop-card__btn" onclick="addToCart('${p.id}')" id="btn-${p.id}">Koupit</button>
                    </div>
                </div>
            `;
            grid.appendChild(article);
        });
        
        linkPackages(data);
        initFilters(); // Musíme reinicializovat filtry po vytvoření DOM
        renderCart();  // Re-render košíku, protože tam může být staré ID
    } catch (err) {
        console.error("Chyba při načítání produktů ze Supabase:", err);
    }
}

// ---------- Product Modal Logic ----------
function openProductModal(id) {
    const p = PRODUCTS[id];
    if (!p) return;
    
    document.getElementById('modal-title').innerText = p.name;
    document.getElementById('modal-category').innerText = p.images.length > 1 ? `${p.cat} • Galerie` : p.cat;
    
    // Použijeme fullDesc pokud existuje, jinak desc
    const finalDesc = (p.fullDesc && p.fullDesc.trim() !== '') ? p.fullDesc : p.desc;
    document.getElementById('modal-desc').innerHTML = finalDesc ? finalDesc.replace(/\n/g, '<br>') : 'Tento produkt zatím nemá podrobný popis.';
    document.getElementById('modal-price').innerText = `${p.price} Kč`;
    
    // Logika zobrazení skladu podle rozsahu (obfuscace počtu kusů)
    const stockEl = document.getElementById('modal-stock-text');
    const stock = Number(p.stock) || 0;
    
    let stockLabel = "";
    if (stock <= 0) {
        stockLabel = "Není skladem";
        stockEl.style.color = "#e53e3e"; // Red for out of stock
    } else if (stock === 1) {
        stockLabel = "1 ks skladem";
        stockEl.style.color = "#718096";
    } else if (stock >= 2 && stock <= 5) {
        stockLabel = "3–5 kusů skladem"; // Grouping 2 into this bucket as requested for a general feel
        stockEl.style.color = "#718096";
    } else {
        stockLabel = "Víc jak 5 kusů skladem";
        stockEl.style.color = "#718096";
    }
    
    stockEl.innerText = stockLabel;
    
    // Reset a kontrola scrollování pro indikátor
    const descBox = document.getElementById('modal-desc');
    const indicator = document.getElementById('modal-scroll-indicator');
    const descWrap = document.querySelector('.product-modal__desc-wrap');
    
    descBox.scrollTop = 0;
    
    setTimeout(() => {
        const hasOverflow = descBox.scrollHeight > descBox.clientHeight;
        indicator.style.display = hasOverflow ? 'flex' : 'none';
        
        // Přidání třídy pro fade-out efekt pouze při overflow
        if (hasOverflow) {
            descWrap.classList.add('has-overflow');
        } else {
            descWrap.classList.remove('has-overflow');
        }
    }, 50);
    
    descBox.onscroll = () => {
        const isBottom = descBox.scrollHeight - descBox.scrollTop <= descBox.clientHeight + 20;
        indicator.style.opacity = isBottom ? '0' : '0.8';
        indicator.style.pointerEvents = 'none';
    };
    
    document.getElementById('modal-add-cart').onclick = () => {
        addToCart(id);
        closeProductModal();
    };
    
    const mainImg = document.getElementById('modal-main-img');
    const thumbsContainer = document.getElementById('modal-thumbnails');
    
    mainImg.src = p.images.length > 0 ? p.images[0] : 'public/placeholder.png';
    thumbsContainer.innerHTML = '';
    
    if (p.images.length > 1) {
        p.images.forEach((imgUrl, i) => {
            const thumb = document.createElement('img');
            thumb.src = imgUrl;
            thumb.className = 'product-modal-thumb' + (i === 0 ? ' active' : '');
            thumb.onclick = () => {
                mainImg.src = imgUrl;
                document.querySelectorAll('.product-modal-thumb').forEach(t => t.classList.remove('active'));
                thumb.classList.add('active');
            };
            thumbsContainer.appendChild(thumb);
        });
        
        // Zobrazení šipek pokud je více než 4 obrázky (nebo dle potřeby)
        const prevBtn = document.getElementById('modal-prev');
        const nextBtn = document.getElementById('modal-next');
        if (prevBtn && nextBtn) {
            if (p.images.length > 1) {
                prevBtn.style.display = 'flex';
                nextBtn.style.display = 'flex';
            } else {
                prevBtn.style.display = 'none';
                nextBtn.style.display = 'none';
            }
        }
    } else {
        const prevBtn = document.getElementById('modal-prev');
        const nextBtn = document.getElementById('modal-next');
        if (prevBtn) prevBtn.style.display = 'none';
        if (nextBtn) nextBtn.style.display = 'none';
    }
    
    document.getElementById('product-detail-modal').style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeProductModal() {
    document.getElementById('product-detail-modal').style.display = 'none';
    document.body.style.overflow = '';
}

// Umožní zavřít modál kliknutím mimo obsah
document.getElementById('product-detail-modal')?.addEventListener('click', function(e) {
    if (e.target === this) {
        closeProductModal();
    }
});

// Ovládání šipek galerie
document.getElementById('modal-prev')?.addEventListener('click', () => {
    const container = document.getElementById('modal-thumbnails');
    container.scrollBy({ left: -100, behavior: 'smooth' });
});

document.getElementById('modal-next')?.addEventListener('click', () => {
    const container = document.getElementById('modal-thumbnails');
    container.scrollBy({ left: 100, behavior: 'smooth' });
});

// ---------- INIT ----------
loadShop();
loadShipping();

// Check for GoPay redirect return
window.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'success') {
        cart = {};
        saveCart();
        openCart();
        document.getElementById('cart-items-step').style.display = 'none';
        document.getElementById('cart-footer').style.display = 'none';
        
        const successStep = document.getElementById('cart-success-step');
        if (successStep) {
            successStep.style.display = 'block';
            successStep.innerHTML = `
                <div style="color:var(--color-primary); display:flex; justify-content:center; margin-bottom:1rem;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                        <polyline points="22 4 12 14.01 9 11.01"></polyline>
                    </svg>
                </div>
                <h3 style="color:var(--color-primary);">Děkujeme za objednávku!</h3>
                <p style="font-size:0.9rem; margin-bottom:1.5rem;">Jakmile GoPay platbu potvrdí, pošleme vám potvrzení na e-mail. Pokud jste platbu zrušili nebo e-mail nepřijde, napište nám na ahoj@wildero.cz.</p>
                <button class="btn btn--secondary" onclick="closeCart(); resetCartUI(); window.history.replaceState({}, '', window.location.pathname);">Zavřít</button>
            `;
        }
        const drawerTitle = document.querySelector('.cart-drawer__title');
        if (drawerTitle) drawerTitle.innerText = 'Objednávka přijata';
    }
});

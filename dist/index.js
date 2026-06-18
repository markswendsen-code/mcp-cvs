#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_js_1 = require("@modelcontextprotocol/sdk/server/index.js");
const stdio_js_1 = require("@modelcontextprotocol/sdk/server/stdio.js");
const types_js_1 = require("@modelcontextprotocol/sdk/types.js");
const browser_js_1 = require("./browser.js");
const session_js_1 = require("./session.js");
// ─── Server setup ─────────────────────────────────────────────────────────────
const server = new index_js_1.Server({ name: "cvs", version: "0.1.0" }, { capabilities: { tools: {} } });
// ─── Tool definitions ─────────────────────────────────────────────────────────
server.setRequestHandler(types_js_1.ListToolsRequestSchema, async () => ({
    tools: [
        {
            name: "status",
            description: "Check CVS authentication status, session info, and preferred store",
            inputSchema: { type: "object", properties: {}, required: [] },
        },
        {
            name: "login",
            description: "Authenticate with CVS account using email and password via browser automation",
            inputSchema: {
                type: "object",
                properties: {
                    email: { type: "string", description: "CVS account email" },
                    password: { type: "string", description: "CVS account password" },
                    headless: {
                        type: "boolean",
                        description: "Run browser in headless mode (default: true). Set false to see browser window.",
                    },
                },
                required: ["email", "password"],
            },
        },
        {
            name: "logout",
            description: "Clear CVS session and stored cookies",
            inputSchema: { type: "object", properties: {}, required: [] },
        },
        {
            name: "search",
            description: "Search CVS products and medications by query with optional filters",
            inputSchema: {
                type: "object",
                properties: {
                    query: { type: "string", description: "Search term (e.g., 'ibuprofen', 'vitamin c')" },
                    category: {
                        type: "string",
                        description: "Category filter (e.g., 'vitamins', 'cold-flu', 'beauty')",
                    },
                    min_price: { type: "number", description: "Minimum price filter" },
                    max_price: { type: "number", description: "Maximum price filter" },
                    limit: {
                        type: "number",
                        description: "Maximum number of results (default: 10, max: 24)",
                    },
                },
                required: ["query"],
            },
        },
        {
            name: "get_product",
            description: "Get detailed CVS product information by URL or product ID",
            inputSchema: {
                type: "object",
                properties: {
                    url: {
                        type: "string",
                        description: "Full CVS product URL",
                    },
                    product_id: {
                        type: "string",
                        description: "CVS product ID (alternative to URL)",
                    },
                },
            },
        },
        {
            name: "check_prescription_status",
            description: "Check the status of prescriptions in your CVS pharmacy account",
            inputSchema: {
                type: "object",
                properties: {
                    rx_number: {
                        type: "string",
                        description: "Prescription (Rx) number to check (optional — omit to list all)",
                    },
                },
            },
        },
        {
            name: "refill_prescription",
            description: "Request a prescription refill at CVS pharmacy (irreversible commitment). Requires confirm=true to submit; otherwise returns a preview without submitting.",
            inputSchema: {
                type: "object",
                properties: {
                    rx_number: {
                        type: "string",
                        description: "Prescription (Rx) number to refill",
                    },
                    confirm: {
                        type: "boolean",
                        description: "Must be true to actually submit the refill. Defaults to false (preview only).",
                    },
                },
                required: ["rx_number"],
            },
        },
        {
            name: "add_to_cart",
            description: "Add a CVS product to the cart",
            inputSchema: {
                type: "object",
                properties: {
                    url: { type: "string", description: "CVS product URL" },
                    product_id: { type: "string", description: "CVS product ID" },
                    quantity: { type: "number", description: "Quantity to add (default: 1)" },
                },
            },
        },
        {
            name: "view_cart",
            description: "View current CVS cart contents and totals",
            inputSchema: { type: "object", properties: {}, required: [] },
        },
        {
            name: "remove_from_cart",
            description: "Remove a specific item from the CVS cart",
            inputSchema: {
                type: "object",
                properties: {
                    item_index: {
                        type: "number",
                        description: "1-based index of the item to remove (from view_cart results)",
                    },
                    product_name: {
                        type: "string",
                        description: "Partial name of the product to remove (alternative to index)",
                    },
                },
            },
        },
        {
            name: "set_store",
            description: "Set preferred CVS store location by ZIP code or store ID",
            inputSchema: {
                type: "object",
                properties: {
                    zip_code: { type: "string", description: "ZIP code to find nearby CVS stores" },
                    store_id: { type: "string", description: "Specific CVS store ID (alternative to ZIP)" },
                },
            },
        },
        {
            name: "check_store_availability",
            description: "Check if a product is available at a CVS store location",
            inputSchema: {
                type: "object",
                properties: {
                    url: { type: "string", description: "CVS product URL" },
                    product_id: { type: "string", description: "CVS product ID (alternative to URL)" },
                    zip_code: {
                        type: "string",
                        description: "ZIP code to check nearby stores (uses preferred store if not provided)",
                    },
                },
            },
        },
        {
            name: "checkout",
            description: "Proceed to checkout and return order summary. Does NOT auto-confirm — returns summary for review.",
            inputSchema: {
                type: "object",
                properties: {},
                required: [],
            },
        },
    ],
}));
// ─── Tool handlers ─────────────────────────────────────────────────────────────
server.setRequestHandler(types_js_1.CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const a = (args ?? {});
    try {
        switch (name) {
            case "status":
                return await handleStatus();
            case "login":
                return await handleLogin(a.email, a.password, a.headless !== false);
            case "logout":
                return await handleLogout();
            case "search":
                return await handleSearch(a.query, a.category, a.min_price, a.max_price, Math.min(a.limit ?? 10, 24));
            case "get_product":
                return await handleGetProduct(a.url, a.product_id);
            case "check_prescription_status":
                return await handleCheckPrescriptionStatus(a.rx_number);
            case "refill_prescription":
                return await handleRefillPrescription(a.rx_number, a.confirm === true);
            case "add_to_cart":
                return await handleAddToCart(a.url, a.product_id, a.quantity ?? 1);
            case "view_cart":
                return await handleViewCart();
            case "remove_from_cart":
                return await handleRemoveFromCart(a.item_index, a.product_name);
            case "set_store":
                return await handleSetStore(a.zip_code, a.store_id);
            case "check_store_availability":
                return await handleCheckStoreAvailability(a.url, a.product_id, a.zip_code);
            case "checkout":
                return await handleCheckout();
            default:
                return err(`Unknown tool: ${name}`);
        }
    }
    catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        return err(`Tool '${name}' failed: ${msg}`);
    }
});
// ─── Handler implementations ───────────────────────────────────────────────────
async function handleStatus() {
    const loggedIn = (0, session_js_1.isLoggedIn)();
    const auth = (0, session_js_1.loadAuth)();
    const store = (0, session_js_1.loadStore)();
    if (!loggedIn) {
        return ok("Not logged in. Use the `login` tool to authenticate with your CVS account.\n" +
            (store ? `Preferred store: ${store.storeName} (${store.address})` : "No preferred store set."));
    }
    const lines = [
        `Logged in as: ${auth?.email ?? "unknown"}`,
        `Name: ${auth?.name ?? "unknown"}`,
        `Session established: ${auth?.loggedInAt ?? "unknown"}`,
        "",
        store
            ? `Preferred store: ${store.storeName} (${store.address})`
            : "No preferred store set. Use `set_store` to choose one.",
    ];
    return ok(lines.join("\n"));
}
async function handleLogin(email, password, headless) {
    if (!email || !password) {
        return err("email and password are required");
    }
    return (0, browser_js_1.withPage)(async (page) => {
        await page.goto("https://www.cvs.com/account/login/index.jsp", {
            waitUntil: "domcontentloaded",
            timeout: 30000,
        });
        await page.waitForTimeout(2000);
        // Check if already logged in
        const accountEl = await page.$('[data-test="account-name"], .account-name, [aria-label*="account"]');
        if (accountEl) {
            const text = await accountEl.textContent();
            if (text && !text.toLowerCase().includes("sign in") && !text.toLowerCase().includes("log in")) {
                const name = text.trim();
                (0, session_js_1.saveAuth)({ email, loggedInAt: new Date().toISOString(), name });
                return ok(`Already logged in as ${name}`);
            }
        }
        // Fill email/username
        const emailInput = await page.waitForSelector('input[name="emailAddressField"], input[id="emailAddressField"], input[type="email"], input[name="username"]', { timeout: 15000 });
        await emailInput.click();
        await emailInput.fill(email);
        await page.waitForTimeout(500);
        // Fill password
        const passwordInput = await page.waitForSelector('input[name="password"], input[id="password"], input[type="password"]', { timeout: 10000 });
        await passwordInput.click();
        await passwordInput.fill(password);
        // Submit
        const submitBtn = await page.waitForSelector('button[type="submit"], input[type="submit"], button[id*="login"], button[class*="login"]', { timeout: 5000 });
        await submitBtn.click();
        // Wait for navigation
        await page.waitForTimeout(3500);
        // Check for error messages
        const errorEl = await page.$('[class*="error"], [id*="error"], [data-test="error-message"], .error-message');
        if (errorEl) {
            const errorText = await errorEl.textContent();
            if (errorText && errorText.trim().length > 0 && errorText.trim().length < 300) {
                return err(`Login failed: ${errorText.trim()}`);
            }
        }
        // Detect success by URL
        const currentUrl = page.url();
        if (currentUrl.includes("/login") ||
            currentUrl.includes("login.jsp") ||
            currentUrl.includes("/signin")) {
            return err("Login may have failed — still on login page. Check credentials or try with headless=false.");
        }
        // Try to get account name
        let name;
        try {
            const nameEl = await page.$('[class*="account-name"], [data-test="account-name"], .welcome-message, [class*="greeting"]');
            if (nameEl)
                name = (await nameEl.textContent())?.trim();
        }
        catch {
            // ignore
        }
        await (0, browser_js_1.saveSessionCookies)();
        (0, session_js_1.saveAuth)({ email, loggedInAt: new Date().toISOString(), name });
        return ok(`Successfully logged in as ${name ?? email}`);
    }, headless);
}
async function handleLogout() {
    (0, session_js_1.clearCookies)();
    return ok("Logged out. CVS session cookies cleared.");
}
async function handleSearch(query, category, minPrice, maxPrice, limit = 10) {
    return (0, browser_js_1.withPage)(async (page) => {
        const params = new URLSearchParams({ searchTerm: query });
        if (category)
            params.set("category", category);
        const searchUrl = `https://www.cvs.com/search/?${params.toString()}`;
        await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(2500);
        // Wait for product results
        try {
            await page.waitForSelector('[class*="product-list"], [class*="ProductList"], [class*="search-results"], .product-card, [data-test*="product"]', { timeout: 15000 });
        }
        catch {
            return err(`No products found for "${query}" or page failed to load`);
        }
        const products = await page.evaluate(({ minPrice, maxPrice, limit }) => {
            const selectors = [
                '.product-card',
                '[class*="ProductCard"]',
                '[class*="product-card"]',
                '[data-test="product-card"]',
                '.pdp-product-card',
            ];
            let cards = [];
            for (const sel of selectors) {
                cards = Array.from(document.querySelectorAll(sel));
                if (cards.length > 0)
                    break;
            }
            const results = [];
            for (const card of cards) {
                if (results.length >= limit)
                    break;
                const titleEl = card.querySelector('.product-name, [class*="product-name"], [class*="ProductName"], h3, h4');
                const title = titleEl?.textContent?.trim() ?? "";
                const priceEl = card.querySelector('[class*="price"], [class*="Price"], .price');
                const priceText = priceEl?.textContent?.trim() ?? "";
                const priceNum = parseFloat(priceText.replace(/[^0-9.]/g, ""));
                if (minPrice && !isNaN(priceNum) && priceNum < minPrice)
                    continue;
                if (maxPrice && !isNaN(priceNum) && priceNum > maxPrice)
                    continue;
                const linkEl = card.querySelector('a[href*="/shop/product"], a[href*="/p/"]');
                const href = linkEl?.href ?? card.querySelector("a")?.href ?? "";
                // Extract product ID from URL
                const idMatch = href.match(/\/(\d{7,})\//);
                const product_id = idMatch ? idMatch[1] : "";
                const imgEl = card.querySelector("img");
                const image = imgEl?.src ?? "";
                const brandEl = card.querySelector('[class*="brand"], [class*="Brand"]');
                const brand = brandEl?.textContent?.trim() ?? "";
                const ratingEl = card.querySelector('[class*="rating"], [aria-label*="out of"]');
                const rating = ratingEl?.getAttribute("aria-label") ?? ratingEl?.textContent?.trim() ?? "";
                if (title) {
                    results.push({ title, price: priceText, url: href, product_id, image, brand, rating });
                }
            }
            return results;
        }, { minPrice, maxPrice, limit });
        if (products.length === 0) {
            return ok(`No products found for "${query}"`);
        }
        const lines = [`Found ${products.length} products for "${query}":\n`];
        products.forEach((p, i) => {
            lines.push(`${i + 1}. ${p.title}` +
                (p.brand ? ` — ${p.brand}` : "") + "\n" +
                `   Price: ${p.price || "N/A"}\n` +
                (p.product_id ? `   Product ID: ${p.product_id}\n` : "") +
                (p.rating ? `   Rating: ${p.rating}\n` : "") +
                `   URL: ${p.url}\n`);
        });
        return ok(lines.join("\n"));
    });
}
async function handleGetProduct(url, productId) {
    if (!url && !productId) {
        return err("Provide either url or product_id");
    }
    return (0, browser_js_1.withPage)(async (page) => {
        const targetUrl = url ?? `https://www.cvs.com/shop/product-details/${productId}`;
        await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(2000);
        try {
            await page.waitForSelector('h1, [class*="product-title"], [class*="ProductTitle"], [class*="pdp"]', { timeout: 15000 });
        }
        catch {
            return err("Product page failed to load");
        }
        const product = await page.evaluate(() => {
            const title = document.querySelector('[class*="product-title"], [class*="ProductTitle"], h1[class*="pdp"], h1')
                ?.textContent?.trim() ?? "";
            const priceEl = document.querySelector('[class*="price"], [class*="Price"], .price-amount');
            const price = priceEl?.textContent?.trim() ?? "";
            const brand = document.querySelector('[class*="brand"], [class*="Brand"]')?.textContent?.trim() ?? "";
            const description = document.querySelector('[class*="description"], [id*="description"], [data-test="description"], [class*="product-detail"]')?.textContent?.trim()?.slice(0, 600) ?? "";
            const ratingEl = document.querySelector('[class*="rating"], [class*="Rating"]');
            const rating = ratingEl?.getAttribute("aria-label") ?? ratingEl?.textContent?.trim() ?? "";
            const reviewsEl = document.querySelector('[class*="review-count"], [class*="ReviewCount"]');
            const reviews = reviewsEl?.textContent?.trim() ?? "";
            const availabilityEl = document.querySelector('[class*="availability"], [class*="Availability"], [class*="stock"], [data-test="availability"]');
            const availability = availabilityEl?.textContent?.trim()?.slice(0, 200) ?? "";
            const images = Array.from(document.querySelectorAll('[class*="product-image"] img, [class*="ProductImage"] img, [class*="gallery"] img'))
                .map((img) => img.src)
                .filter((src) => src && !src.includes("data:") && src.startsWith("http"))
                .slice(0, 3);
            const urlMatch = window.location.href.match(/\/(\d{7,})\//);
            const product_id = urlMatch ? urlMatch[1] : "";
            return { title, price, brand, description, rating, reviews, availability, images, product_id };
        });
        const lines = [
            `**${product.title}**`,
            `Brand: ${product.brand || "N/A"}`,
            `Price: ${product.price || "N/A"}`,
            `Product ID: ${product.product_id || "N/A"}`,
            `Rating: ${product.rating || "N/A"}${product.reviews ? ` (${product.reviews})` : ""}`,
            "",
            `**Description:**`,
            product.description || "N/A",
            "",
            `**Availability:**`,
            product.availability || "N/A",
            "",
            `URL: ${page.url()}`,
        ];
        if (product.images.length > 0) {
            lines.push(`\nImages:\n${product.images.join("\n")}`);
        }
        return ok(lines.join("\n"));
    });
}
async function handleCheckPrescriptionStatus(rxNumber) {
    if (!(0, session_js_1.isLoggedIn)()) {
        return err("Not logged in. Use the `login` tool first.");
    }
    return (0, browser_js_1.withPage)(async (page) => {
        await page.goto("https://www.cvs.com/pharmacy/rx/prescription-status", {
            waitUntil: "domcontentloaded",
            timeout: 30000,
        });
        await page.waitForTimeout(2500);
        // Redirect to login if session expired
        const currentUrl = page.url();
        if (currentUrl.includes("/login") || currentUrl.includes("/signin")) {
            return err("Session expired. Please use the `login` tool to re-authenticate.");
        }
        // If specific Rx number provided, search for it
        if (rxNumber) {
            try {
                const searchInput = await page.$('input[placeholder*="prescription"], input[name*="rx"], input[id*="rx"]');
                if (searchInput) {
                    await searchInput.fill(rxNumber);
                    const searchBtn = await page.$('button[type="submit"], button[class*="search"]');
                    if (searchBtn) {
                        await searchBtn.click();
                        await page.waitForTimeout(2000);
                    }
                }
            }
            catch {
                // Continue without filtering
            }
        }
        const prescriptions = await page.evaluate((filterRx) => {
            const rxSelectors = [
                '[class*="prescription-card"]',
                '[class*="rx-card"]',
                '[class*="prescription-item"]',
                '[class*="rx-item"]',
                '[data-test*="prescription"]',
            ];
            let rxEls = [];
            for (const sel of rxSelectors) {
                rxEls = Array.from(document.querySelectorAll(sel));
                if (rxEls.length > 0)
                    break;
            }
            // Fallback: look for table rows
            if (rxEls.length === 0) {
                rxEls = Array.from(document.querySelectorAll('tr[class*="rx"], .rx-row, [role="row"]')).filter((el) => el.textContent?.match(/\d{7,}/));
            }
            return rxEls.map((el) => {
                const rxNum = el.querySelector('[class*="rx-number"], [class*="RxNumber"]')?.textContent?.trim() ??
                    el.textContent?.match(/Rx[:\s#]*(\d+)/i)?.[1] ?? "";
                const drug = el.querySelector('[class*="drug-name"], [class*="medication"], h3, h4')?.textContent?.trim() ??
                    "";
                const status = el.querySelector('[class*="status"], [class*="Status"]')?.textContent?.trim() ?? "";
                const refillsLeft = el.querySelector('[class*="refills"], [class*="Refills"]')?.textContent?.trim() ?? "";
                const daysSupply = el.querySelector('[class*="days-supply"], [class*="DaysSupply"]')?.textContent?.trim() ?? "";
                const lastFilled = el.querySelector('[class*="last-fill"], [class*="LastFill"], [class*="fill-date"]')?.textContent?.trim() ??
                    "";
                return { rxNum, drug, status, refillsLeft, daysSupply, lastFilled };
            }).filter((rx) => !filterRx || rx.rxNum.includes(filterRx) || filterRx.includes(rx.rxNum));
        }, rxNumber);
        if (prescriptions.length === 0) {
            const pageText = await page.evaluate(() => document.body.innerText.slice(0, 500));
            return ok(`No prescriptions found${rxNumber ? ` for Rx #${rxNumber}` : ""}.\n\n` +
                `Page content preview:\n${pageText}`);
        }
        const lines = [
            `**Prescription Status${rxNumber ? ` — Rx #${rxNumber}` : ""}**\n`,
            `Found ${prescriptions.length} prescription${prescriptions.length !== 1 ? "s" : ""}:\n`,
        ];
        prescriptions.forEach((rx, i) => {
            lines.push(`${i + 1}. ${rx.drug || "Unknown medication"}\n` +
                (rx.rxNum ? `   Rx #: ${rx.rxNum}\n` : "") +
                `   Status: ${rx.status || "N/A"}\n` +
                (rx.refillsLeft ? `   Refills remaining: ${rx.refillsLeft}\n` : "") +
                (rx.daysSupply ? `   Days supply: ${rx.daysSupply}\n` : "") +
                (rx.lastFilled ? `   Last filled: ${rx.lastFilled}\n` : ""));
        });
        return ok(lines.join("\n"));
    });
}
async function handleRefillPrescription(rxNumber, confirm = false) {
    if (!rxNumber) {
        return err("rx_number is required");
    }
    // CONFIRM GATE: submitting a refill is an irreversible commitment. Short-circuit
    // BEFORE any browser/network when not confirmed.
    if (confirm !== true) {
        return ok(`PREVIEW ONLY — no refill was submitted for Rx #${rxNumber}.\n` +
            "Submitting a refill is an irreversible action. Re-call refill_prescription with confirm=true to actually submit it.");
    }
    if (!(0, session_js_1.isLoggedIn)()) {
        return err("Not logged in. Use the `login` tool first.");
    }
    return (0, browser_js_1.withPage)(async (page) => {
        await page.goto("https://www.cvs.com/pharmacy/rx/prescription-status", {
            waitUntil: "domcontentloaded",
            timeout: 30000,
        });
        await page.waitForTimeout(2500);
        const currentUrl = page.url();
        if (currentUrl.includes("/login") || currentUrl.includes("/signin")) {
            return err("Session expired. Please use the `login` tool to re-authenticate.");
        }
        // Find the refill button for this Rx
        let refillClicked = false;
        // Try to find refill button near the Rx number
        const rxEls = await page.$$('[class*="prescription"], [class*="rx-card"], [data-test*="prescription"]');
        for (const rxEl of rxEls) {
            const text = await rxEl.textContent();
            if (text?.includes(rxNumber)) {
                const refillBtn = await rxEl.$('button[class*="refill"], button[aria-label*="refill" i], a[class*="refill"]');
                if (refillBtn) {
                    await refillBtn.click();
                    await page.waitForTimeout(2000);
                    refillClicked = true;
                    break;
                }
            }
        }
        // Fallback: try a direct refill URL
        if (!refillClicked) {
            await page.goto(`https://www.cvs.com/pharmacy/rx/refill?rxNumber=${rxNumber}`, {
                waitUntil: "domcontentloaded",
                timeout: 30000,
            });
            await page.waitForTimeout(2000);
            const refillBtn = await page.$('button[class*="refill"], button[type="submit"][class*="refill"], [data-test="refill-submit"]');
            if (refillBtn) {
                await refillBtn.click();
                await page.waitForTimeout(2000);
                refillClicked = true;
            }
        }
        if (!refillClicked) {
            return err(`Could not find refill option for Rx #${rxNumber}. ` +
                "Please verify the prescription number using `check_prescription_status`.");
        }
        // Confirm modal if present
        try {
            const confirmBtn = await page.waitForSelector('button[class*="confirm"], button[data-test*="confirm"], button[aria-label*="confirm" i]', { timeout: 3000 });
            if (confirmBtn) {
                await confirmBtn.click();
                await page.waitForTimeout(2000);
            }
        }
        catch {
            // No confirmation modal
        }
        // VERIFY-OR-FAIL-LOUD: only report success if CVS shows a real confirmation.
        const successEl = await page.$('[class*="success"], [class*="confirmation"], [data-test*="success"], .alert-success');
        const successText = successEl ? (await successEl.textContent())?.trim() : null;
        if (successText && successText.length > 0) {
            return ok(`Refill requested for Rx #${rxNumber}.\n\n${successText}`);
        }
        return err(`Could not confirm the refill for Rx #${rxNumber} was submitted. It may NOT have completed. ` +
            "Verify on the official CVS site/app (cvs.com pharmacy) or via check_prescription_status before assuming success.");
    });
}
async function handleAddToCart(url, productId, quantity = 1) {
    if (!url && !productId) {
        return err("Provide either url or product_id");
    }
    return (0, browser_js_1.withPage)(async (page) => {
        const targetUrl = url ?? `https://www.cvs.com/shop/product-details/${productId}`;
        await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(2000);
        // Adjust quantity if > 1
        if (quantity > 1) {
            try {
                const qtyInput = await page.$('input[aria-label*="quantity" i], input[name*="quantity"], select[name*="quantity"]');
                if (qtyInput) {
                    const tagName = await qtyInput.evaluate((el) => el.tagName.toLowerCase());
                    if (tagName === "select") {
                        await qtyInput.selectOption(String(quantity));
                    }
                    else {
                        await qtyInput.fill(String(quantity));
                    }
                }
            }
            catch {
                // Ignore quantity adjustment errors
            }
        }
        // Find and click Add to Cart button
        const addBtn = await page.waitForSelector('button[class*="add-to-cart" i], button[aria-label*="add to cart" i], [data-test*="add-to-cart"], button[id*="addToCart"]', { timeout: 10000 });
        const btnText = await addBtn.textContent();
        if (btnText?.toLowerCase().includes("out of stock") ||
            btnText?.toLowerCase().includes("unavailable") ||
            btnText?.toLowerCase().includes("not available")) {
            return err("Item is out of stock or unavailable");
        }
        await addBtn.click();
        await page.waitForTimeout(3000);
        // Check for cart confirmation
        const confirmation = await page.$('[class*="cart-count"], [aria-label*="items in cart" i], [data-test*="cart-count"], .cart-badge');
        const count = confirmation ? await confirmation.textContent() : null;
        // Get product title for confirmation
        const productTitle = await page.evaluate(() => document.querySelector('h1, [class*="product-title"]')?.textContent?.trim() ?? "");
        return ok(`Successfully added to cart.\n` +
            (productTitle ? `Product: ${productTitle}\n` : "") +
            `Quantity: ${quantity}\n` +
            (count ? `Cart count: ${count}\n` : "") +
            `URL: ${targetUrl}`);
    });
}
async function handleViewCart() {
    return (0, browser_js_1.withPage)(async (page) => {
        await page.goto("https://www.cvs.com/shop/cart", {
            waitUntil: "domcontentloaded",
            timeout: 30000,
        });
        await page.waitForTimeout(2000);
        const cart = await page.evaluate(() => {
            const emptyMsg = document.querySelector('[class*="empty-cart"], [class*="EmptyCart"], [data-test*="empty-cart"]');
            if (emptyMsg && emptyMsg.textContent?.toLowerCase().includes("empty")) {
                return { empty: true, items: [], subtotal: "", tax: "", total: "" };
            }
            const itemSelectors = [
                '[class*="cart-item"]',
                '[class*="CartItem"]',
                '[data-test*="cart-item"]',
                '.cart-product',
            ];
            let itemEls = [];
            for (const sel of itemSelectors) {
                itemEls = Array.from(document.querySelectorAll(sel));
                if (itemEls.length > 0)
                    break;
            }
            const items = itemEls.map((item) => {
                const title = item.querySelector('[class*="product-name"], [class*="ProductName"], [class*="title"], h3, h4')
                    ?.textContent?.trim() ?? "";
                const price = item.querySelector('[class*="price"], [class*="Price"]')?.textContent?.trim() ?? "";
                const qty = (() => {
                    const qtyInput = item.querySelector('input[aria-label*="quantity" i], input[name*="quantity"]');
                    if (qtyInput)
                        return qtyInput.value;
                    return item.querySelector('[class*="quantity"], [class*="Quantity"]')?.textContent?.trim() ?? "1";
                })();
                const brand = item.querySelector('[class*="brand"]')?.textContent?.trim() ?? "";
                return { title, price, qty, brand };
            });
            const subtotal = document.querySelector('[class*="subtotal"], [class*="Subtotal"]')?.textContent?.trim() ?? "";
            const tax = document.querySelector('[class*="tax"], [class*="Tax"]')?.textContent?.trim() ?? "";
            const total = document.querySelector('[class*="total"], [class*="Total"], [class*="order-total"]')
                ?.textContent?.trim() ?? "";
            return { empty: items.length === 0, items, subtotal, tax, total };
        });
        if (cart.empty) {
            return ok("Cart is empty.");
        }
        const lines = [`**Cart (${cart.items.length} item${cart.items.length !== 1 ? "s" : ""})**\n`];
        cart.items.forEach((item, i) => {
            lines.push(`${i + 1}. ${item.title}` + (item.brand ? ` — ${item.brand}` : "") + "\n" +
                `   Price: ${item.price || "N/A"}  Qty: ${item.qty}`);
        });
        if (cart.subtotal)
            lines.push(`\nSubtotal: ${cart.subtotal}`);
        if (cart.tax)
            lines.push(`Tax: ${cart.tax}`);
        if (cart.total)
            lines.push(`Total: ${cart.total}`);
        return ok(lines.join("\n"));
    });
}
async function handleRemoveFromCart(itemIndex, productName) {
    if (!itemIndex && !productName) {
        return err("Provide either item_index or product_name");
    }
    return (0, browser_js_1.withPage)(async (page) => {
        await page.goto("https://www.cvs.com/shop/cart", {
            waitUntil: "domcontentloaded",
            timeout: 30000,
        });
        await page.waitForTimeout(2000);
        const itemSelectors = [
            '[class*="cart-item"]',
            '[class*="CartItem"]',
            '[data-test*="cart-item"]',
            '.cart-product',
        ];
        let itemEls = [];
        let foundItems = [];
        for (const sel of itemSelectors) {
            foundItems = await page.$$(sel);
            if (foundItems.length > 0)
                break;
        }
        if (foundItems.length === 0) {
            return ok("Cart is empty.");
        }
        let targetItem = null;
        let targetTitle = "";
        if (itemIndex) {
            const idx = itemIndex - 1;
            if (idx < 0 || idx >= foundItems.length) {
                return err(`Item index ${itemIndex} is out of range. Cart has ${foundItems.length} item(s).`);
            }
            targetItem = foundItems[idx];
            targetTitle = await targetItem.evaluate((el) => el.querySelector('[class*="product-name"], [class*="title"], h3, h4')?.textContent?.trim() ?? "");
        }
        else if (productName) {
            for (const item of foundItems) {
                const text = await item.textContent();
                if (text?.toLowerCase().includes(productName.toLowerCase())) {
                    targetItem = item;
                    targetTitle = text.trim().slice(0, 60);
                    break;
                }
            }
            if (!targetItem) {
                return err(`No cart item matching "${productName}" found.`);
            }
        }
        if (!targetItem) {
            return err("Could not identify the item to remove.");
        }
        const removeBtn = await targetItem.$('button[aria-label*="remove" i], button[class*="remove"], [data-test*="remove"], button[class*="delete"]');
        if (!removeBtn) {
            return err("Could not find remove button for this item.");
        }
        await removeBtn.click();
        await page.waitForTimeout(1500);
        // Confirm removal dialog if present
        try {
            const confirmBtn = await page.waitForSelector('button[class*="confirm"], button[data-test*="confirm"]', { timeout: 2000 });
            if (confirmBtn) {
                await confirmBtn.click();
                await page.waitForTimeout(1000);
            }
        }
        catch {
            // No confirmation dialog
        }
        return ok(`Removed "${targetTitle || "item"}" from cart.`);
    });
}
async function handleSetStore(zipCode, storeId) {
    if (!zipCode && !storeId) {
        return err("Provide either zip_code or store_id");
    }
    return (0, browser_js_1.withPage)(async (page) => {
        const locatorUrl = storeId
            ? `https://www.cvs.com/store-locator/cvs-pharmacy-locations/details/${storeId}`
            : `https://www.cvs.com/store-locator/cvs-pharmacy-locations/${zipCode}`;
        await page.goto(locatorUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(2500);
        // If ZIP code search, find the first result
        if (zipCode && !storeId) {
            try {
                await page.waitForSelector('[class*="store-card"], [class*="StoreCard"], [class*="store-result"], [data-test*="store"]', { timeout: 15000 });
            }
            catch {
                // Try searching via the search form
                const searchInput = await page.$('input[placeholder*="zip" i], input[placeholder*="city" i], input[id*="store-search"]');
                if (searchInput) {
                    await searchInput.fill(zipCode);
                    await searchInput.press("Enter");
                    await page.waitForTimeout(2500);
                }
            }
        }
        const storeInfo = await page.evaluate((targetStoreId) => {
            const storeSelectors = [
                '[class*="store-card"]',
                '[class*="StoreCard"]',
                '[class*="store-result"]',
                '[data-test*="store-item"]',
            ];
            let storeEls = [];
            for (const sel of storeSelectors) {
                storeEls = Array.from(document.querySelectorAll(sel));
                if (storeEls.length > 0)
                    break;
            }
            if (storeEls.length === 0)
                return null;
            // Find specific store or take first
            let target = storeEls[0];
            if (targetStoreId) {
                const found = storeEls.find((el) => el.textContent?.includes(targetStoreId));
                if (found)
                    target = found;
            }
            const nameEl = target.querySelector('[class*="store-name"], [class*="StoreName"], h3, h4, [class*="heading"]');
            const storeName = nameEl?.textContent?.trim() ?? "CVS Pharmacy";
            const addressEl = target.querySelector('[class*="address"], [class*="Address"], address');
            const address = addressEl?.textContent?.trim() ?? "";
            const idEl = target.querySelector('[data-store-id], [class*="store-id"]');
            const foundStoreId = idEl?.getAttribute("data-store-id") ??
                target.getAttribute("data-store-id") ??
                window.location.pathname.match(/\d{4,}/)?.[0] ?? "";
            return { storeName, address, storeId: foundStoreId };
        }, storeId);
        if (!storeInfo) {
            return err(`No stores found${zipCode ? ` near ZIP code ${zipCode}` : ""}. Try a different location.`);
        }
        const store = {
            storeId: storeInfo.storeId || storeId || "",
            storeName: storeInfo.storeName,
            address: storeInfo.address,
            setAt: new Date().toISOString(),
        };
        (0, session_js_1.saveStore)(store);
        return ok(`Preferred store set:\n` +
            `Store: ${store.storeName}\n` +
            (store.address ? `Address: ${store.address}\n` : "") +
            (store.storeId ? `Store ID: ${store.storeId}\n` : ""));
    });
}
async function handleCheckStoreAvailability(url, productId, zipCode) {
    if (!url && !productId) {
        return err("Provide either url or product_id");
    }
    const store = (0, session_js_1.loadStore)();
    const effectiveZip = zipCode ?? (store ? undefined : undefined);
    return (0, browser_js_1.withPage)(async (page) => {
        const targetUrl = url ?? `https://www.cvs.com/shop/product-details/${productId}`;
        await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(2000);
        // Try to update store location if ZIP provided
        if (zipCode) {
            try {
                const storeBtn = await page.$('[class*="store-selector"], [aria-label*="store" i], [class*="change-store"]');
                if (storeBtn) {
                    await storeBtn.click();
                    await page.waitForTimeout(1000);
                    const zipInput = await page.waitForSelector('input[placeholder*="zip" i], input[name*="zip"]', { timeout: 5000 });
                    await zipInput.fill(zipCode);
                    await zipInput.press("Enter");
                    await page.waitForTimeout(2500);
                }
            }
            catch {
                // Continue without location update
            }
        }
        const availability = await page.evaluate(() => {
            const pickupSection = document.querySelector('[class*="pickup"], [class*="in-store"], [data-test*="pickup"], [class*="store-availability"]');
            if (!pickupSection) {
                const allAvailability = document.querySelector('[class*="availability"], [class*="Availability"], [class*="fulfillment"]');
                return {
                    inStore: false,
                    online: false,
                    details: allAvailability?.textContent?.trim()?.slice(0, 500) ?? "Availability information not found",
                    storeName: "",
                };
            }
            const text = pickupSection.textContent?.toLowerCase() ?? "";
            const inStore = !text.includes("not available") && !text.includes("out of stock") &&
                !text.includes("unavailable");
            const onlineSection = document.querySelector('[class*="ship"], [class*="delivery"], [data-test*="shipping"]');
            const onlineText = onlineSection?.textContent?.toLowerCase() ?? "";
            const online = onlineSection
                ? !onlineText.includes("not available") && !onlineText.includes("out of stock")
                : false;
            const storeNameEl = document.querySelector('[class*="store-name"], [class*="StoreName"], [class*="my-store"]');
            const storeName = storeNameEl?.textContent?.trim() ?? "";
            return {
                inStore,
                online,
                details: pickupSection.textContent?.trim()?.slice(0, 400) ?? "",
                storeName,
            };
        });
        const lines = [
            `**Store Availability**`,
            `In-store pickup: ${availability.inStore ? "Available" : "Not available"}`,
            `Online/shipping: ${availability.online ? "Available" : "Not available"}`,
        ];
        if (availability.storeName) {
            lines.push(`Store: ${availability.storeName}`);
        }
        else if (store) {
            lines.push(`Checked store: ${store.storeName} (${store.address})`);
        }
        if (availability.details) {
            lines.push(`\nDetails: ${availability.details}`);
        }
        lines.push(`\nProduct URL: ${page.url()}`);
        return ok(lines.join("\n"));
    });
}
async function handleCheckout() {
    if (!(0, session_js_1.isLoggedIn)()) {
        return err("Not logged in. Use the `login` tool first.");
    }
    return (0, browser_js_1.withPage)(async (page) => {
        // Navigate to cart first
        await page.goto("https://www.cvs.com/shop/cart", {
            waitUntil: "domcontentloaded",
            timeout: 30000,
        });
        await page.waitForTimeout(2000);
        const cartSummary = await page.evaluate(() => {
            const itemSelectors = [
                '[class*="cart-item"]',
                '[class*="CartItem"]',
                '[data-test*="cart-item"]',
                '.cart-product',
            ];
            let itemEls = [];
            for (const sel of itemSelectors) {
                itemEls = Array.from(document.querySelectorAll(sel));
                if (itemEls.length > 0)
                    break;
            }
            const items = itemEls.map((item) => {
                const title = item.querySelector('[class*="product-name"], [class*="title"], h3, h4')
                    ?.textContent?.trim() ?? "";
                const price = item.querySelector('[class*="price"]')?.textContent?.trim() ?? "";
                const qty = (() => {
                    const qtyInput = item.querySelector('input[aria-label*="quantity" i]');
                    if (qtyInput)
                        return qtyInput.value;
                    return item.querySelector('[class*="quantity"]')?.textContent?.trim() ?? "1";
                })();
                return `${title} × ${qty} — ${price}`;
            });
            const subtotal = document.querySelector('[class*="subtotal"]')?.textContent?.trim() ?? "";
            const tax = document.querySelector('[class*="tax"]')?.textContent?.trim() ?? "";
            const total = document.querySelector('[class*="order-total"], [class*="total-price"]')
                ?.textContent?.trim() ?? "";
            return { items, subtotal, tax, total };
        });
        if (cartSummary.items.length === 0) {
            return err("Cart is empty. Add items before checking out.");
        }
        // Navigate to checkout page to get full summary
        const checkoutBtn = await page.$('button[class*="checkout"], a[class*="checkout"], [data-test*="checkout"], a[href*="/checkout"]');
        let checkoutUrl = "https://www.cvs.com/checkout/";
        if (checkoutBtn) {
            const href = await checkoutBtn.getAttribute("href");
            if (href)
                checkoutUrl = href.startsWith("http") ? href : `https://www.cvs.com${href}`;
        }
        // Navigate to checkout to get complete summary
        await page.goto(checkoutUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(2500);
        const checkoutSummary = await page.evaluate(() => {
            const subtotal = document.querySelector('[class*="subtotal"], [data-test*="subtotal"]')?.textContent?.trim() ?? "";
            const tax = document.querySelector('[class*="tax"], [data-test*="tax"]')?.textContent?.trim() ?? "";
            const shipping = document.querySelector('[class*="shipping"], [data-test*="shipping-cost"]')?.textContent?.trim() ?? "";
            const total = document.querySelector('[class*="order-total"], [class*="grand-total"], [data-test*="total"]')
                ?.textContent?.trim() ?? "";
            const deliveryInfo = document.querySelector('[class*="delivery-address"], [class*="shipping-address"]')
                ?.textContent?.trim()?.slice(0, 200) ?? "";
            return { subtotal, tax, shipping, total, deliveryInfo };
        });
        const summary = [
            `**Order Summary (${cartSummary.items.length} item${cartSummary.items.length !== 1 ? "s" : ""})**\n`,
            ...cartSummary.items.map((item, i) => `${i + 1}. ${item}`),
            "",
        ];
        const totals = checkoutSummary.subtotal || cartSummary.subtotal;
        if (totals)
            summary.push(`Subtotal: ${totals}`);
        if (checkoutSummary.shipping)
            summary.push(`Shipping: ${checkoutSummary.shipping}`);
        if (checkoutSummary.tax || cartSummary.tax)
            summary.push(`Tax: ${checkoutSummary.tax || cartSummary.tax}`);
        if (checkoutSummary.total || cartSummary.total)
            summary.push(`Total: ${checkoutSummary.total || cartSummary.total}`);
        if (checkoutSummary.deliveryInfo)
            summary.push(`\nDelivery to: ${checkoutSummary.deliveryInfo}`);
        summary.push("\n⚠️  This is a checkout summary — the order has NOT been placed.", "To complete your purchase, visit: " + page.url(), "\nNote: This MCP tool returns summaries only and does not auto-confirm orders.");
        return ok(summary.filter(Boolean).join("\n"));
    });
}
// ─── Helpers ──────────────────────────────────────────────────────────────────
function ok(text) {
    return { content: [{ type: "text", text }] };
}
function err(text) {
    return { content: [{ type: "text", text: `Error: ${text}` }], isError: true };
}
// ─── Start server ─────────────────────────────────────────────────────────────
async function main() {
    const transport = new stdio_js_1.StdioServerTransport();
    await server.connect(transport);
    process.stderr.write("CVS MCP server running on stdio\n");
}
main().catch((e) => {
    process.stderr.write(`Fatal: ${e}\n`);
    process.exit(1);
});
//# sourceMappingURL=index.js.map
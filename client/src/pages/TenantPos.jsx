import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, clearSession, getToken, setShopTenantId } from "../api.js";
import BranchesTab from "../components/BranchesTab.jsx";
import CategorySelect from "../components/CategorySelect.jsx";
import KitchenTab from "../components/KitchenTab.jsx";
import Receipt from "../components/Receipt.jsx";
import ReportsTab from "../components/ReportsTab.jsx";
import ReturnsTab from "../components/ReturnsTab.jsx";
import ShopArt, { ArcSaleLogo } from "../components/ShopArt.jsx";
import UnitSelect from "../components/UnitSelect.jsx";
import { categoriesFor } from "../categories.js";
import { isDecimalUnit, pricePerText, qtyText, unitsFor } from "../units.js";

const QUICK_CASH = [100, 500, 1000, 5000];

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export default function TenantPos() {
  const { slug } = useParams();
  const [tenant, setTenant] = useState(null);
  const [shop, setShop] = useState(null);
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [products, setProducts] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [sales, setSales] = useState([]);
  const [heldOrders, setHeldOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [scanCode, setScanCode] = useState("");
  const [scanMessage, setScanMessage] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraMessage, setCameraMessage] = useState("");
  const [discountType, setDiscountType] = useState("amount");
  const [discountValue, setDiscountValue] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [cashReceived, setCashReceived] = useState("");
  const [orderType, setOrderType] = useState("");
  const [tableNo, setTableNo] = useState("");
  const [lastSale, setLastSale] = useState(null);
  const [tab, setTab] = useState("sale");
  const [addOnPick, setAddOnPick] = useState({});
  const [loading, setLoading] = useState(false);
  const [productForm, setProductForm] = useState({
    barcode: "",
    batchNo: "",
    category: "",
    expiryDate: "",
    name: "",
    price: "",
    stock: "",
    unit: "piece",
  });
  const [editingId, setEditingId] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanInputRef = useRef(null);
  const isOwner = me && me.user && (me.user.role === "owner" || me.user.role === "superadmin");
  const loggedIn = Boolean(getToken());

  const loadProducts = useCallback(async () => {
    const data = await api("/products");
    setProducts(data.products);
  }, []);

  const loadSales = useCallback(async () => {
    const data = await api("/sales");
    setSales(data.sales);
  }, []);

  const loadHeld = useCallback(async () => {
    const data = await api("/held-orders");
    setHeldOrders(data.heldOrders);
  }, []);

  const loadLowStock = useCallback(async () => {
    const data = await api("/products/low-stock?threshold=5");
    setLowStock(data.products);
  }, []);

  useEffect(() => {
    api(`/tenants/${slug}`)
      .then((data) => {
        setTenant(data);
        setShopTenantId(data.id);
      })
      .catch((err) => {
        setShopTenantId(null);
        setError(err.message);
      });
  }, [slug]);

  useEffect(() => {
    if (!loggedIn) return;
    api("/auth/me")
      .then((data) => {
        setMe(data);
        if (data.tenant && data.tenant.slug !== slug) {
          setError("This shop link does not match your login");
        }
      })
      .catch(() => setError("Login session is not valid. Please login again."));
  }, [loggedIn, slug]);

  useEffect(() => {
    if (!me) return;
    const isSuperadmin = me.user && me.user.role === "superadmin";
    if (!isSuperadmin && (!me.tenant || me.tenant.slug !== slug)) return;
    // The shop lookup route is for shop staff only. A super admin
    // works without it, so the shop address and phone simply stay
    // empty for them.
    if (!isSuperadmin) {
      api("/tenants/me")
        .then((data) => setShop(data))
        .catch((err) => setError(err.message));
    }
    loadProducts().catch((err) => setError(err.message));
    loadSales().catch((err) => setError(err.message));
    loadHeld().catch((err) => setError(err.message));
    loadLowStock().catch((err) => setError(err.message));
  }, [me, slug, loadProducts, loadSales, loadHeld, loadLowStock]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const categories = ["All", ...new Set(products.map((p) => p.category))];
  const productCategories = categoriesFor(shop ? shop.businessType : tenant ? tenant.businessType : undefined);
  const productUnits = unitsFor(shop ? shop.businessType : tenant ? tenant.businessType : undefined);
  const visibleProducts = products.filter((p) => {
    if (category !== "All" && p.category !== category) return false;
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const subtotal = round2(cart.reduce((sum, item) => sum + item.price * item.qty, 0));
  const discount =
    discountType === "percent"
      ? round2((subtotal * Math.max(0, Number(discountValue) || 0)) / 100)
      : round2(Math.min(subtotal, Math.max(0, Number(discountValue) || 0)));
  const taxable = round2(subtotal - discount);
  const taxRate = shop ? shop.taxRate || 0 : 0;
  const tax = round2((taxable * taxRate) / 100);
  const total = round2(taxable + tax);
  const change = paymentMethod === "cash" ? round2(Math.max(0, (Number(cashReceived) || 0) - total)) : 0;

  function addToCart(product, variantLabel = "", addOnNames = []) {
    const variant = variantLabel ? (product.variants || []).find((v) => v.label === variantLabel) : null;
    let price = variant ? variant.price : product.price;
    const chosenAddOns = (addOnNames || []).map((name) => (product.addOns || []).find((a) => a.name === name)).filter(Boolean);
    for (const addOn of chosenAddOns) price = round2(price + addOn.price);
    const key = `${product.id}|${variantLabel}|${chosenAddOns.map((a) => a.name).join("+")}`;
    setCart((prev) => {
      const found = prev.find((item) => item.key === key);
      if (found) {
        return prev.map((item) => (item.key === key ? { ...item, qty: item.qty + 1 } : item));
      }
      return [...prev, { addOns: chosenAddOns, key, name: product.name, price, productId: product.id, qty: 1, unit: product.unit || "piece", variantLabel }];
    });
    setMessage(`${product.name}${variantLabel ? ` ${variantLabel}` : ""} added to cart`);
  }

  // Quantity rules follow the item unit: kg, gram, liter and ml allow
  // fractions in steps of 0.5 on the buttons or any decimal typed in,
  // every other unit counts whole numbers only. Zero or less removes
  // the line from the cart.
  function changeQty(key, nextQty, unit) {
    const decimal = isDecimalUnit(unit);
    let qty = Number(nextQty);
    if (!Number.isFinite(qty)) return;
    qty = decimal ? round2(qty) : Math.round(qty);
    if (qty <= 0) {
      setCart((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    if (!decimal && qty < 1) qty = 1;
    if (decimal && qty < 0.1) qty = 0.1;
    setCart((prev) => prev.map((item) => (item.key === key ? { ...item, qty } : item)));
  }

  function toggleAddOn(product, addOnName) {
    setAddOnPick((prev) => {
      const picked = prev[product.id] || [];
      const next = picked.includes(addOnName) ? picked.filter((name) => name !== addOnName) : [...picked, addOnName];
      return { ...prev, [product.id]: next };
    });
  }

  async function scanBarcode(code) {
    const clean = String(code).trim();
    if (!clean) return;
    try {
      const data = await api(`/products/barcode/${encodeURIComponent(clean)}`);
      addToCart(data.product);
      setScanMessage(`${data.product.name} added`);
    } catch (err) {
      setScanMessage(err.message);
    }
    setScanCode("");
    if (scanInputRef.current) scanInputRef.current.focus();
  }

  async function startCamera() {
    if (!("BarcodeDetector" in window)) {
      setCameraMessage("Camera scan is not supported in this browser. Use the scan box below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraOn(true);
      setCameraMessage("Point the camera at a barcode");
      const detector = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "code_128", "upc_a"] });
      const loop = async () => {
        if (!videoRef.current || !streamRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length > 0) {
            stopCamera();
            await scanBarcode(codes[0].rawValue);
            return;
          }
        } catch (err) {
          setCameraMessage("Camera scan stopped. Use the scan box below.");
          stopCamera();
          return;
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    } catch (err) {
      setCameraMessage("Camera could not be started. Use the scan box below.");
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  }

  function clearCart() {
    setCart([]);
    setDiscountValue("");
    setCashReceived("");
    setOrderType("");
    setTableNo("");
  }

  async function handleCheckout(event) {
    event.preventDefault();
    if (cart.length === 0) {
      setError("Cart is empty");
      return;
    }
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const data = await api("/sales", {
        body: JSON.stringify({
          cashReceived: paymentMethod === "cash" ? Number(cashReceived) || 0 : undefined,
          discountType,
          discountValue: Number(discountValue) || 0,
          items: cart.map((item) => ({ addOns: (item.addOns || []).map((a) => ({ name: a.name })), productId: item.productId, qty: item.qty, variantLabel: item.variantLabel || "" })),
          orderType,
          paymentMethod,
          tableNo,
        }),
        method: "POST",
      });
      setLastSale(data.sale);
      setShop((prev) => (prev ? prev : data.tenant));
      clearCart();
      setMessage(`Sale complete. Invoice ${data.sale.invoiceNo}`);
      loadProducts();
      loadSales();
      loadLowStock();
      setTab("receipt");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleHold() {
    if (cart.length === 0) return;
    try {
      await api("/held-orders", {
        body: JSON.stringify({
          discountType,
          discountValue: Number(discountValue) || 0,
          items: cart.map((item) => ({ addOns: (item.addOns || []).map((a) => ({ name: a.name })), productId: item.productId, qty: item.qty, variantLabel: item.variantLabel || "" })),
          note: "Held at counter",
        }),
        method: "POST",
      });
      clearCart();
      setMessage("Order held");
      loadHeld();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleResume(order) {
    setCart(order.items.map((item) => ({ addOns: item.addOns || [], key: `${item.productId}|${item.variantLabel || ""}|${(item.addOns || []).map((a) => a.name).join("+")}`, name: item.name, price: item.price, productId: item.productId, qty: item.qty, unit: item.unit || "piece", variantLabel: item.variantLabel || "" })));
    setDiscountType(order.discountType);
    setDiscountValue(String(order.discountValue || ""));
    try {
      await api(`/held-orders/${order.id}`, { method: "DELETE" });
      loadHeld();
      setTab("sale");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVoid(sale) {
    if (!window.confirm(`Void invoice ${sale.invoiceNo}? Stock will be restored.`)) return;
    try {
      await api(`/sales/${sale.id}/void`, { method: "POST" });
      setMessage(`Invoice ${sale.invoiceNo} voided. Stock restored.`);
      loadSales();
      loadProducts();
      loadLowStock();
    } catch (err) {
      setError(err.message);
    }
  }

  function resetProductForm() {
    setProductForm({ barcode: "", batchNo: "", category: "", expiryDate: "", name: "", price: "", stock: "", unit: "piece" });
    setEditingId(null);
  }

  function startEdit(product) {
    setEditingId(product.id);
    setProductForm({
      barcode: product.barcode,
      batchNo: product.batchNo || "",
      category: product.category,
      expiryDate: product.expiryDate ? String(product.expiryDate).slice(0, 10) : "",
      name: product.name,
      price: String(product.price),
      stock: String(product.stock),
      unit: product.unit || "piece",
    });
    setTab("products");
  }

  async function handleProductSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const body = {
        barcode: productForm.barcode,
        batchNo: productForm.batchNo,
        category: productForm.category || productCategories[0],
        expiryDate: productForm.expiryDate || null,
        name: productForm.name,
        price: Number(productForm.price),
        stock: Number(productForm.stock),
        unit: productForm.unit || "piece",
      };
      if (editingId) {
        await api(`/products/${editingId}`, { body: JSON.stringify(body), method: "PUT" });
        setMessage("Product updated");
      } else {
        await api("/products", { body: JSON.stringify(body), method: "POST" });
        setMessage("Product added");
      }
      resetProductForm();
      loadProducts();
      loadLowStock();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleProductDelete(product) {
    if (!window.confirm(`Remove ${product.name} from the sale screen?`)) return;
    try {
      await api(`/products/${product.id}`, { method: "DELETE" });
      setMessage("Product removed");
      loadProducts();
      loadLowStock();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleLogout() {
    clearSession();
    window.location.href = "/login";
  }

  if (error && !tenant) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream px-4">
        <div className="text-center">
          <p className="text-xl font-bold">{error}</p>
          <Link className="mt-4 inline-block rounded-md bg-teal px-4 py-2 font-bold text-white" to="/login">
            Go to login
          </Link>
        </div>
      </div>
    );
  }

  if (!tenant) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream">
        <p className="text-lg">Loading shop</p>
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream px-4">
        <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-teal">{tenant.name}</h1>
          <p className="mt-1 text-stone-600">{tenant.businessType}</p>
          <p className="mt-4 text-stone-600">Login to open the point of sale for this shop.</p>
          <Link className="mt-6 inline-block rounded-md bg-teal px-4 py-2 font-bold text-white" to="/login">
            Login
          </Link>
          <p className="mt-6 text-sm text-stone-500">Powered by Arcignite</p>
        </div>
      </div>
    );
  }

  if (error && me && me.tenant && me.tenant.slug !== slug) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream px-4">
        <div className="text-center">
          <p className="text-xl font-bold">{error}</p>
          <Link className="mt-4 inline-block rounded-md bg-teal px-4 py-2 font-bold text-white" to="/login">
            Go to login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream px-4 py-6">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            {tenant.logo ? (
              <img alt="Shop logo" className="h-12 w-12 object-contain" src={tenant.logo} />
            ) : (
              <ShopArt className="h-12 w-16 rounded-md ring-1 ring-stone-200" type={tenant.businessType} />
            )}
            <div>
              <h1 className="text-2xl font-bold text-teal">{tenant.name}</h1>
              <p className="text-sm text-stone-600">
                {tenant.businessType}
                {shop && shop.address ? ` | ${shop.address}` : ""}
                {shop && shop.phone ? ` | ${shop.phone}` : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ArcSaleLogo size={36} />
            <a className="rounded-md bg-teal px-4 py-2 font-bold text-white" href="https://arcignite.com/" rel="noreferrer" target="_blank">
              Arcignite Support
            </a>
            <button className="rounded-md bg-white px-4 py-2 font-bold text-ink ring-1 ring-stone-300" onClick={handleLogout} type="button">
              Logout
            </button>
          </div>
        </header>

        {lowStock.length > 0 ? (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
            <p className="font-bold text-amber-800">Low stock</p>
            <p className="text-sm text-amber-800">
              {lowStock.map((p) => `${p.name} (${qtyText(p.stock, p.unit)} left)`).join(", ")}
            </p>
          </div>
        ) : null}

        {error ? <p className="mt-4 rounded-md bg-red-50 px-4 py-2 text-sm font-bold text-red-700">{error}</p> : null}
        {message ? <p className="mt-4 rounded-md bg-emerald-50 px-4 py-2 text-sm font-bold text-leaf">{message}</p> : null}

        <nav className="mt-6 flex flex-wrap gap-2">
          {[
            ["sale", "New Sale"],
            ["sales", "Sales History"],
            ["returns", "Returns"],
            ["reports", "Reports"],
            ["branches", "Branches"],
            ["held", `Held Orders (${heldOrders.length})`],
            ["products", "Products"],
          ].map(([key, label]) => (
            <button
              className={`rounded-md px-4 py-2 font-bold ${tab === key ? "bg-teal text-white" : "bg-white text-ink ring-1 ring-stone-300"}`}
              key={key}
              onClick={() => setTab(key)}
              type="button"
            >
              {label}
            </button>
          ))}
          {shop && shop.businessType === "salon" ? (
            <button
              className={`rounded-md px-4 py-2 font-bold ${tab === "services" ? "bg-teal text-white" : "bg-white text-ink ring-1 ring-stone-300"}`}
              onClick={() => setTab("services")}
              type="button"
            >
              Services and Bookings
            </button>
          ) : null}
          {shop && shop.businessType === "fastfood" ? (
            <button
              className={`rounded-md px-4 py-2 font-bold ${tab === "kitchen" ? "bg-teal text-white" : "bg-white text-ink ring-1 ring-stone-300"}`}
              onClick={() => setTab("kitchen")}
              type="button"
            >
              Kitchen
            </button>
          ) : null}
          {lastSale ? (
            <button
              className={`rounded-md px-4 py-2 font-bold ${tab === "receipt" ? "bg-teal text-white" : "bg-white text-ink ring-1 ring-stone-300"}`}
              onClick={() => setTab("receipt")}
              type="button"
            >
              Receipt
            </button>
          ) : null}
        </nav>

        {tab === "sale" ? (
          <main className="mt-4 grid gap-6 lg:grid-cols-5">
            <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-3">
              <h2 className="text-xl font-bold">Scan or search</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  className="min-w-0 flex-1 rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                  onChange={(e) => setScanCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      scanBarcode(scanCode);
                    }
                  }}
                  placeholder="Scan barcode or type it here, then press Enter"
                  ref={scanInputRef}
                  value={scanCode}
                />
                <button className="rounded-md bg-teal px-4 py-2 font-bold text-white hover:bg-leaf" onClick={() => scanBarcode(scanCode)} type="button">
                  Add
                </button>
                <button
                  className="rounded-md bg-white px-4 py-2 font-bold text-teal ring-1 ring-teal"
                  onClick={cameraOn ? stopCamera : startCamera}
                  type="button"
                >
                  {cameraOn ? "Stop camera" : "Camera scan"}
                </button>
              </div>
              {scanMessage ? <p className="mt-2 text-sm font-bold text-leaf">{scanMessage}</p> : null}
              {cameraMessage ? <p className="mt-2 text-sm text-stone-600">{cameraMessage}</p> : null}
              {cameraOn ? <video autoPlay className="mt-3 w-full rounded-md" muted playsInline ref={videoRef} /> : null}

              <div className="mt-4 flex flex-wrap gap-2">
                <input
                  className="min-w-0 flex-1 rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products by name"
                  value={search}
                />
                <select
                  className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                  onChange={(e) => setCategory(e.target.value)}
                  value={category}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {visibleProducts.length === 0 ? (
                  <p className="text-stone-600">No products found. Add products from the Products tab.</p>
                ) : (
                  visibleProducts.map((product) => {
                    const pickedAddOns = addOnPick[product.id] || [];
                    const hasVariants = product.variants && product.variants.length > 0;
                    return (
                      <div className="rounded-lg border border-stone-200 bg-cream p-3 shadow-sm" key={product.id}>
                        <p className="font-bold">{product.name}</p>
                        <p className="text-sm text-stone-600">
                          {product.category} | {pricePerText(product.price, product.unit)}
                        </p>
                        {hasVariants ? (
                          <p className="text-sm font-bold text-leaf">Sizes from Rs {Math.min(...product.variants.map((v) => v.price))}</p>
                        ) : (
                          <p className={`text-sm font-bold ${product.stock <= 5 ? "text-red-700" : "text-leaf"}`}>Stock {qtyText(product.stock, product.unit)}</p>
                        )}
                        {product.expiryDate ? <p className="text-xs text-stone-500">Expiry {String(product.expiryDate).slice(0, 10)}</p> : null}
                        {product.batchNo ? <p className="text-xs text-stone-500">Batch {product.batchNo}</p> : null}
                        {product.expired ? (
                          <p className="mt-1 text-sm font-bold text-red-700">Expired, cannot be sold</p>
                        ) : null}
                        {product.addOns && product.addOns.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {product.addOns.map((addOn) => (
                              <button
                                className={`rounded-md px-2 py-1 text-sm font-bold ${pickedAddOns.includes(addOn.name) ? "bg-teal text-white" : "bg-white text-teal ring-1 ring-teal"}`}
                                key={addOn.name}
                                onClick={() => toggleAddOn(product, addOn.name)}
                                type="button"
                              >
                                {addOn.name} +Rs {addOn.price}
                              </button>
                            ))}
                          </div>
                        ) : null}
                        {hasVariants ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {product.variants.map((variant) => (
                              <button
                                className="rounded-md bg-teal px-3 py-1 text-sm font-bold text-white hover:bg-leaf disabled:opacity-50"
                                disabled={product.expired || variant.stock <= 0}
                                key={variant.label}
                                onClick={() => addToCart(product, variant.label, pickedAddOns)}
                                type="button"
                              >
                                {variant.label} Rs {variant.price} ({variant.stock})
                              </button>
                            ))}
                          </div>
                        ) : (
                          <button
                            className="mt-2 rounded-md bg-teal px-3 py-1 text-sm font-bold text-white hover:bg-leaf disabled:opacity-50"
                            disabled={product.expired || product.stock <= 0}
                            onClick={() => addToCart(product, "", pickedAddOns)}
                            type="button"
                          >
                            {product.stock <= 0 ? "Out of stock" : "Add to cart"}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-2">
              <h2 className="text-xl font-bold">Cart</h2>
              {cart.length === 0 ? (
                <p className="mt-3 text-stone-600">Cart is empty. Scan or tap a product to add it.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {cart.map((item) => (
                    <li className="flex items-center justify-between gap-2" key={item.key}>
                      <div>
                        <p className="font-bold">
                          {item.name}
                          {item.variantLabel ? ` ${item.variantLabel}` : ""}
                        </p>
                        <p className="text-sm text-stone-600">
                          {pricePerText(item.price, item.unit)}
                          {item.addOns && item.addOns.length > 0 ? ` | Add ons: ${item.addOns.map((a) => a.name).join(", ")}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button className="rounded-md bg-amber-100 px-2 py-1 font-bold text-amber-800" onClick={() => changeQty(item.key, item.qty - (isDecimalUnit(item.unit) ? 0.5 : 1), item.unit)} type="button">
                          -
                        </button>
                        <input
                          aria-label={`Quantity of ${item.name}`}
                          className="w-16 rounded-md border border-stone-300 bg-cream px-1 py-1 text-center font-bold outline-none focus:border-teal"
                          min={isDecimalUnit(item.unit) ? "0.1" : "1"}
                          onChange={(e) => changeQty(item.key, e.target.value, item.unit)}
                          step={isDecimalUnit(item.unit) ? "0.1" : "1"}
                          type="number"
                          value={item.qty}
                        />
                        <button className="rounded-md bg-emerald-100 px-2 py-1 font-bold text-leaf" onClick={() => changeQty(item.key, item.qty + (isDecimalUnit(item.unit) ? 0.5 : 1), item.unit)} type="button">
                          +
                        </button>
                        <span className="w-20 text-right font-bold">Rs {(item.price * item.qty).toFixed(2)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <form className="mt-4 space-y-3 border-t border-stone-200 pt-4" onSubmit={handleCheckout}>
                <div className="flex gap-2">
                  <select
                    className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                    onChange={(e) => setDiscountType(e.target.value)}
                    value={discountType}
                  >
                    <option value="amount">Discount Rs</option>
                    <option value="percent">Discount percent</option>
                  </select>
                  <input
                    className="w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                    min="0"
                    onChange={(e) => setDiscountValue(e.target.value)}
                    placeholder="0"
                    type="number"
                    value={discountValue}
                  />
                </div>
                {shop && shop.businessType === "fastfood" ? (
                  <div className="flex gap-2">
                    <select
                      className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                      onChange={(e) => setOrderType(e.target.value)}
                      value={orderType}
                    >
                      <option value="">Order type</option>
                      <option value="dine-in">Dine in</option>
                      <option value="takeaway">Takeaway</option>
                      <option value="delivery">Delivery</option>
                    </select>
                    <input
                      className="w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                      onChange={(e) => setTableNo(e.target.value)}
                      placeholder="Table number"
                      value={tableNo}
                    />
                  </div>
                ) : null}
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>Rs {subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span>Rs {discount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax {taxRate}%</span>
                    <span>Rs {tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total</span>
                    <span>Rs {total.toFixed(2)}</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    className={`flex-1 rounded-md px-4 py-2 font-bold ${paymentMethod === "cash" ? "bg-teal text-white" : "bg-white text-ink ring-1 ring-stone-300"}`}
                    onClick={() => setPaymentMethod("cash")}
                    type="button"
                  >
                    Cash
                  </button>
                  <button
                    className={`flex-1 rounded-md px-4 py-2 font-bold ${paymentMethod === "card" ? "bg-teal text-white" : "bg-white text-ink ring-1 ring-stone-300"}`}
                    onClick={() => setPaymentMethod("card")}
                    type="button"
                  >
                    Card
                  </button>
                </div>
                {paymentMethod === "cash" ? (
                  <div>
                    <label className="block text-sm font-bold" htmlFor="cashReceived">
                      Cash received
                    </label>
                    <input
                      className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                      id="cashReceived"
                      min="0"
                      onChange={(e) => setCashReceived(e.target.value)}
                      required
                      type="number"
                      value={cashReceived}
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                      {QUICK_CASH.map((amount) => (
                        <button
                          className="rounded-md bg-teal/10 px-3 py-1 font-bold text-teal"
                          key={amount}
                          onClick={() => setCashReceived(String(amount))}
                          type="button"
                        >
                          {amount}
                        </button>
                      ))}
                      <button className="rounded-md bg-teal/10 px-3 py-1 font-bold text-teal" onClick={() => setCashReceived(String(total))} type="button">
                        Exact
                      </button>
                    </div>
                    <p className="mt-2 text-sm font-bold">Change Rs {change.toFixed(2)}</p>
                  </div>
                ) : null}
                <button
                  className="w-full rounded-md bg-teal px-4 py-3 text-lg font-bold text-white hover:bg-leaf disabled:opacity-60"
                  disabled={cart.length === 0 || loading}
                  type="submit"
                >
                  {loading ? "Please wait" : `Charge Rs ${total.toFixed(2)}`}
                </button>
                <div className="flex gap-2">
                  <button className="flex-1 rounded-md bg-amber-100 px-4 py-2 font-bold text-amber-800" disabled={cart.length === 0} onClick={handleHold} type="button">
                    Hold order
                  </button>
                  <button className="flex-1 rounded-md bg-rose-100 px-4 py-2 font-bold text-rose-700" disabled={cart.length === 0} onClick={clearCart} type="button">
                    Clear cart
                  </button>
                </div>
              </form>
            </section>
          </main>
        ) : null}

        {tab === "sales" ? (
          <section className="mt-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-bold">Sales History</h2>
            {sales.length === 0 ? (
              <p className="mt-3 text-stone-600">No sales yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-stone-200">
                {sales.map((sale) => (
                  <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={sale.id}>
                    <div>
                      <p className="font-bold">{sale.invoiceNo}</p>
                      <p className="text-sm text-stone-600">
                        {new Date(sale.createdAt).toLocaleString()} | {sale.items.length} items | {sale.paymentMethod === "cash" ? "Cash" : "Card"} | {sale.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">Rs {sale.total.toFixed(2)}</span>
                      <button
                        className="rounded-md bg-cream px-3 py-2 font-bold text-teal ring-1 ring-stone-300"
                        onClick={() => {
                          setLastSale(sale);
                          setTab("receipt");
                        }}
                        type="button"
                      >
                        View receipt
                      </button>
                      {isOwner && sale.status !== "voided" ? (
                        <button className="rounded-md bg-rose-100 px-3 py-2 font-bold text-rose-700" onClick={() => handleVoid(sale)} type="button">
                          Void
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {tab === "held" ? (
          <section className="mt-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-bold">Held Orders</h2>
            {heldOrders.length === 0 ? (
              <p className="mt-3 text-stone-600">No held orders.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {heldOrders.map((order) => (
                  <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-cream p-3" key={order.id}>
                    <div>
                      <p className="font-bold">
                        {order.items.map((item) => `${item.name} x ${qtyText(item.qty, item.unit)}`).join(", ")}
                      </p>
                      <p className="text-sm text-stone-600">
                        {new Date(order.createdAt).toLocaleString()}
                        {order.note ? ` | ${order.note}` : ""}
                      </p>
                    </div>
                    <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" onClick={() => handleResume(order)} type="button">
                      Resume
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {tab === "returns" ? (
          <ReturnsTab
            onStockChanged={() => {
              loadProducts();
              loadSales();
              loadLowStock();
            }}
          />
        ) : null}

        {tab === "reports" ? <ReportsTab isOwner={isOwner} products={products} shop={shop} /> : null}

        {tab === "branches" ? <BranchesTab isOwner={isOwner} products={products} /> : null}

        {tab === "services" ? <SalonTab isOwner={isOwner} /> : null}

        {tab === "kitchen" ? <KitchenTab /> : null}

        {tab === "products" ? (
          <section className="mt-4 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-bold">Products</h2>
            {!isOwner ? <p className="mt-2 text-stone-600">Only the shop owner can add or change products.</p> : null}
            {isOwner ? (
              <form className="mt-4 grid gap-3 md:grid-cols-3" onSubmit={handleProductSubmit}>
                <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} placeholder="Product name" required value={productForm.name} />
                <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })} placeholder="Barcode" required value={productForm.barcode} />
                <CategorySelect categories={productCategories} onChange={(value) => setProductForm({ ...productForm, category: value })} value={productForm.category} />
                <UnitSelect onChange={(value) => setProductForm({ ...productForm, unit: value })} units={productUnits} value={productForm.unit} />
                <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" min="0" onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} placeholder="Price" required type="number" value={productForm.price} />
                <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" min="0" onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })} placeholder="Stock" required type="number" value={productForm.stock} />
                <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setProductForm({ ...productForm, batchNo: e.target.value })} placeholder="Batch number, pharmacy only" value={productForm.batchNo} />
                <input className="rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" onChange={(e) => setProductForm({ ...productForm, expiryDate: e.target.value })} type="date" value={productForm.expiryDate} />
                <div className="flex gap-2">
                  <button className="flex-1 rounded-md bg-teal px-4 py-2 font-bold text-white" type="submit">
                    {editingId ? "Update product" : "Add product"}
                  </button>
                  {editingId ? (
                    <button className="rounded-md bg-white px-4 py-2 font-bold text-ink ring-1 ring-stone-300" onClick={resetProductForm} type="button">
                      Cancel
                    </button>
                  ) : null}
                </div>
              </form>
            ) : null}
            <ul className="mt-4 divide-y divide-stone-200">
              {products.map((product) => (
                <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={product.id}>
                  <div>
                    <p className="font-bold">{product.name}</p>
                    <p className="text-sm text-stone-600">
                      {product.barcode} | {product.category} | {pricePerText(product.price, product.unit)} | Stock {qtyText(product.stock, product.unit)}
                      {product.expiryDate ? ` | Expiry ${String(product.expiryDate).slice(0, 10)}` : ""}
                      {product.batchNo ? ` | Batch ${product.batchNo}` : ""}
                    </p>
                  </div>
                  {isOwner ? (
                    <div className="flex gap-2">
                      <button className="rounded-md bg-cream px-3 py-2 font-bold text-teal ring-1 ring-stone-300" onClick={() => startEdit(product)} type="button">
                        Edit
                      </button>
                      <button className="rounded-md bg-rose-100 px-3 py-2 font-bold text-rose-700" onClick={() => handleProductDelete(product)} type="button">
                        Remove
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {tab === "receipt" && lastSale ? (
          <section className="mt-4">
            <Receipt sale={lastSale} tenant={shop || tenant} />
            <div className="mt-4 text-center">
              <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" onClick={() => window.print()} type="button">
                Print receipt
              </button>
            </div>
          </section>
        ) : null}

        <p className="mt-6 text-center text-sm text-stone-500">Powered by Arcignite</p>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, clearSession, getToken, getUser, saveSession } from "../api.js";
import ShopArt, { ArcSaleLogo, typeLabel } from "../components/ShopArt.jsx";

const BUSINESS_TYPES = [
  { hint: "Medicines, expiry and batch", label: "Pharmacy", value: "pharmacy" },
  { hint: "Cakes and bread by size and weight", label: "Bakery", value: "bakery" },
  { hint: "Grocery and daily essentials", label: "Mart", value: "mart" },
  { hint: "Dine in, takeaway and kitchen", label: "Fast Food", value: "fastfood" },
  { hint: "Services and bookings", label: "Salon", value: "salon" },
];

function slugFromName(name) {
  return String(name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Shop links must always be full URLs. A bare path such as /t/al-imran
// pasted into a new tab has no domain attached, so the browser fails
// with a DNS error. The origin comes from the page itself, so the same
// code gives the live Railway URL in production and localhost in dev.
function absoluteShopLink(link) {
  if (!link) return "";
  if (/^https?:\/\//i.test(link)) return link;
  return `${window.location.origin}${link.startsWith("/") ? link : `/${link}`}`;
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-bold text-stone-600">{label}</p>
      <p className="mt-1 text-3xl font-bold text-teal">{value}</p>
    </div>
  );
}

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState(searchParams.get("view") === "shops" ? "shops" : "home");
  const [tenants, setTenants] = useState([]);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [registerOpen, setRegisterOpen] = useState(false);
  const [registerSuccess, setRegisterSuccess] = useState(null);
  const [loading, setLoading] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedTenantId, setSelectedTenantId] = useState("");
  const [branches, setBranches] = useState([]);
  const [branchForm, setBranchForm] = useState({ address: "", city: "", invoicePrefix: "", name: "", phone: "" });
  const [displayName, setDisplayName] = useState(() => {
    const current = getUser();
    return current ? current.name : "";
  });
  const [form, setForm] = useState({
    address: "",
    businessType: "pharmacy",
    name: "",
    ownerEmail: "",
    ownerName: "",
    ownerPassword: "",
    phone: "",
  });
  const navigate = useNavigate();
  const user = getUser();

  async function handleNameSave(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const data = await api("/auth/me", {
        body: JSON.stringify({ name: displayName.trim() }),
        method: "PATCH",
      });
      saveSession(getToken(), data.user);
      setDisplayName(data.user.name);
      setMessage("Name saved");
    } catch (err) {
      if (await redirectOnAuthError(err)) return;
      setError(err.message);
    }
  }

  // A login that expired or a role that may not see this page must never
  // leave the admin dashboard half rendered with zero stats and an
  // error banner. A shop owner or cashier goes to their own shop,
  // anyone without a usable login goes to the login page.
  async function redirectOnAuthError(err) {
    if (!err || (err.status !== 401 && err.status !== 403)) return false;
    const current = getUser();
    if (current && current.role !== "superadmin") {
      try {
        const data = await api("/tenants/me");
        if (data && data.slug) {
          navigate(`/t/${data.slug}`, { replace: true });
          return true;
        }
      } catch (lookupErr) {
        // Fall through to the login page below.
      }
    }
    clearSession();
    navigate("/login", { replace: true });
    return true;
  }

  async function loadTenants() {
    try {
      const data = await api("/tenants");
      setTenants(data.tenants);
    } catch (err) {
      if (await redirectOnAuthError(err)) return;
      setError(err.message);
    }
  }

  async function loadSummary() {
    try {
      const data = await api("/tenants/summary");
      setSummary(data);
    } catch (err) {
      if (await redirectOnAuthError(err)) return;
      setSummary(null);
    }
  }

  async function loadBranches(tenantId) {
    if (!tenantId) {
      setBranches([]);
      return;
    }
    try {
      const data = await api(`/branches?tenantId=${tenantId}`);
      setBranches(data.branches);
    } catch (err) {
      if (await redirectOnAuthError(err)) return;
      setError(err.message);
    }
  }

  // The admin dashboard is for the super admin only. A shop owner or
  // cashier who opens /admin goes straight to their own shop, and
  // nobody sees the dashboard until that check has passed, so the page
  // never flashes zero stats or an access banner.
  useEffect(() => {
    let cancelled = false;
    async function guard() {
      const current = getUser();
      if (!current) {
        navigate("/login", { replace: true });
        return;
      }
      if (current.role === "superadmin") {
        if (!cancelled) {
          setAuthorized(true);
          loadTenants();
          loadSummary();
        }
        return;
      }
      try {
        const data = await api("/tenants/me");
        if (!cancelled && data && data.slug) {
          navigate(`/t/${data.slug}`, { replace: true });
          return;
        }
      } catch (err) {
        // Fall through to the login page below.
      }
      if (!cancelled) {
        clearSession();
        navigate("/login", { replace: true });
      }
    }
    guard();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setView(searchParams.get("view") === "shops" ? "shops" : "home");
  }, [searchParams]);

  function goTo(nextView) {
    setView(nextView);
    setSearchParams(nextView === "shops" ? { view: "shops" } : {}, { replace: true });
  }

  const stats = useMemo(() => {
    if (summary) return summary;
    const active = tenants.filter((t) => t.status === "active").length;
    return {
      activeShops: active,
      disabledShops: tenants.length - active,
      health: [],
      todayOrders: 0,
      todayTotal: 0,
      totalProducts: 0,
      totalShops: tenants.length,
    };
  }, [summary, tenants]);

  const filteredTenants = useMemo(() => {
    return tenants.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (typeFilter !== "all" && t.businessType !== typeFilter) return false;
      if (search && !t.name.toLowerCase().includes(search.toLowerCase()) && !t.slug.includes(search.toLowerCase())) return false;
      return true;
    });
  }, [tenants, statusFilter, typeFilter, search]);

  async function handleStatus(tenant) {
    const nextStatus = tenant.status === "active" ? "disabled" : "active";
    if (confirmId !== tenant._id) {
      setConfirmId(tenant._id);
      return;
    }
    setConfirmId(null);
    setError("");
    setMessage("");
    const previous = tenants;
    setTenants((list) => list.map((t) => (t._id === tenant._id ? { ...t, status: nextStatus } : t)));
    try {
      await api(`/tenants/${tenant._id}/status`, {
        body: JSON.stringify({ status: nextStatus }),
        method: "PATCH",
      });
      setMessage(nextStatus === "disabled" ? `${tenant.name} is now deactivated` : `${tenant.name} is active again`);
      loadTenants();
      loadSummary();
    } catch (err) {
      setTenants(previous);
      if (await redirectOnAuthError(err)) return;
      setError(err.message);
    }
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleCreate(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const data = await api("/tenants", { body: JSON.stringify(form), method: "POST" });
      setRegisterSuccess({ link: data.link, name: data.tenant.name, slug: data.tenant.slug });
      setForm({
        address: "",
        businessType: "pharmacy",
        name: "",
        ownerEmail: "",
        ownerName: "",
        ownerPassword: "",
        phone: "",
      });
      loadTenants();
      loadSummary();
    } catch (err) {
      if (await redirectOnAuthError(err)) return;
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleBranchCreate(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const data = await api("/branches", {
        body: JSON.stringify({ ...branchForm, tenantId: selectedTenantId }),
        method: "POST",
      });
      setMessage(`Branch ${data.branch.name} created`);
      setBranchForm({ address: "", city: "", invoicePrefix: "", name: "", phone: "" });
      loadBranches(selectedTenantId);
    } catch (err) {
      if (await redirectOnAuthError(err)) return;
      setError(err.message);
    }
  }

  function copyLink(link) {
    const full = absoluteShopLink(link);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(full).then(() => setMessage("Shop link copied")).catch(() => setMessage(`Shop link: ${full}`));
    } else {
      setMessage(`Shop link: ${full}`);
    }
  }

  function handleLogout() {
    clearSession();
    navigate("/login");
  }

  const previewSlug = slugFromName(form.name);
  const previewLink = previewSlug ? absoluteShopLink(`/t/${previewSlug}`) : absoluteShopLink("/t/your-shop");

  // Until the role check above has passed, render nothing. This keeps a
  // shop owner from ever seeing admin stats, even for a single frame.
  if (!authorized) return null;

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-cream/95 px-4 py-3 shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <Link className="flex items-center gap-3" to="/admin">
            <ArcSaleLogo size={44} />
            <span>
              <span className="block text-2xl font-bold text-teal">ArcSale</span>
              <span className="block text-xs font-bold text-stone-600">Admin Home</span>
            </span>
          </Link>
          <nav className="flex flex-wrap items-center gap-2">
            <button
              className={`rounded-md px-4 py-2 font-bold ${view === "home" ? "bg-teal text-white" : "bg-white text-ink ring-1 ring-stone-300"}`}
              onClick={() => goTo("home")}
              type="button"
            >
              Admin Home
            </button>
            <button
              className={`rounded-md px-4 py-2 font-bold ${view === "shops" ? "bg-teal text-white" : "bg-white text-ink ring-1 ring-stone-300"}`}
              onClick={() => goTo("shops")}
              type="button"
            >
              All Shops
            </button>
            <button className="rounded-md bg-teal px-5 py-2 font-bold text-white shadow-sm hover:bg-leaf" onClick={() => { setRegisterSuccess(null); setRegisterOpen(true); }} type="button">
              Register Shop
            </button>
            <button className="rounded-md bg-white px-4 py-2 font-bold text-ink ring-1 ring-stone-300" onClick={handleLogout} type="button">
              Logout
            </button>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6">
        <p className="text-xl font-bold">Welcome {displayName || "Admin"}</p>
        <p className="text-stone-600">Manage shops, check shop health and keep every point of sale running.</p>
        <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={handleNameSave}>
          <label className="text-sm font-bold" htmlFor="displayName">Your display name</label>
          <input className="rounded-md border border-stone-300 bg-white px-3 py-2" id="displayName" maxLength={60} onChange={(event) => setDisplayName(event.target.value)} value={displayName} />
          <button className="rounded-md bg-teal px-4 py-2 font-bold text-white" type="submit">Save name</button>
        </form>
        {error ? <p className="mt-4 rounded-md bg-red-50 px-4 py-2 text-sm font-bold text-red-700">{error}</p> : null}
        {message ? <p className="mt-4 rounded-md bg-emerald-50 px-4 py-2 text-sm font-bold text-leaf">{message}</p> : null}

        {view === "home" ? (
          <div>
            <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard label="Total shops" value={stats.totalShops} />
              <StatCard label="Active shops" value={stats.activeShops} />
              <StatCard label="Inactive shops" value={stats.disabledShops} />
              <StatCard label="Products" value={stats.totalProducts} />
              <StatCard label="Orders today" value={stats.todayOrders} />
              <StatCard label="Sales today" value={`Rs ${stats.todayTotal}`} />
            </section>

            <section className="mt-6 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">Shop health and repair</h2>
                  <p className="text-sm text-stone-600">Shops with low stock or missing address and phone. Open a shop to repair it.</p>
                </div>
                <button className="rounded-md bg-cream px-4 py-2 font-bold text-teal ring-1 ring-stone-300" onClick={() => goTo("shops")} type="button">
                  View all shops
                </button>
              </div>
              {stats.health && stats.health.length > 0 ? (
                <ul className="mt-4 divide-y divide-stone-200">
                  {stats.health.map((h) => (
                    <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={h.tenantId}>
                      <div className="flex items-center gap-3">
                        <ShopArt className="h-12 w-16 rounded-md ring-1 ring-stone-200" type={h.businessType} />
                        <div>
                          <p className="font-bold">{h.name}</p>
                          <p className="text-sm text-stone-600">
                            {h.lowStockCount > 0 ? `${h.lowStockCount} low stock items` : ""}
                            {h.lowStockCount > 0 && h.brandingMissing ? " | " : ""}
                            {h.brandingMissing ? "Address or phone missing" : ""}
                          </p>
                          {h.status !== "active" ? <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">Deactivated</span> : null}
                        </div>
                      </div>
                      <a
                        className="rounded-md bg-teal px-4 py-2 font-bold text-white"
                        href={absoluteShopLink(`/t/${h.slug}`)}
                        rel="noreferrer"
                        target="_blank"
                      >
                        Open to repair
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-stone-600">All shops look healthy. No low stock and no missing shop details.</p>
              )}
            </section>

            <section className="mt-6 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold">Branches</h2>
              <p className="text-sm text-stone-600">Create branches under a shop. Each branch gets its own invoice prefix, for example LHR for Lahore and KHI for Karachi.</p>
              <div className="mt-4">
                <label className="block text-sm font-bold" htmlFor="branchTenant">Shop</label>
                <select
                  className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
                  id="branchTenant"
                  onChange={(e) => {
                    setSelectedTenantId(e.target.value);
                    loadBranches(e.target.value);
                  }}
                  value={selectedTenantId}
                >
                  <option value="">Select a shop</option>
                  {tenants.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              {selectedTenantId ? (
                <div>
                  {branches.length === 0 ? (
                    <p className="mt-3 text-stone-600">No branches yet for this shop.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-stone-200">
                      {branches.map((b) => (
                        <li className="py-2" key={b.id}>
                          <p className="font-bold">{b.name}</p>
                          <p className="text-sm text-stone-600">
                            {b.city}
                            {b.invoicePrefix ? ` | Invoices ${b.invoicePrefix}-0001` : ""}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                  <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={handleBranchCreate}>
                    <div>
                      <label className="block text-sm font-bold" htmlFor="branchName">Branch name</label>
                      <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="branchName" onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} required value={branchForm.name} />
                    </div>
                    <div>
                      <label className="block text-sm font-bold" htmlFor="branchCity">City</label>
                      <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="branchCity" onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} value={branchForm.city} />
                    </div>
                    <div>
                      <label className="block text-sm font-bold" htmlFor="branchPrefix">Invoice prefix</label>
                      <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="branchPrefix" onChange={(e) => setBranchForm({ ...branchForm, invoicePrefix: e.target.value })} placeholder="LHR" value={branchForm.invoicePrefix} />
                    </div>
                    <div>
                      <label className="block text-sm font-bold" htmlFor="branchPhone">Phone</label>
                      <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="branchPhone" onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} value={branchForm.phone} />
                    </div>
                    <div>
                      <label className="block text-sm font-bold" htmlFor="branchAddress">Address</label>
                      <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="branchAddress" onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} value={branchForm.address} />
                    </div>
                    <div className="flex items-end">
                      <button className="w-full rounded-md bg-teal px-4 py-2 font-bold text-white" type="submit">
                        Add branch
                      </button>
                    </div>
                  </form>
                </div>
              ) : null}
            </section>

            <section className="mt-6 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-4">
                <ArcSaleLogo size={52} />
                <div>
                  <h2 className="text-xl font-bold">Arcignite support</h2>
                  <p className="text-sm text-stone-600">Arcignite helps with first time setup, item import and cashier training. Visit arcignite.com for more about our services.</p>
                  <a className="mt-2 inline-block rounded-md bg-teal px-4 py-2 font-bold text-white" href="https://arcignite.com/" rel="noreferrer" target="_blank">
                    Visit arcignite.com
                  </a>
                </div>
              </div>
            </section>
          </div>
        ) : (
          <div>
            <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">All Shops</h2>
                <p className="text-stone-600">{filteredTenants.length} of {tenants.length} shops</p>
              </div>
              <button className="rounded-md bg-teal px-5 py-2 font-bold text-white shadow-sm hover:bg-leaf" onClick={() => { setRegisterSuccess(null); setRegisterOpen(true); }} type="button">
                Register Shop
              </button>
            </div>

            <div className="mt-4 grid gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm md:grid-cols-3">
              <div>
                <label className="block text-sm font-bold" htmlFor="shopSearch">Search shops</label>
                <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="shopSearch" onChange={(e) => setSearch(e.target.value)} placeholder="Shop name or link" value={search} />
              </div>
              <div>
                <label className="block text-sm font-bold" htmlFor="statusFilter">Status</label>
                <select className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="statusFilter" onChange={(e) => setStatusFilter(e.target.value)} value={statusFilter}>
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="disabled">Inactive</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold" htmlFor="typeFilter">Business type</label>
                <select className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="typeFilter" onChange={(e) => setTypeFilter(e.target.value)} value={typeFilter}>
                  <option value="all">All types</option>
                  {BUSINESS_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {filteredTenants.length === 0 ? (
              <p className="mt-6 rounded-xl border border-stone-200 bg-white p-6 text-stone-600 shadow-sm">No shops match this search. Register the first shop above.</p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {filteredTenants.map((t) => (
                  <article className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm" key={t._id}>
                    <ShopArt className="h-32 w-full object-cover" type={t.businessType} />
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-xl font-bold">{t.name}</h3>
                        <span className={`rounded-full px-2 py-1 text-xs font-bold ${t.status === "active" ? "bg-emerald-100 text-leaf" : "bg-red-100 text-red-700"}`}>
                          {t.status === "active" ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-stone-600">
                        <span className="rounded-md bg-cream px-2 py-0.5 font-bold text-teal ring-1 ring-stone-200">{typeLabel(t.businessType)}</span>
                        {t.phone ? ` | ${t.phone}` : ""}
                      </p>
                      <p className="mt-2 break-all text-sm text-stone-600">Shop link: {absoluteShopLink(`/t/${t.slug}`)}</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <a className="rounded-md bg-teal px-4 py-2 font-bold text-white" href={absoluteShopLink(`/t/${t.slug}`)} rel="noreferrer" target="_blank">
                          Open POS
                        </a>
                        <button className="rounded-md bg-cream px-4 py-2 font-bold text-teal ring-1 ring-stone-300" onClick={() => copyLink(`/t/${t.slug}`)} type="button">
                          Copy link
                        </button>
                        <button
                          className={`rounded-md px-4 py-2 font-bold ${t.status === "active" ? "bg-red-50 text-red-700 ring-1 ring-red-200" : "bg-emerald-50 text-leaf ring-1 ring-emerald-200"}`}
                          onClick={() => handleStatus(t)}
                          type="button"
                        >
                          {confirmId === t._id
                            ? t.status === "active"
                              ? "Confirm deactivate"
                              : "Confirm activate"
                            : t.status === "active"
                              ? "Deactivate"
                              : "Activate"}
                        </button>
                      </div>
                      {confirmId === t._id ? (
                        <p className="mt-2 text-sm font-bold text-red-700">
                          {t.status === "active" ? "Staff will not be able to log in until the shop is active again." : "Staff will be able to log in again."}
                        </p>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
        <p className="mt-6 text-center text-sm text-stone-500">Powered by Arcignite</p>
      </div>

      {registerOpen ? (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 px-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-stone-200 bg-white p-6 shadow-lg">
            {registerSuccess ? (
              <div className="text-center">
                <p className="text-3xl font-bold text-leaf">Shop registered</p>
                <p className="mt-2 text-stone-600">{registerSuccess.name} is active and ready to bill. Its personal POS link is:</p>
                <p className="mt-3 break-all rounded-md bg-cream px-4 py-3 font-bold text-teal ring-1 ring-stone-200">{absoluteShopLink(registerSuccess.link)}</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <a className="rounded-md bg-teal px-5 py-2 font-bold text-white" href={absoluteShopLink(registerSuccess.link)} rel="noreferrer" target="_blank">
                    Open POS
                  </a>
                  <button className="rounded-md bg-cream px-4 py-2 font-bold text-teal ring-1 ring-stone-300" onClick={() => copyLink(registerSuccess.link)} type="button">
                    Copy link
                  </button>
                  <button className="rounded-md bg-white px-4 py-2 font-bold text-ink ring-1 ring-stone-300" onClick={() => setRegisterOpen(false)} type="button">
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <ArcSaleLogo size={36} />
                    <div>
                      <h2 className="text-2xl font-bold">Register Shop</h2>
                      <p className="text-sm text-stone-600">The shop gets its own link and its own owner login. The shop starts empty and the owner adds their own products.</p>
                    </div>
                  </div>
                  <button className="rounded-md bg-cream px-3 py-1 font-bold text-ink ring-1 ring-stone-300" onClick={() => setRegisterOpen(false)} type="button">
                    Close
                  </button>
                </div>
                <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={handleCreate}>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-bold" htmlFor="name">Shop name</label>
                    <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="name" onChange={(e) => updateField("name", e.target.value)} required value={form.name} />
                  </div>
                  <div className="md:col-span-2">
                    <span className="block text-sm font-bold">Business type</span>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {BUSINESS_TYPES.map((t) => (
                        <button
                          className={`overflow-hidden rounded-lg border text-left ${form.businessType === t.value ? "border-teal ring-2 ring-teal" : "border-stone-200"}`}
                          key={t.value}
                          onClick={() => updateField("businessType", t.value)}
                          type="button"
                        >
                          <ShopArt className="h-16 w-full object-cover" type={t.value} />
                          <span className="block px-2 py-1 text-xs font-bold">{t.label}</span>
                          <span className="block px-2 pb-2 text-[11px] text-stone-600">{t.hint}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-bold" htmlFor="address">Address</label>
                    <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="address" onChange={(e) => updateField("address", e.target.value)} value={form.address} />
                  </div>
                  <div>
                    <label className="block text-sm font-bold" htmlFor="phone">Phone</label>
                    <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="phone" onChange={(e) => updateField("phone", e.target.value)} value={form.phone} />
                  </div>
                  <div>
                    <label className="block text-sm font-bold" htmlFor="ownerName">Owner name</label>
                    <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="ownerName" onChange={(e) => updateField("ownerName", e.target.value)} required value={form.ownerName} />
                  </div>
                  <div>
                    <label className="block text-sm font-bold" htmlFor="ownerEmail">Owner email</label>
                    <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="ownerEmail" onChange={(e) => updateField("ownerEmail", e.target.value)} required type="email" value={form.ownerEmail} />
                  </div>
                  <div>
                    <label className="block text-sm font-bold" htmlFor="ownerPassword">Owner password</label>
                    <input className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal" id="ownerPassword" onChange={(e) => updateField("ownerPassword", e.target.value)} required type="password" value={form.ownerPassword} />
                  </div>
                  <div className="rounded-md bg-cream p-3 ring-1 ring-stone-200">
                    <p className="text-sm font-bold">Shop link preview</p>
                    <p className="break-all text-sm text-teal">{previewLink}</p>
                  </div>
                  <div className="md:col-span-2">
                    <button className="w-full rounded-md bg-teal px-4 py-2 font-bold text-white hover:bg-leaf disabled:opacity-60" disabled={loading} type="submit">
                      {loading ? "Please wait" : "Create shop"}
                    </button>
                  </div>
                </form>
                {error ? <p className="mt-3 text-sm font-bold text-red-700">{error}</p> : null}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

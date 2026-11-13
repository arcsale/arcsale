import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, clearSession, saveSession } from "../api.js";
import { ARCSALE_LOGO } from "../assets/brandImages.js";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api("/auth/login", {
        body: JSON.stringify({ email, password }),
        method: "POST",
      });
      saveSession(data.token, data.user);
      if (data.user.role === "superadmin") {
        navigate("/admin");
      } else if (data.user.tenantSlug) {
        navigate(`/t/${data.user.tenantSlug}`);
      } else {
        // A shop owner or cashier must never land on the admin page.
        // If the login reply has no shop link, look the shop up, and
        // if that fails, send them back to login with a clear message.
        try {
          const me = await api("/tenants/me");
          if (me && me.slug) {
            navigate(`/t/${me.slug}`);
          } else {
            throw new Error("Shop not found");
          }
        } catch (lookupErr) {
          clearSession();
          setError("Your shop could not be found. Please contact support.");
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
        <img alt="ArcSale logo" className="mx-auto h-16 w-16 object-contain" src={ARCSALE_LOGO} style={{ mixBlendMode: "multiply" }} />
        <h1 className="mt-2 text-center text-3xl font-bold text-teal">ArcSale</h1>
        <p className="mt-1 text-center text-stone-600">Sell Faster. Manage Smarter.</p>
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-bold" htmlFor="email">
              Email
            </label>
            <input
              className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
              id="email"
              onChange={(e) => setEmail(e.target.value)}
              required
              type="email"
              value={email}
            />
          </div>
          <div>
            <label className="block text-sm font-bold" htmlFor="password">
              Password
            </label>
            <input
              className="mt-1 w-full rounded-md border border-stone-300 bg-cream px-3 py-2 outline-none focus:border-teal"
              id="password"
              onChange={(e) => setPassword(e.target.value)}
              required
              type="password"
              value={password}
            />
          </div>
          {error ? <p className="text-sm font-bold text-red-700">{error}</p> : null}
          <button
            className="w-full rounded-md bg-teal px-4 py-2 font-bold text-white hover:bg-leaf disabled:opacity-60"
            disabled={loading}
            type="submit"
          >
            {loading ? "Please wait" : "Login"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-stone-500">Powered by Arcignite</p>
      </div>
    </div>
  );
}

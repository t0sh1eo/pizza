import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft, Bike, Eye, EyeOff, Mail, Lock, MapPin, Phone, LogOut, PackageOpen, StickyNote, Bell } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.03] py-3.5 pl-11 pr-4 text-sm text-white placeholder:text-neutral-600 font-body tracking-wide transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50";

const STATUS_LABELS = { assegnata: "Assegnata", in_consegna: "In consegna", consegnata: "Consegnata" };
const STATUS_STYLES = {
  assegnata: "border-white/20 bg-white/[0.05] text-neutral-300",
  in_consegna: "border-[#d4af37]/50 bg-[#d4af37]/10 text-[#d4af37]",
  consegnata: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
};
const NEXT_STATUS = { assegnata: "in_consegna", in_consegna: "consegnata" };
const NEXT_LABEL = { assegnata: "Presa in carico", in_consegna: "Segna consegnata" };

const urlBase64ToUint8Array = (value) => {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
};

function formatApiErrorDetail(detail) {
  if (detail == null) return "Credenziali non valide";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).filter(Boolean).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

export const RiderArea = () => {
  const [rider, setRider] = useState(undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [deliveries, setDeliveries] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [pushState, setPushState] = useState("default");

  const subscribePush = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushState("unsupported");
      return;
    }
    try {
      const { data } = await axios.get(`${API}/push/public-key`);
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => setTimeout(() => reject(new Error("sw timeout")), 8000)),
      ]);
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ||
        (await Promise.race([
          reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(data.publicKey),
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error("subscribe timeout")), 10000)),
        ]));
      if (!sub) {
        setPushState("default");
        return;
      }
      await axios.post(`${API}/push/subscribe`, sub.toJSON(), { withCredentials: true });
      setPushState("on");
    } catch (e) {
      console.error(e);
      setPushState(Notification.permission === "denied" ? "denied" : "default");
    }
  }, []);

  const enablePush = async () => {
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      await subscribePush();
    } else {
      setPushState("denied");
    }
  };

  useEffect(() => {
    if (!rider || !("Notification" in window)) {
      if (rider) setPushState("unsupported");
      return;
    }
    if (Notification.permission === "granted") {
      subscribePush();
    } else if (Notification.permission === "denied") {
      setPushState("denied");
    } else {
      setPushState("default");
    }
  }, [rider, subscribePush]);

  const loadDeliveries = useCallback(async () => {
    setListLoading(true);
    try {
      const { data } = await axios.get(`${API}/deliveries/mine`, { withCredentials: true });
      setDeliveries(data);
    } catch (e) {
      console.error(e);
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    axios
      .get(`${API}/auth/me`, { withCredentials: true })
      .then((res) => {
        if (res.data.role === "rider") {
          setRider(res.data);
          loadDeliveries();
        } else {
          setRider(null);
        }
      })
      .catch(() => setRider(null));
  }, [loadDeliveries]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Inserisci un indirizzo email valido");
      return;
    }
    setLoading(true);
    try {
      const { data } = await axios.post(
        `${API}/auth/rider-login`,
        { email: email.trim(), password },
        { withCredentials: true }
      );
      setRider(data);
      loadDeliveries();
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail));
    } finally {
      setLoading(false);
    }
  };

  const advance = async (delivery) => {
    const next = NEXT_STATUS[delivery.status];
    if (!next) return;
    try {
      const { data } = await axios.patch(
        `${API}/deliveries/${delivery.id}/status`,
        { status: next },
        { withCredentials: true }
      );
      setDeliveries((prev) => prev.map((d) => (d.id === delivery.id ? data : d)));
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogout = async () => {
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
    } catch (e) {
      console.error(e);
    }
    setRider(null);
    setEmail("");
    setPassword("");
    setDeliveries([]);
  };

  if (rider === undefined) {
    return (
      <main className="relative z-10 flex min-h-screen w-full items-center justify-center">
        <div className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Verifica sessione…</div>
      </main>
    );
  }

  if (!rider) {
    return (
      <main className="relative z-10 flex min-h-screen w-full items-center justify-center px-6 py-16">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease }}
          className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-10 md:p-12 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8)]"
        >
          <div className="mb-8 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10">
              <Bike className="h-5 w-5 text-[#d4af37]" strokeWidth={1.5} />
            </span>
            <span className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">
              Pizzeria Siciliana · Fattorini
            </span>
          </div>

          <h1 className="font-heading text-4xl md:text-5xl leading-[1.05] tracking-tight text-white" data-testid="rider-login-title">
            Area <span className="italic text-[#d4af37]">Consegne</span>
          </h1>
          <p className="mt-4 text-sm text-neutral-400 font-body">
            Accedi con le credenziali assegnate dalla pizzeria per vedere le tue consegne.
          </p>

          <form onSubmit={handleLogin} className="mt-10 flex flex-col gap-6" noValidate>
            <div>
              <label htmlFor="rider-email-input" className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" strokeWidth={1.5} />
                <input
                  id="rider-email-input"
                  data-testid="rider-login-email-input"
                  type="email"
                  autoComplete="email"
                  placeholder="fattorino@pizzeria.it"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(""); }}
                  className={inputClass}
                  aria-label="Email fattorino"
                />
              </div>
            </div>

            <div>
              <label htmlFor="rider-password-input" className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" strokeWidth={1.5} />
                <input
                  id="rider-password-input"
                  data-testid="rider-login-password-input"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputClass} pr-12`}
                  aria-label="Password fattorino"
                />
                <button
                  type="button"
                  data-testid="rider-password-toggle-button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Nascondi password" : "Mostra password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-neutral-500 transition-colors duration-300 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
                </button>
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.p
                  data-testid="rider-login-error"
                  initial={{ opacity: 0, y: -8, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, y: -8, height: 0 }}
                  className="overflow-hidden rounded-lg border border-[#ff453a]/30 bg-[#ff453a]/10 px-4 py-3 text-sm text-[#ff6b61] font-body"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <motion.button
              type="submit"
              data-testid="rider-login-submit-button"
              disabled={loading}
              whileHover={{ scale: 1.01, boxShadow: "0 0 40px rgba(212,175,55,0.25)" }}
              whileTap={{ scale: 0.97 }}
              className="w-full rounded-full bg-[#d4af37] px-6 py-4 text-sm font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60 focus:ring-offset-2 focus:ring-offset-[#0a0a0a] disabled:opacity-60"
            >
              {loading ? "Accesso in corso…" : "Accedi alle Consegne"}
            </motion.button>
          </form>

          <div className="mt-8 text-center">
            <Link
              to="/"
              data-testid="back-home-link"
              className="text-xs uppercase tracking-[0.2em] text-neutral-500 font-body transition-colors duration-300 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
            >
              ← Torna alla Home
            </Link>
          </div>
        </motion.div>
      </main>
    );
  }

  return (
    <main data-testid="rider-dashboard" className="relative z-10 mx-auto min-h-screen w-full max-w-3xl px-6 py-12">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/"
            data-testid="back-home-link"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-neutral-500 font-body transition-colors duration-300 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            Home
          </Link>
          {pushState === "default" && (
            <button
              data-testid="enable-push-button"
              onClick={enablePush}
              className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-[#d4af37] font-body transition-colors duration-300 hover:bg-[#d4af37] hover:text-[#0a0a0a] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
            >
              <Bell className="h-3.5 w-3.5" strokeWidth={1.5} />
              Attiva Notifiche
            </button>
          )}
          {pushState === "on" && (
            <span data-testid="push-active-chip" className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-emerald-400 font-body">
              <Bell className="h-3.5 w-3.5" strokeWidth={1.5} />
              Notifiche attive
            </span>
          )}
          {pushState === "denied" && (
            <span data-testid="push-denied-chip" className="inline-flex items-center gap-2 rounded-full border border-white/10 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">
              <Bell className="h-3.5 w-3.5" strokeWidth={1.5} />
              Notifiche bloccate dal browser
            </span>
          )}
          <button
            data-testid="rider-logout-button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-neutral-300 font-body transition-colors duration-300 hover:border-[#d4af37]/60 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
            Esci
          </button>
        </div>

        <p className="mt-10 text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Area Consegne</p>
        <h1 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
          Ciao, <span className="italic text-[#d4af37]">{rider.name}</span>
        </h1>
        <p className="mt-3 text-sm text-neutral-400 font-body" data-testid="rider-delivery-count">
          {listLoading
            ? "Caricamento consegne…"
            : `${deliveries.length} ${deliveries.length === 1 ? "consegna assegnata" : "consegne assegnate"}`}
        </p>
      </motion.div>

      {!listLoading && deliveries.length === 0 && (
        <div
          data-testid="rider-deliveries-empty"
          className="mt-12 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-8 py-16 text-center"
        >
          <PackageOpen className="h-8 w-8 text-neutral-600" strokeWidth={1.5} />
          <p className="font-heading text-2xl text-white">Nessuna consegna assegnata</p>
          <p className="text-sm text-neutral-400 font-body">Quando la pizzeria ti assegna una consegna, apparirà qui.</p>
        </div>
      )}

      <div className="mt-10 flex flex-col gap-5 pb-10">
        <AnimatePresence>
          {deliveries.map((d, i) => (
            <motion.article
              key={d.id}
              data-testid={`delivery-card-${d.id}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.5, ease, delay: i * 0.06 }}
              className={`rounded-2xl border bg-white/[0.04] p-6 backdrop-blur-xl transition-colors duration-300 ${
                d.status === "consegnata" ? "border-white/5 opacity-60" : "border-white/10"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-heading text-2xl tracking-tight text-white">{d.customer_name}</h3>
                  <p className="mt-2 flex items-center gap-2 text-sm text-neutral-300 font-body">
                    <MapPin className="h-4 w-4 shrink-0 text-[#d4af37]" strokeWidth={1.5} />
                    {d.address}
                  </p>
                  {d.phone && (
                    <a
                      href={`tel:${d.phone}`}
                      className="mt-1.5 flex items-center gap-2 text-sm text-neutral-400 font-body transition-colors duration-300 hover:text-[#d4af37]"
                    >
                      <Phone className="h-4 w-4 shrink-0 text-neutral-500" strokeWidth={1.5} />
                      {d.phone}
                    </a>
                  )}
                  {d.note && (
                    <p className="mt-1.5 flex items-center gap-2 text-sm text-neutral-500 font-body">
                      <StickyNote className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                      {d.note}
                    </p>
                  )}
                </div>
                <span
                  data-testid={`delivery-status-${d.id}`}
                  className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.15em] font-body ${STATUS_STYLES[d.status]}`}
                >
                  {STATUS_LABELS[d.status]}
                </span>
              </div>
              {NEXT_STATUS[d.status] && (
                <motion.button
                  data-testid={`delivery-advance-button-${d.id}`}
                  onClick={() => advance(d)}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.97 }}
                  className="mt-5 w-full rounded-full bg-[#d4af37] px-6 py-3 text-xs font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60"
                >
                  {NEXT_LABEL[d.status]}
                </motion.button>
              )}
            </motion.article>
          ))}
        </AnimatePresence>
      </div>
    </main>
  );
};


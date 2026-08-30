import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft, Pizza as PizzaIcon, Mail, Lock, Eye, EyeOff, User, Phone, MapPin, Hash, LogOut, ShoppingCart, Plus, Minus, CreditCard, Banknote, ReceiptText, CheckCircle2, Clock, Bell } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { OrderTimeline } from "@/components/OrderTimeline";
import { CustomerReservations } from "@/components/CustomerReservations";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const formatPrice = (value) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.03] py-3.5 pl-11 pr-4 text-sm text-white placeholder:text-neutral-600 font-body tracking-wide transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50";

const labelClass = "mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500 font-body";

const ORDER_STATUS_LABELS = {
  ricevuto: "Ricevuto",
  in_preparazione: "In Preparazione",
  in_consegna: "In Consegna",
  consegnato: "Consegnato",
};
const ORDER_STATUS_STYLES = {
  ricevuto: "border-white/20 bg-white/[0.05] text-neutral-300",
  in_preparazione: "border-[#d4af37]/50 bg-[#d4af37]/10 text-[#d4af37]",
  in_consegna: "border-orange-400/50 bg-orange-400/10 text-orange-300",
  consegnato: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
};
const PAYMENT_LABELS = {
  pagato: "Pagato online",
  pending: "Pagamento in attesa",
  alla_consegna: "Pagamento alla consegna",
};

const urlBase64ToUint8Array = (value) => {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
};

function formatApiErrorDetail(detail, fallback) {
  if (detail == null) return fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).filter(Boolean).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

const Field = ({ id, testid, label, icon: Icon, right, ...props }) => (
  <div>
    <label htmlFor={id} className={labelClass}>{label}</label>
    <div className="relative">
      <Icon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" strokeWidth={1.5} />
      <input id={id} data-testid={testid} aria-label={label} className={right ? `${inputClass} pr-12` : inputClass} {...props} />
      {right}
    </div>
  </div>
);

export const CustomerMenu = () => {
  const [customer, setCustomer] = useState(undefined);
  const [mode, setMode] = useState("register");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [pizzas, setPizzas] = useState([]);
  const [pizzasLoading, setPizzasLoading] = useState(false);
  const [hours, setHours] = useState(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [streetNumber, setStreetNumber] = useState("");

  const [cart, setCart] = useState({});
  const [cartOpen, setCartOpen] = useState(false);
  const [step, setStep] = useState("cart");
  const [paymentMethod, setPaymentMethod] = useState("carta");
  const [deliveryTime, setDeliveryTime] = useState("asap");
  const [orderNote, setOrderNote] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orders, setOrders] = useState([]);
  const [orderPlaced, setOrderPlaced] = useState(false);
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
    if (!customer || !("Notification" in window)) return;
    if (Notification.permission === "granted") {
      subscribePush();
    } else if (Notification.permission === "denied") {
      setPushState("denied");
    }
  }, [customer, subscribePush]);

  const loadMenu = useCallback(async () => {
    setPizzasLoading(true);
    try {
      const { data } = await axios.get(`${API}/pizzas`);
      setPizzas(data.filter((p) => p.available));
    } catch (e) {
      console.error(e);
    } finally {
      setPizzasLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/orders/mine`, { withCredentials: true });
      setOrders(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    axios
      .get(`${API}/auth/me`, { withCredentials: true })
      .then((res) => {
        if (res.data.role === "customer") {
          setCustomer(res.data);
          loadMenu();
          loadOrders();
        } else {
          setCustomer(null);
        }
      })
      .catch(() => setCustomer(null));
    axios
      .get(`${API}/settings/hours`)
      .then((r) => setHours(r.data))
      .catch(() => {});
  }, [loadMenu, loadOrders]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Inserisci un indirizzo email valido");
      return;
    }
    if (mode === "register" && password.length < 6) {
      setError("La password deve avere almeno 6 caratteri");
      return;
    }
    setLoading(true);
    try {
      const url = mode === "register" ? `${API}/auth/customer-register` : `${API}/auth/customer-login`;
      const payload =
        mode === "register"
          ? { name, email: email.trim(), password, phone, address, street_number: streetNumber }
          : { email: email.trim(), password };
      const { data } = await axios.post(url, payload, { withCredentials: true });
      setCustomer(data);
      loadMenu();
      loadOrders();
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail, "Credenziali non valide"));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
    } catch (e) {
      console.error(e);
    }
    setCustomer(null);
    setPassword("");
    setError("");
    setCart({});
    setOrders([]);
    setOrderPlaced(false);
  };

  const addToCart = (pizza) => {
    setCart((prev) => ({
      ...prev,
      [pizza.id]: { pizza, qty: (prev[pizza.id]?.qty || 0) + 1 },
    }));
  };

  const changeQty = (pizzaId, delta) => {
    setCart((prev) => {
      const entry = prev[pizzaId];
      if (!entry) return prev;
      const qty = entry.qty + delta;
      const next = { ...prev };
      if (qty <= 0) delete next[pizzaId];
      else next[pizzaId] = { ...entry, qty };
      return next;
    });
  };

  const cartCount = useMemo(() => Object.values(cart).reduce((a, c) => a + c.qty, 0), [cart]);
  const cartTotal = useMemo(
    () => Object.values(cart).reduce((a, c) => a + c.qty * c.pizza.price, 0),
    [cart]
  );

  const timeSlots = useMemo(() => {
    const slots = [];
    const start = new Date(Date.now() + 45 * 60000);
    start.setMinutes(Math.ceil(start.getMinutes() / 30) * 30, 0, 0);
    const cursor = new Date(start);
    const inWindow = (d) => {
      if (!hours) return true;
      const jsDay = (d.getDay() + 6) % 7;
      if ((hours.closed_days || []).includes(jsDay)) return false;
      const t = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      return (
        (hours.lunch_enabled && hours.lunch_open <= t && t <= hours.lunch_close) ||
        (hours.dinner_enabled && hours.dinner_open <= t && t <= hours.dinner_close)
      );
    };
    while (cursor.getHours() < 23 && slots.length < 20) {
      if (inWindow(cursor)) {
        slots.push(
          `${String(cursor.getHours()).padStart(2, "0")}:${String(cursor.getMinutes()).padStart(2, "0")}`
        );
      }
      cursor.setMinutes(cursor.getMinutes() + 30);
    }
    return slots;
  }, [hours]);

  useEffect(() => {
    if (hours && !hours.is_open_now && deliveryTime === "asap" && timeSlots.length > 0) {
      setDeliveryTime(timeSlots[0]);
    }
  }, [hours, timeSlots, deliveryTime]);

  useEffect(() => {
    if (!customer) return;
    const t = setInterval(loadOrders, 10000);
    return () => clearInterval(t);
  }, [customer, loadOrders]);

  const handleCheckout = async () => {
    setOrderError("");
    setOrdering(true);
    try {
      const items = Object.values(cart).map((c) => ({ pizza_id: c.pizza.id, quantity: c.qty }));
      const { data } = await axios.post(
        `${API}/orders/checkout`,
        { items, payment_method: paymentMethod, origin_url: window.location.origin, note: orderNote, delivery_time: deliveryTime },
        { withCredentials: true }
      );
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
        return;
      }
      setCart({});
      setCartOpen(false);
      setStep("cart");
      setOrderNote("");
      setOrderPlaced(true);
      loadOrders();
    } catch (err) {
      setOrderError(formatApiErrorDetail(err.response?.data?.detail, "Errore durante l'ordine"));
    } finally {
      setOrdering(false);
    }
  };

  const eyeButton = (
    <button
      type="button"
      data-testid="customer-password-toggle-button"
      onClick={() => setShowPassword((v) => !v)}
      aria-label={showPassword ? "Nascondi password" : "Mostra password"}
      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-neutral-500 transition-colors duration-300 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
    >
      {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
    </button>
  );

  return (
    <main data-testid="customer-menu" className="relative z-10 mx-auto min-h-screen w-full max-w-6xl px-6 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/"
          data-testid="back-home-link"
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-neutral-500 font-body transition-colors duration-300 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          Torna alla Home
        </Link>
        {customer && (
          <>
            {pushState === "default" && (
              <button
                data-testid="customer-enable-push-button"
                onClick={enablePush}
                className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-[#d4af37] font-body transition-colors duration-300 hover:bg-[#d4af37] hover:text-[#0a0a0a] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
              >
                <Bell className="h-3.5 w-3.5" strokeWidth={1.5} />
                Attiva Notifiche
              </button>
            )}
            {pushState === "on" && (
              <span data-testid="customer-push-active-chip" className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-emerald-400 font-body">
                <Bell className="h-3.5 w-3.5" strokeWidth={1.5} />
                Notifiche attive
              </span>
            )}
            <button
              data-testid="customer-logout-button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-neutral-300 font-body transition-colors duration-300 hover:border-[#d4af37]/60 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
              Esci
            </button>
          </>
        )}
      </div>

      {customer === undefined ? (
        <p className="mt-24 text-center text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">
          Verifica sessione…
        </p>
      ) : !customer ? (
        <div className="flex justify-center">
          <motion.div
            data-testid="customer-auth"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease }}
            className="mt-10 w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-8 md:p-12 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8)]"
          >
            <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Pizzeria Siciliana · Clienti</p>
            <h1 className="mt-3 font-heading text-4xl md:text-5xl leading-[1.05] tracking-tight text-white">
              Ordina la tua <span className="italic text-[#d4af37]">Pizza</span>
            </h1>
            <p className="mt-4 text-sm text-neutral-400 font-body">
              Crea il tuo account una sola volta: indirizzo e telefono restano salvati per le prossime ordinazioni.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-2 rounded-full border border-white/10 bg-black/30 p-1.5">
              <button
                type="button"
                data-testid="customer-register-tab"
                onClick={() => { setMode("register"); setError(""); }}
                className={`rounded-full py-2.5 text-xs uppercase tracking-[0.2em] font-body transition-colors duration-300 focus:outline-none ${
                  mode === "register" ? "bg-[#d4af37] text-[#0a0a0a]" : "text-neutral-400 hover:text-white"
                }`}
              >
                Registrati
              </button>
              <button
                type="button"
                data-testid="customer-login-tab"
                onClick={() => { setMode("login"); setError(""); }}
                className={`rounded-full py-2.5 text-xs uppercase tracking-[0.2em] font-body transition-colors duration-300 focus:outline-none ${
                  mode === "login" ? "bg-[#d4af37] text-[#0a0a0a]" : "text-neutral-400 hover:text-white"
                }`}
              >
                Accedi
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5" noValidate>
              {mode === "register" && (
                <Field id="register-name-input" testid="register-name-input" label="Nome e Cognome" icon={User}
                  type="text" autoComplete="name" placeholder="Mario Rossi" value={name}
                  onChange={(e) => { setName(e.target.value); setError(""); }} />
              )}

              <Field id="customer-email-input" testid="customer-email-input" label="Email" icon={Mail}
                type="email" autoComplete="email" placeholder="mario@esempio.it" value={email}
                onChange={(e) => { setEmail(e.target.value); setError(""); }} />

              <Field id="customer-password-input" testid="customer-password-input" label="Password" icon={Lock}
                type={showPassword ? "text" : "password"} autoComplete={mode === "register" ? "new-password" : "current-password"}
                placeholder={mode === "register" ? "Minimo 6 caratteri" : "••••••••"} value={password}
                onChange={(e) => { setPassword(e.target.value); setError(""); }} right={eyeButton} />

              {mode === "register" && (
                <>
                  <Field id="register-phone-input" testid="register-phone-input" label="Numero di Telefono" icon={Phone}
                    type="tel" autoComplete="tel" placeholder="333 1234567" value={phone}
                    onChange={(e) => { setPhone(e.target.value); setError(""); }} />
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <Field id="register-address-input" testid="register-address-input" label="Indirizzo di Consegna" icon={MapPin}
                        type="text" autoComplete="street-address" placeholder="Via Roma" value={address}
                        onChange={(e) => { setAddress(e.target.value); setError(""); }} />
                    </div>
                    <Field id="register-street-number-input" testid="register-street-number-input" label="N. Civico" icon={Hash}
                      type="text" placeholder="42" value={streetNumber}
                      onChange={(e) => { setStreetNumber(e.target.value); setError(""); }} />
                  </div>
                </>
              )}

              <AnimatePresence>
                {error && (
                  <motion.p
                    data-testid="customer-auth-error"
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
                data-testid="customer-submit-button"
                disabled={loading}
                whileHover={{ scale: 1.01, boxShadow: "0 0 40px rgba(212,175,55,0.25)" }}
                whileTap={{ scale: 0.97 }}
                className="mt-2 w-full rounded-full bg-[#d4af37] px-6 py-4 text-sm font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60 focus:ring-offset-2 focus:ring-offset-[#0a0a0a] disabled:opacity-60"
              >
                {loading ? "Attendere…" : mode === "register" ? "Crea il tuo Account" : "Accedi e Ordina"}
              </motion.button>
            </form>
          </motion.div>
        </div>
      ) : (
        <>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
            className="mt-10"
          >
            <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Pizzeria Siciliana · Menù</p>
            <h1 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white" data-testid="customer-greeting">
              Ciao, <span className="italic text-[#d4af37]">{customer.name}</span>
            </h1>
            <p className="mt-3 text-sm text-neutral-400 font-body">
              Le pizze disponibili di oggi, pronte per te. Consegna a {customer.address} {customer.street_number}.
            </p>
          </motion.div>

          <AnimatePresence>
            {orderPlaced && (
              <motion.div
                data-testid="order-placed-banner"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-8 flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4"
              >
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" strokeWidth={1.5} />
                <p className="text-sm text-emerald-300 font-body">
                  Ordine ricevuto! Pagherai alla consegna. Segui lo stato qui sotto.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {pizzasLoading && (
            <p className="mt-16 text-center text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">
              Caricamento menù…
            </p>
          )}

          {!pizzasLoading && pizzas.length === 0 && (
            <div
              data-testid="customer-menu-empty"
              className="mt-16 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-8 py-16 text-center"
            >
              <PizzaIcon className="h-8 w-8 text-neutral-600" strokeWidth={1.5} />
              <p className="font-heading text-2xl text-white">Nessuna pizza disponibile al momento</p>
              <p className="text-sm text-neutral-400 font-body">Torna a trovarci tra poco.</p>
            </div>
          )}

          <div className="mt-12 grid grid-cols-1 gap-6 pb-10 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence>
              {pizzas.map((pizza, i) => (
                <motion.article
                  key={pizza.id}
                  data-testid={`menu-pizza-card-${pizza.id}`}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, ease, delay: i * 0.06 }}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl transition-colors duration-300 hover:border-[#d4af37]/40"
                >
                  <div className="relative h-44 w-full overflow-hidden bg-black/40">
                    {pizza.image_path ? (
                      <img
                        src={`${API}/files/${pizza.image_path}`}
                        alt={pizza.name}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <PizzaIcon className="h-10 w-10 text-neutral-700" strokeWidth={1} />
                      </div>
                    )}
                    <span className="absolute right-4 top-4 rounded-full border border-[#d4af37]/40 bg-black/60 px-3 py-1 text-sm font-body text-[#d4af37] backdrop-blur-md">
                      {formatPrice(pizza.price)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-3 p-6">
                    <h3 className="font-heading text-2xl tracking-tight text-white">{pizza.name}</h3>
                    {pizza.description && (
                      <p className="text-sm text-neutral-400 font-body">{pizza.description}</p>
                    )}
                    {pizza.ingredients.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {pizza.ingredients.map((ing) => (
                          <span
                            key={ing}
                            className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-neutral-300 font-body"
                          >
                            {ing}
                          </span>
                        ))}
                      </div>
                    )}
                    <motion.button
                      data-testid={`add-to-cart-${pizza.id}`}
                      onClick={() => addToCart(pizza)}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10 px-4 py-2.5 text-xs font-body font-medium uppercase tracking-[0.2em] text-[#d4af37] transition-colors duration-300 hover:bg-[#d4af37] hover:text-[#0a0a0a] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.5} />
                      Aggiungi{cart[pizza.id] ? ` · ${cart[pizza.id].qty}` : ""}
                    </motion.button>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>

          {orders.length > 0 && (
            <section data-testid="my-orders" className="mt-16 pb-24">
              <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">I tuoi ordini</p>
              <h2 className="mt-3 font-heading text-3xl md:text-4xl tracking-tight text-white">
                Stato degli <span className="italic text-[#d4af37]">Ordini</span>
              </h2>
              <div className="mt-8 flex flex-col gap-4">
                {orders.map((o) => (
                  <motion.article
                    key={o.id}
                    data-testid={`order-card-${o.id}`}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease }}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-5 backdrop-blur-xl"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10">
                          <ReceiptText className="h-4 w-4 text-[#d4af37]" strokeWidth={1.5} />
                        </span>
                        <div>
                          <p className="font-body text-sm text-white">
                            {o.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")}
                          </p>
                          <p className="mt-1 text-xs text-neutral-500 font-body">
                            Totale {formatPrice(o.total)} · {PAYMENT_LABELS[o.payment_status] || o.payment_status}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {o.delivery_time && o.delivery_time !== "asap" && (
                          <span className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1 text-xs text-neutral-400 font-body">
                            <Clock className="h-3.5 w-3.5 text-[#d4af37]" strokeWidth={1.5} />
                            ore {o.delivery_time}
                          </span>
                        )}
                        <span
                          data-testid={`order-status-badge-${o.id}`}
                          className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.15em] font-body ${ORDER_STATUS_STYLES[o.status] || ORDER_STATUS_STYLES.ricevuto}`}
                        >
                          {ORDER_STATUS_LABELS[o.status] || o.status}
                        </span>
                      </div>
                    </div>
                    <OrderTimeline status={o.status} testid={`order-timeline-${o.id}`} />
                  </motion.article>
                ))}
              </div>
            </section>
          )}

          <CustomerReservations />
        </>
      )}

      <AnimatePresence>
        {customer && cartCount > 0 && !cartOpen && (
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.4, ease }}
            className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2"
          >
            <button
              data-testid="checkout-open-button"
              onClick={() => { setCartOpen(true); setStep("cart"); }}
              className="flex items-center gap-4 rounded-full border border-[#d4af37]/50 bg-[#141414]/95 px-6 py-4 shadow-[0_20px_60px_-10px_rgba(0,0,0,0.9)] backdrop-blur-xl transition-colors duration-300 hover:border-[#d4af37] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60"
            >
              <span className="relative flex items-center">
                <ShoppingCart className="h-5 w-5 text-[#d4af37]" strokeWidth={1.5} />
                <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#d4af37] text-[10px] font-medium text-[#0a0a0a]">
                  {cartCount}
                </span>
              </span>
              <span className="text-sm text-neutral-300 font-body">{formatPrice(cartTotal)}</span>
              <span className="text-xs font-medium uppercase tracking-[0.2em] text-[#d4af37] font-body">
                Vai alla Cassa
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <Dialog open={cartOpen} onOpenChange={setCartOpen}>
        <DialogContent
          data-testid="cart-dialog"
          className="max-h-[90vh] overflow-y-auto border-white/10 bg-[#111111] text-white sm:rounded-2xl"
        >
          <DialogHeader>
            <DialogTitle className="font-heading text-3xl tracking-tight text-white">
              {step === "cart" ? (
                <>Il tuo <span className="italic text-[#d4af37]">Carrello</span></>
              ) : (
                <>Metodo di <span className="italic text-[#d4af37]">Pagamento</span></>
              )}
            </DialogTitle>
            <DialogDescription className="text-sm text-neutral-500 font-body">
              {step === "cart"
                ? "Controlla le pizze scelte prima di procedere."
                : "Scegli come pagare il tuo ordine."}
            </DialogDescription>
          </DialogHeader>

          {step === "cart" ? (
            <div className="flex flex-col gap-4">
              {Object.values(cart).map(({ pizza, qty }) => (
                <div
                  key={pizza.id}
                  data-testid={`cart-item-${pizza.id}`}
                  className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-heading text-xl text-white">{pizza.name}</p>
                    <p className="text-xs text-neutral-500 font-body">{formatPrice(pizza.price)} cad.</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      data-testid={`cart-decrease-${pizza.id}`}
                      onClick={() => changeQty(pizza.id, -1)}
                      aria-label={`Riduci ${pizza.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-neutral-300 transition-colors duration-300 hover:border-[#d4af37]/60 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                    >
                      <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                    <span className="w-5 text-center text-sm text-white font-body">{qty}</span>
                    <button
                      data-testid={`cart-increase-${pizza.id}`}
                      onClick={() => changeQty(pizza.id, 1)}
                      aria-label={`Aumenta ${pizza.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-neutral-300 transition-colors duration-300 hover:border-[#d4af37]/60 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-white/10 pt-4">
                <span className="text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">Totale</span>
                <span data-testid="cart-total" className="font-heading text-3xl text-[#d4af37]">
                  {formatPrice(cartTotal)}
                </span>
              </div>
              <motion.button
                data-testid="proceed-to-payment-button"
                onClick={() => setStep("pay")}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.97 }}
                className="w-full rounded-full bg-[#d4af37] px-6 py-4 text-sm font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60"
              >
                Prosegui al Pagamento
              </motion.button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <button
                type="button"
                data-testid="pay-card-option"
                onClick={() => setPaymentMethod("carta")}
                className={`flex items-center gap-4 rounded-xl border px-5 py-4 text-left transition-colors duration-300 focus:outline-none focus:ring-1 focus:ring-[#d4af37] ${
                  paymentMethod === "carta"
                    ? "border-[#d4af37]/70 bg-[#d4af37]/10"
                    : "border-white/10 bg-white/[0.03] hover:border-white/25"
                }`}
              >
                <CreditCard className="h-5 w-5 shrink-0 text-[#d4af37]" strokeWidth={1.5} />
                <span>
                  <span className="block text-sm text-white font-body">Carta Online</span>
                  <span className="block text-xs text-neutral-500 font-body">Pagamento sicuro con Stripe</span>
                </span>
              </button>
              <button
                type="button"
                data-testid="pay-cash-option"
                onClick={() => setPaymentMethod("contrassegno")}
                className={`flex items-center gap-4 rounded-xl border px-5 py-4 text-left transition-colors duration-300 focus:outline-none focus:ring-1 focus:ring-[#d4af37] ${
                  paymentMethod === "contrassegno"
                    ? "border-[#d4af37]/70 bg-[#d4af37]/10"
                    : "border-white/10 bg-white/[0.03] hover:border-white/25"
                }`}
              >
                <Banknote className="h-5 w-5 shrink-0 text-[#d4af37]" strokeWidth={1.5} />
                <span>
                  <span className="block text-sm text-white font-body">Alla Consegna</span>
                  <span className="block text-xs text-neutral-500 font-body">Paghi in contanti al fattorino</span>
                </span>
              </button>

              <div>
                <label htmlFor="delivery-time-select" className={labelClass}>Orario di Consegna</label>
                <div className="relative">
                  <Clock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" strokeWidth={1.5} />
                  <select
                    id="delivery-time-select"
                    data-testid="delivery-time-select"
                    value={deliveryTime}
                    onChange={(e) => setDeliveryTime(e.target.value)}
                    aria-label="Orario di consegna"
                    className="w-full appearance-none rounded-lg border border-white/10 bg-white/[0.03] py-3.5 pl-11 pr-4 text-sm text-white font-body transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50"
                  >
                    {(!hours || hours.is_open_now) && (
                      <option value="asap" className="bg-[#111111]">Prima possibile (~45 min)</option>
                    )}
                    {timeSlots.map((s) => (
                      <option key={s} value={s} className="bg-[#111111]">
                        Ore {s}
                      </option>
                    ))}
                  </select>
                </div>
                {hours && !hours.is_open_now && (
                  <p data-testid="closed-hint" className="mt-2 text-xs text-amber-300/80 font-body">
                    Pizzeria attualmente chiusa — l'ordine partirà dalla prossima apertura
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="order-note-input" className={labelClass}>Nota per la pizzeria (facoltativa)</label>
                <input
                  id="order-note-input"
                  data-testid="order-note-input"
                  type="text"
                  placeholder="Es. senza origano, campanello rotto…"
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder:text-neutral-600 font-body transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50"
                />
              </div>

              {orderError && (
                <p data-testid="order-error" className="rounded-lg border border-[#ff453a]/30 bg-[#ff453a]/10 px-4 py-3 text-sm text-[#ff6b61] font-body">
                  {orderError}
                </p>
              )}

              <div className="flex items-center justify-between border-t border-white/10 pt-4">
                <span className="text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">Totale</span>
                <span className="font-heading text-3xl text-[#d4af37]">{formatPrice(cartTotal)}</span>
              </div>

              <motion.button
                data-testid="confirm-order-button"
                onClick={handleCheckout}
                disabled={ordering}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.97 }}
                className="w-full rounded-full bg-[#d4af37] px-6 py-4 text-sm font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60 disabled:opacity-60"
              >
                {ordering ? "Attendere…" : paymentMethod === "carta" ? "Paga con Carta" : "Conferma Ordine"}
              </motion.button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
};



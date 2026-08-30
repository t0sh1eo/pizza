import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft, Pizza as PizzaIcon, Mail, Lock, Eye, EyeOff, User, Phone, MapPin, Hash, LogOut } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const formatPrice = (value) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.03] py-3.5 pl-11 pr-4 text-sm text-white placeholder:text-neutral-600 font-body tracking-wide transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50";

const labelClass = "mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500 font-body";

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

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [streetNumber, setStreetNumber] = useState("");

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

  useEffect(() => {
    axios
      .get(`${API}/auth/me`, { withCredentials: true })
      .then((res) => {
        if (res.data.role === "customer") {
          setCustomer(res.data);
          loadMenu();
        } else {
          setCustomer(null);
        }
      })
      .catch(() => setCustomer(null));
  }, [loadMenu]);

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
          <button
            data-testid="customer-logout-button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-neutral-300 font-body transition-colors duration-300 hover:border-[#d4af37]/60 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
            Esci
          </button>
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
            <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Forno &amp; Brace · Clienti</p>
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
            <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Forno &amp; Brace · Menù</p>
            <h1 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white" data-testid="customer-greeting">
              Ciao, <span className="italic text-[#d4af37]">{customer.name}</span>
            </h1>
            <p className="mt-3 text-sm text-neutral-400 font-body">
              Le pizze disponibili di oggi, pronte per te. Consegna a {customer.address} {customer.street_number}.
            </p>
          </motion.div>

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
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        </>
      )}
    </main>
  );
};


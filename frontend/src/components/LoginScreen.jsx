import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeOff, Mail, Lock, ShieldAlert, Flame } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

const ease = [0.16, 1, 0.3, 1];

const MaskedLine = ({ children, delay }) => (
  <span className="block overflow-hidden">
    <motion.span
      className="block"
      initial={{ y: "110%", opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.9, ease, delay }}
    >
      {children}
    </motion.span>
  </span>
);

const FieldShell = ({ children, index }) => (
  <motion.div
    initial={{ opacity: 0, y: 18 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.7, ease, delay: 0.55 + index * 0.12 }}
  >
    {children}
  </motion.div>
);

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.03] py-3.5 pl-11 pr-4 text-sm text-white placeholder:text-neutral-600 font-body tracking-wide transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50";

export const LoginScreen = ({ onSubmit, error, loading }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    setEmailError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError("Inserisci un indirizzo email valido");
      return;
    }
    onSubmit({ email: email.trim(), password, pin });
  };

  return (
    <motion.div
      key="login"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.96, filter: "blur(6px)" }}
      transition={{ duration: 0.6, ease }}
      className="relative z-10 w-full max-w-md px-6"
    >
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-10 md:p-12 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8)]">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease, delay: 0.15 }}
          className="mb-8 flex items-center gap-3"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10">
            <Flame className="h-4.5 w-4.5 h-5 w-5 text-[#d4af37]" strokeWidth={1.5} />
          </span>
          <span className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">
            Pizzeria Siciliana · Gestionale
          </span>
        </motion.div>

        <h1 className="font-heading text-4xl md:text-5xl leading-[1.05] tracking-tight text-white" data-testid="login-title">
          <MaskedLine delay={0.25}>Accesso Riservato</MaskedLine>
          <MaskedLine delay={0.4}>
            <span className="italic text-[#d4af37]">Amministratore</span>
          </MaskedLine>
        </h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.55 }}
          className="mt-4 text-sm text-neutral-400 font-body"
        >
          Area protetta del gestionale pizzeria. Inserisci le tue credenziali e il codice PIN della struttura.
        </motion.p>

        <form onSubmit={handleSubmit} className="mt-10 flex flex-col gap-7" noValidate>
          <FieldShell index={0}>
            <label htmlFor="email-input" className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" strokeWidth={1.5} />
              <input
                id="email-input"
                data-testid="email-input"
                type="email"
                autoComplete="email"
                placeholder="nome@pizzeria.it"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailError(""); }}
                className={inputClass}
                aria-label="Email amministratore"
              />
            </div>
            <AnimatePresence>
              {emailError && (
                <motion.p
                  data-testid="email-format-error"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-2 overflow-hidden text-xs text-[#ff6b61] font-body"
                >
                  {emailError}
                </motion.p>
              )}
            </AnimatePresence>
          </FieldShell>

          <FieldShell index={1}>
            <label htmlFor="password-input" className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" strokeWidth={1.5} />
              <input
                id="password-input"
                data-testid="password-input"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-12`}
                aria-label="Password amministratore"
              />
              <button
                type="button"
                data-testid="password-toggle-button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Nascondi password" : "Mostra password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-neutral-500 transition-colors duration-300 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
              </button>
            </div>
          </FieldShell>

          <FieldShell index={2}>
            <label htmlFor="pin-input" className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">
              Codice PIN Struttura
            </label>
            <InputOTP
              id="pin-input"
              data-testid="pin-input"
              maxLength={6}
              value={pin}
              onChange={setPin}
              containerClassName="justify-between"
              aria-label="Codice PIN a 6 cifre della struttura"
            >
              <InputOTPGroup className="w-full justify-between gap-2">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <InputOTPSlot
                    key={i}
                    index={i}
                    className="h-12 w-full rounded-lg border border-white/10 bg-white/[0.03] text-base font-body text-white shadow-none first:rounded-lg first:border last:rounded-lg transition-colors duration-300"
                  />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <p className="mt-2 text-xs text-neutral-600 font-body">Codice di sicurezza a 6 caratteri riservato alla pizzeria</p>
          </FieldShell>

          <AnimatePresence>
            {error && (
              <motion.div
                data-testid="error-message"
                initial={{ opacity: 0, y: -8, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -8, height: 0 }}
                transition={{ duration: 0.4, ease }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-3 rounded-lg border border-[#ff453a]/30 bg-[#ff453a]/10 px-4 py-3">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-[#ff6b61]" strokeWidth={1.5} />
                  <span className="text-sm text-[#ff6b61] font-body">{error}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease, delay: 0.95 }}
          >
            <motion.button
              type="submit"
              data-testid="login-submit-button"
              disabled={loading}
              whileHover={{ scale: 1.01, boxShadow: "0 0 40px rgba(212,175,55,0.25)" }}
              whileTap={{ scale: 0.97 }}
              className="w-full rounded-full bg-[#d4af37] px-6 py-4 text-sm font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60 focus:ring-offset-2 focus:ring-offset-[#0a0a0a] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Verifica in corso…" : "Accedi al Gestionale"}
            </motion.button>
          </motion.div>
        </form>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, delay: 1.2 }}
        className="mt-8 flex flex-col items-center gap-3"
      >
        <p className="text-center text-xs text-neutral-600 font-body tracking-wide">
          Accesso monitorato · Solo personale autorizzato
        </p>
        <a
          href="/"
          data-testid="back-home-link"
          className="text-xs uppercase tracking-[0.2em] text-neutral-500 font-body transition-colors duration-300 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
        >
          ← Torna alla Home
        </a>
      </motion.div>
    </motion.div>
  );
};

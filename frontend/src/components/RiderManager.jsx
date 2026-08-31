import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Bike, UserPlus, Trash2, Eye, EyeOff, KeyRound, CheckCircle2 } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder:text-neutral-600 font-body transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50";

export const RiderManager = () => {
  const [riders, setRiders] = useState([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState(null);
  const [resetId, setResetId] = useState(null);
  const [resetPassword, setResetPassword] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/riders`, { withCredentials: true });
      setRiders(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Inserisci il nome del fattorino");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Inserisci un indirizzo email valido");
      return;
    }
    if (password.length < 6) {
      setError("La password deve avere almeno 6 caratteri");
      return;
    }
    setSaving(true);
    try {
      await axios.post(
        `${API}/riders`,
        { name: name.trim(), email: email.trim(), password },
        { withCredentials: true }
      );
      setName("");
      setEmail("");
      setPassword("");
      load();
    } catch (err) {
      const d = err.response?.data?.detail;
      setError(typeof d === "string" ? d : "Errore durante la creazione");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/riders/${id}`, { withCredentials: true });
      setConfirmId(null);
      load();
    } catch (err) {
      const d = err.response?.data?.detail;
      setError(typeof d === "string" ? d : "Errore durante la rimozione");
      setConfirmId(null);
    }
  };

  const handleReset = async (id) => {
    setResetMessage("");
    if (resetPassword.length < 6) {
      setResetMessage("La password deve avere almeno 6 caratteri");
      return;
    }
    try {
      await axios.post(
        `${API}/riders/${id}/reset-password`,
        { password: resetPassword },
        { withCredentials: true }
      );
      setResetMessage("Password aggiornata");
      setResetPassword("");
      setTimeout(() => setResetId(null), 1500);
    } catch (err) {
      const d = err.response?.data?.detail;
      setResetMessage(typeof d === "string" ? d : "Errore durante il reset");
    }
  };

  return (
    <section data-testid="rider-manager" className="w-full">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease, delay: 0.15 }}
      >
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Personale</p>
        <h2 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
          Gestione <span className="italic text-[#d4af37]">Fattorini</span>
        </h2>
        <p className="mt-3 text-sm text-neutral-400 font-body">
          Crea e rimuovi gli account per l'Area Consegne.
        </p>
      </motion.div>

      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease, delay: 0.25 }}
        className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl md:grid-cols-3 md:p-8"
      >
        <input
          data-testid="rider-name-input"
          type="text"
          placeholder="Nome fattorino"
          value={name}
          onChange={(e) => { setName(e.target.value); setError(""); }}
          className={inputClass}
          aria-label="Nome fattorino"
        />
        <input
          data-testid="rider-email-input"
          type="email"
          placeholder="Email fattorino"
          value={email}
          onChange={(e) => { setEmail(e.target.value); setError(""); }}
          className={inputClass}
          aria-label="Email fattorino"
        />
        <div className="relative">
          <input
            data-testid="rider-password-input"
            type={showPassword ? "text" : "password"}
            placeholder="Password (min. 6 caratteri)"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError(""); }}
            className={`${inputClass} pr-12`}
            aria-label="Password fattorino"
          />
          <button
            type="button"
            data-testid="rider-password-toggle"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Nascondi password" : "Mostra password"}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-neutral-500 transition-colors duration-300 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
          >
            {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.5} /> : <Eye className="h-4 w-4" strokeWidth={1.5} />}
          </button>
        </div>
        {error && (
          <p data-testid="rider-form-error" className="text-sm text-[#ff6b61] font-body md:col-span-3">{error}</p>
        )}
        <motion.button
          type="submit"
          data-testid="rider-add-button"
          disabled={saving}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.97 }}
          className="flex items-center justify-center gap-2 rounded-full bg-[#d4af37] px-6 py-3.5 text-xs font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60 disabled:opacity-60 md:col-span-3 md:justify-self-end md:px-10"
        >
          <UserPlus className="h-4 w-4" strokeWidth={1.5} />
          {saving ? "Creazione…" : "Crea Account Fattorino"}
        </motion.button>
      </motion.form>

      <div className="mt-8 flex flex-col gap-3">
        <AnimatePresence>
          {riders.map((r) => (
            <motion.article
              key={r.id}
              data-testid={`rider-card-${r.id}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.4, ease }}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-4 backdrop-blur-xl"
            >
              <div className="flex items-center gap-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10">
                  <Bike className="h-4 w-4 text-[#d4af37]" strokeWidth={1.5} />
                </span>
                <div>
                  <p className="font-heading text-xl tracking-tight text-white">{r.name}</p>
                  <p className="text-xs text-neutral-400 font-body">{r.email}</p>
                  <p
                    data-testid={`rider-weekly-${r.id}`}
                    className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-400 font-body"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {r.weekly_completed || 0} {r.weekly_completed === 1 ? "consegna completata" : "consegne completate"} questa settimana
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  data-testid={`rider-reset-button-${r.id}`}
                  onClick={() => {
                    setResetId(resetId === r.id ? null : r.id);
                    setResetPassword("");
                    setResetMessage("");
                  }}
                  aria-label={`Reimposta password di ${r.name}`}
                  className="flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-neutral-400 font-body transition-colors duration-300 hover:border-[#d4af37]/60 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                >
                  <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Reimposta
                </button>
                {confirmId === r.id ? (
                  <button
                    data-testid={`rider-confirm-delete-${r.id}`}
                    onClick={() => handleDelete(r.id)}
                    className="flex items-center gap-2 rounded-full border border-[#ff453a]/50 bg-[#ff453a]/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-[#ff6b61] font-body transition-colors duration-300 hover:bg-[#ff453a]/20 focus:outline-none focus:ring-1 focus:ring-[#ff453a]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Conferma
                  </button>
                ) : (
                  <button
                    data-testid={`rider-delete-button-${r.id}`}
                    onClick={() => setConfirmId(r.id)}
                    aria-label={`Rimuovi ${r.name}`}
                    className="flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-neutral-500 font-body transition-colors duration-300 hover:border-[#ff453a]/50 hover:text-[#ff6b61] focus:outline-none focus:ring-1 focus:ring-[#ff453a]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Rimuovi
                  </button>
                )}
              </div>
              {resetId === r.id && (
                <div className="mt-4 flex w-full flex-wrap items-center gap-3 border-t border-white/5 pt-4">
                  <input
                    data-testid={`rider-reset-input-${r.id}`}
                    type="text"
                    placeholder="Nuova password (min. 6 caratteri)"
                    value={resetPassword}
                    onChange={(e) => { setResetPassword(e.target.value); setResetMessage(""); }}
                    className={`${inputClass} max-w-xs`}
                    aria-label="Nuova password fattorino"
                  />
                  <button
                    data-testid={`rider-reset-save-${r.id}`}
                    onClick={() => handleReset(r.id)}
                    className="flex items-center gap-2 rounded-full bg-[#d4af37] px-5 py-2.5 text-xs font-body font-medium uppercase tracking-[0.15em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                  >
                    <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Salva Password
                  </button>
                  {resetMessage && (
                    <p
                      data-testid={`rider-reset-message-${r.id}`}
                      className={`text-sm font-body ${resetMessage === "Password aggiornata" ? "text-emerald-400" : "text-[#ff6b61]"}`}
                    >
                      {resetMessage}
                    </p>
                  )}
                </div>
              )}
            </motion.article>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
};

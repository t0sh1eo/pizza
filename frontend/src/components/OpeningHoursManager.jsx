import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import { Clock, Save } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const timeInputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white font-body transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50";

const ShiftRow = ({ title, enabled, onToggle, toggleTestId, openVal, closeVal, onOpen, onClose, openTestId, closeTestId }) => (
  <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-5">
    <button
      type="button"
      data-testid={toggleTestId}
      onClick={onToggle}
      role="switch"
      aria-checked={enabled}
      aria-label={`Turno ${title}`}
      className="flex items-center gap-3 self-start focus:outline-none"
    >
      <span className={`relative h-5 w-9 rounded-full transition-colors duration-300 ${enabled ? "bg-[#d4af37]" : "bg-neutral-700"}`}>
        <span className={`absolute top-1 h-3 w-3 rounded-full bg-white transition-transform duration-300 ${enabled ? "translate-x-5" : "translate-x-1"}`} />
      </span>
      <span className={`text-sm font-body uppercase tracking-[0.15em] ${enabled ? "text-white" : "text-neutral-500"}`}>
        {title}
      </span>
    </button>
    <div className={`grid grid-cols-2 gap-4 transition-opacity duration-300 ${enabled ? "" : "pointer-events-none opacity-40"}`}>
      <div>
        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">Apertura</label>
        <input type="time" data-testid={openTestId} value={openVal} onChange={(e) => onOpen(e.target.value)}
          className={timeInputClass} style={{ colorScheme: "dark" }} aria-label={`Apertura ${title}`} disabled={!enabled} />
      </div>
      <div>
        <label className="mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">Chiusura</label>
        <input type="time" data-testid={closeTestId} value={closeVal} onChange={(e) => onClose(e.target.value)}
          className={timeInputClass} style={{ colorScheme: "dark" }} aria-label={`Chiusura ${title}`} disabled={!enabled} />
      </div>
    </div>
  </div>
);

export const OpeningHoursManager = () => {
  const [hours, setHours] = useState(null);
  const [isOpenNow, setIsOpenNow] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/settings/hours`, { withCredentials: true });
      setHours(data);
      setIsOpenNow(data.is_open_now);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const update = (key, value) => {
    setHours((h) => ({ ...h, [key]: value }));
    setMessage("");
    setError("");
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload = {
        lunch_enabled: hours.lunch_enabled,
        lunch_open: hours.lunch_open,
        lunch_close: hours.lunch_close,
        dinner_enabled: hours.dinner_enabled,
        dinner_open: hours.dinner_open,
        dinner_close: hours.dinner_close,
        closed_days: hours.closed_days || [],
      };
      await axios.put(`${API}/settings/hours`, payload, { withCredentials: true });
      setMessage("Orari aggiornati: ordini e prenotazioni seguono i nuovi orari");
      load();
    } catch (e) {
      const d = e.response?.data?.detail;
      setError(typeof d === "string" ? d : "Errore durante il salvataggio");
    } finally {
      setSaving(false);
    }
  };

  const DAYS = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

  const toggleDay = (i) => {
    const current = hours.closed_days || [];
    update("closed_days", current.includes(i) ? current.filter((d) => d !== i) : [...current, i]);
  };

  if (!hours) return null;

  return (
    <section data-testid="opening-hours-manager" className="w-full">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease, delay: 0.15 }}
      >
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Configurazione</p>
            <h2 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
              Orari di <span className="italic text-[#d4af37]">Apertura</span>
            </h2>
          </div>
          {isOpenNow !== null && (
            <span
              data-testid="hours-status-badge"
              className={`mt-6 rounded-full border px-4 py-1.5 text-xs uppercase tracking-[0.2em] font-body ${
                isOpenNow
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                  : "border-[#ff453a]/50 bg-[#ff453a]/10 text-[#ff6b61]"
              }`}
            >
              {isOpenNow ? "Aperta ora" : "Chiusa ora"}
            </span>
          )}
        </div>
        <p className="mt-3 text-sm text-neutral-400 font-body">
          Ordini e prenotazioni sono accettati solo in questi orari.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease, delay: 0.25 }}
        className="mt-8 flex flex-col gap-5 rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl md:p-8"
      >
        <ShiftRow
          title="Pranzo"
          enabled={hours.lunch_enabled}
          onToggle={() => update("lunch_enabled", !hours.lunch_enabled)}
          toggleTestId="lunch-toggle"
          openVal={hours.lunch_open}
          closeVal={hours.lunch_close}
          onOpen={(v) => update("lunch_open", v)}
          onClose={(v) => update("lunch_close", v)}
          openTestId="lunch-open-input"
          closeTestId="lunch-close-input"
        />
        <ShiftRow
          title="Cena"
          enabled={hours.dinner_enabled}
          onToggle={() => update("dinner_enabled", !hours.dinner_enabled)}
          toggleTestId="dinner-toggle"
          openVal={hours.dinner_open}
          closeVal={hours.dinner_close}
          onOpen={(v) => update("dinner_open", v)}
          onClose={(v) => update("dinner_close", v)}
          openTestId="dinner-open-input"
          closeTestId="dinner-close-input"
        />

        <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">
            Giorni di chiusura settimanale
          </p>
          <div className="flex flex-wrap gap-2" data-testid="closed-days-group">
            {DAYS.map((d, i) => {
              const active = (hours.closed_days || []).includes(i);
              return (
                <button
                  key={d}
                  type="button"
                  data-testid={`closed-day-${i}`}
                  onClick={() => toggleDay(i)}
                  aria-pressed={active}
                  className={`rounded-full border px-4 py-2 text-xs uppercase tracking-[0.15em] font-body transition-colors duration-300 focus:outline-none focus:ring-1 focus:ring-[#d4af37] ${
                    active
                      ? "border-[#ff453a]/60 bg-[#ff453a]/10 text-[#ff6b61]"
                      : "border-white/10 text-neutral-400 hover:border-[#d4af37]/50 hover:text-[#d4af37]"
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-neutral-600 font-body">
            Nei giorni selezionati ordini e prenotazioni sono rifiutati automaticamente.
          </p>
        </div>

        {error && <p data-testid="hours-error" className="text-sm text-[#ff6b61] font-body">{error}</p>}
        {message && (
          <p data-testid="hours-message" className="flex items-center gap-2 text-sm text-emerald-400 font-body">
            <Clock className="h-4 w-4" strokeWidth={1.5} />
            {message}
          </p>
        )}

        <motion.button
          data-testid="hours-save-button"
          onClick={handleSave}
          disabled={saving}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.97 }}
          className="flex items-center justify-center gap-2 self-start rounded-full bg-[#d4af37] px-8 py-3.5 text-xs font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60 disabled:opacity-60"
        >
          <Save className="h-4 w-4" strokeWidth={1.5} />
          {saving ? "Salvataggio…" : "Salva Orari"}
        </motion.button>
      </motion.div>
    </section>
  );
};

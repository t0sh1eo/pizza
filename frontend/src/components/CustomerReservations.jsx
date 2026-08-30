import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { CalendarDays, Users, Trash2 } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder:text-neutral-600 font-body transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50";

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const formatDate = (dateStr) =>
  new Date(`${dateStr}T12:00:00`).toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

export const CustomerReservations = () => {
  const [reservations, setReservations] = useState([]);
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState("19:30");
  const [guests, setGuests] = useState("2");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/reservations/mine`, { withCredentials: true });
      setReservations(data);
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
    const guestsNum = parseInt(guests, 10);
    if (!date) {
      setError("Scegli una data");
      return;
    }
    if (!time) {
      setError("Scegli un orario");
      return;
    }
    if (isNaN(guestsNum) || guestsNum < 1 || guestsNum > 30) {
      setError("Numero di ospiti non valido (1-30)");
      return;
    }
    setSaving(true);
    try {
      await axios.post(
        `${API}/reservations`,
        { customer_name: "", phone: "", date, time, guests: guestsNum, note },
        { withCredentials: true }
      );
      setNote("");
      load();
    } catch (err) {
      const d = err.response?.data?.detail;
      setError(typeof d === "string" ? d : "Errore durante la prenotazione");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/reservations/${id}`, { withCredentials: true });
      setConfirmId(null);
      load();
    } catch (e) {
      console.error(e);
    }
  };

  const RES_STATUS = {
    in_attesa: { label: "In Attesa di Conferma", cls: "border-amber-400/50 bg-amber-400/10 text-amber-300" },
    confermata: { label: "Confermata", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" },
    rifiutata: { label: "Rifiutata", cls: "border-[#ff453a]/50 bg-[#ff453a]/10 text-[#ff6b61]" },
  };

  return (
    <section data-testid="customer-reservations" className="mt-16 w-full pb-24">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease }}
      >
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Al Ristorante</p>
        <h2 className="mt-3 font-heading text-3xl md:text-4xl tracking-tight text-white">
          Prenota il tuo <span className="italic text-[#d4af37]">Tavolo</span>
        </h2>
      </motion.div>

      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease, delay: 0.15 }}
        className="mt-8 grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl md:grid-cols-4 md:p-8"
      >
        <input
          data-testid="cust-res-date-input"
          type="date"
          min={todayStr()}
          value={date}
          onChange={(e) => { setDate(e.target.value); setError(""); }}
          className={inputClass}
          style={{ colorScheme: "dark" }}
          aria-label="Data prenotazione"
        />
        <input
          data-testid="cust-res-time-input"
          type="time"
          value={time}
          onChange={(e) => { setTime(e.target.value); setError(""); }}
          className={inputClass}
          style={{ colorScheme: "dark" }}
          aria-label="Orario prenotazione"
        />
        <input
          data-testid="cust-res-guests-input"
          type="number"
          min="1"
          max="30"
          value={guests}
          onChange={(e) => setGuests(e.target.value)}
          className={inputClass}
          aria-label="Numero ospiti"
          placeholder="Ospiti"
        />
        <input
          data-testid="cust-res-note-input"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={inputClass}
          placeholder="Nota (facoltativa)"
          aria-label="Nota prenotazione"
        />
        {error && (
          <p data-testid="cust-res-error" className="text-sm text-[#ff6b61] font-body md:col-span-4">{error}</p>
        )}
        <motion.button
          type="submit"
          data-testid="cust-res-submit-button"
          disabled={saving}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.97 }}
          className="flex items-center justify-center gap-2 rounded-full bg-[#d4af37] px-6 py-3.5 text-xs font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60 disabled:opacity-60 md:col-span-4 md:justify-self-end md:px-10"
        >
          <CalendarDays className="h-4 w-4" strokeWidth={1.5} />
          {saving ? "Prenotazione…" : "Prenota il Tavolo"}
        </motion.button>
      </motion.form>

      <div className="mt-8 flex flex-col gap-3">
        {reservations.length === 0 && (
          <p data-testid="cust-res-empty" className="text-sm text-neutral-500 font-body">
            Non hai ancora prenotazioni: scegli data e ora qui sopra.
          </p>
        )}
        <AnimatePresence>
          {reservations.map((r) => (
            <motion.article
              key={r.id}
              data-testid={`cust-res-card-${r.id}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.4, ease }}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-4 backdrop-blur-xl"
            >
              <div className="flex items-center gap-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10">
                  <Users className="h-4 w-4 text-[#d4af37]" strokeWidth={1.5} />
                </span>
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-heading text-xl tracking-tight text-white">
                    {formatDate(r.date)} · <span className="text-[#d4af37]">{r.time}</span>
                    <span
                      data-testid={`cust-res-status-${r.id}`}
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] uppercase tracking-[0.12em] font-body ${(RES_STATUS[r.status] || RES_STATUS.confermata).cls}`}
                    >
                      {(RES_STATUS[r.status] || RES_STATUS.confermata).label}
                    </span>
                  </p>
                  <p className="text-xs text-neutral-400 font-body">
                    {r.guests} {r.guests === 1 ? "ospite" : "ospiti"}
                    {r.note && <>{" · "}{r.note}</>}
                  </p>
                </div>
              </div>
              {confirmId === r.id ? (
                <button
                  data-testid={`cust-res-confirm-cancel-${r.id}`}
                  onClick={() => handleDelete(r.id)}
                  className="flex items-center gap-2 rounded-full border border-[#ff453a]/50 bg-[#ff453a]/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-[#ff6b61] font-body transition-colors duration-300 hover:bg-[#ff453a]/20 focus:outline-none focus:ring-1 focus:ring-[#ff453a]"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Conferma
                </button>
              ) : (
                <button
                  data-testid={`cust-res-cancel-button-${r.id}`}
                  onClick={() => setConfirmId(r.id)}
                  className="flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-neutral-500 font-body transition-colors duration-300 hover:border-[#ff453a]/50 hover:text-[#ff6b61] focus:outline-none focus:ring-1 focus:ring-[#ff453a]"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Annulla
                </button>
              )}
            </motion.article>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
};

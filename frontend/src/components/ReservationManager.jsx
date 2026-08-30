import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { CalendarDays, Users, Phone, Trash2, Check, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder:text-neutral-600 font-body transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50";

const RES_STATUS = {
  in_attesa: { label: "In Attesa", cls: "border-amber-400/50 bg-amber-400/10 text-amber-300" },
  confermata: { label: "Confermata", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" },
  rifiutata: { label: "Rifiutata", cls: "border-[#ff453a]/50 bg-[#ff453a]/10 text-[#ff6b61]" },
};

export const ReservationManager = () => {
  const [date, setDate] = useState(new Date());
  const [reservations, setReservations] = useState([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [time, setTime] = useState("19:30");
  const [guests, setGuests] = useState("2");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState(null);

  const dateStr = format(date, "yyyy-MM-dd");

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/reservations?date=${dateStr}`, { withCredentials: true });
      setReservations(data);
    } catch (e) {
      console.error(e);
    }
  }, [dateStr]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Inserisci il nome del cliente");
      return;
    }
    const guestsNum = parseInt(guests, 10);
    if (isNaN(guestsNum) || guestsNum < 1 || guestsNum > 30) {
      setError("Numero di ospiti non valido (1-30)");
      return;
    }
    if (!time) {
      setError("Scegli un orario");
      return;
    }
    setSaving(true);
    try {
      await axios.post(
        `${API}/reservations`,
        { customer_name: name, phone, date: dateStr, time, guests: guestsNum, note },
        { withCredentials: true }
      );
      setName("");
      setPhone("");
      setNote("");
      load();
    } catch (err) {
      const d = err.response?.data?.detail;
      setError(typeof d === "string" ? d : "Errore durante il salvataggio");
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

  const setStatus = async (id, status) => {
    try {
      await axios.patch(`${API}/reservations/${id}/status`, { status }, { withCredentials: true });
      load();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <section data-testid="reservation-manager" className="w-full">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease, delay: 0.15 }}
      >
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Tavoli</p>
        <h2 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
          Prenotazioni <span className="italic text-[#d4af37]">Tavoli</span>
        </h2>
      </motion.div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[auto_1fr]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease, delay: 0.25 }}
          className="justify-self-center"
        >
          <Calendar
            mode="single"
            selected={date}
            onSelect={(d) => d && setDate(d)}
            locale={it}
            data-testid="reservation-calendar"
            className="rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl"
            classNames={{
              caption_label: "text-sm font-medium text-white font-body",
              head_cell: "text-neutral-500 rounded-md w-9 font-normal text-[0.8rem]",
              day: "h-9 w-9 p-0 font-normal text-neutral-300 hover:bg-white/10 rounded-md aria-selected:opacity-100 transition-colors duration-200",
              day_selected:
                "bg-[#d4af37] text-[#0a0a0a] hover:bg-[#d4af37] hover:text-[#0a0a0a] focus:bg-[#d4af37] focus:text-[#0a0a0a]",
              day_today: "border border-[#d4af37]/50 text-[#d4af37]",
              day_outside: "text-neutral-700 aria-selected:bg-white/5",
              day_disabled: "text-neutral-700 opacity-50",
              nav_button:
                "h-7 w-7 bg-transparent p-0 text-neutral-400 hover:text-[#d4af37] border border-white/10 rounded-md inline-flex items-center justify-center transition-colors duration-200",
            }}
          />
        </motion.div>

        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease, delay: 0.35 }}
          className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl md:p-8"
        >
          <p className="text-xs uppercase tracking-[0.2em] text-neutral-500 font-body">
            Nuova prenotazione · {format(date, "EEEE d MMMM yyyy", { locale: it })}
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <input
              data-testid="res-name-input"
              type="text"
              placeholder="Nome cliente"
              value={name}
              onChange={(e) => { setName(e.target.value); setError(""); }}
              className={inputClass}
              aria-label="Nome cliente prenotazione"
            />
            <input
              data-testid="res-phone-input"
              type="tel"
              placeholder="Telefono (facoltativo)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
              aria-label="Telefono prenotazione"
            />
            <input
              data-testid="res-time-input"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={inputClass}
              style={{ colorScheme: "dark" }}
              aria-label="Orario prenotazione"
            />
            <input
              data-testid="res-guests-input"
              type="number"
              min="1"
              max="30"
              placeholder="Ospiti"
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
              className={inputClass}
              aria-label="Numero ospiti"
            />
          </div>
          <input
            data-testid="res-note-input"
            type="text"
            placeholder="Nota (facoltativa): tavolo finestra, allergie…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputClass}
            aria-label="Nota prenotazione"
          />
          {error && (
            <p data-testid="reservation-form-error" className="text-sm text-[#ff6b61] font-body">{error}</p>
          )}
          <motion.button
            type="submit"
            data-testid="reservation-submit-button"
            disabled={saving}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center justify-center gap-2 rounded-full bg-[#d4af37] px-6 py-3.5 text-xs font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60 disabled:opacity-60 md:self-end md:px-10"
          >
            <CalendarDays className="h-4 w-4" strokeWidth={1.5} />
            {saving ? "Salvataggio…" : "Aggiungi Prenotazione"}
          </motion.button>
        </motion.form>
      </div>

      <div className="mt-8 flex flex-col gap-3">
        <p className="text-xs uppercase tracking-[0.2em] text-neutral-500 font-body" data-testid="reservation-day-count">
          {format(date, "EEEE d MMMM", { locale: it })} · {reservations.length}{" "}
          {reservations.length === 1 ? "prenotazione" : "prenotazioni"}
        </p>
        {reservations.length === 0 && (
          <div
            data-testid="reservation-empty"
            className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-8 py-12 text-center"
          >
            <CalendarDays className="h-7 w-7 text-neutral-600" strokeWidth={1.5} />
            <p className="font-heading text-xl text-white">Nessuna prenotazione per questo giorno</p>
          </div>
        )}
        <AnimatePresence>
          {reservations.map((r) => (
            <motion.article
              key={r.id}
              data-testid={`reservation-card-${r.id}`}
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
                  <p className="font-heading text-xl tracking-tight text-white">
                    {r.customer_name} · <span className="text-[#d4af37]">{r.time}</span>
                  </p>
                  <p className="text-xs text-neutral-400 font-body">
                    {r.guests} {r.guests === 1 ? "ospite" : "ospiti"}
                    {r.phone && (
                      <>
                        {" · "}
                        <Phone className="inline h-3 w-3" strokeWidth={1.5} /> {r.phone}
                      </>
                    )}
                    {r.note && <>{" · "}{r.note}</>}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span
                  data-testid={`res-status-badge-${r.id}`}
                  className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.15em] font-body ${(RES_STATUS[r.status] || RES_STATUS.confermata).cls}`}
                >
                  {(RES_STATUS[r.status] || RES_STATUS.confermata).label}
                </span>
                {r.status === "in_attesa" && (
                  <>
                    <button
                      data-testid={`res-confirm-button-${r.id}`}
                      onClick={() => setStatus(r.id, "confermata")}
                      className="flex items-center gap-1.5 rounded-full bg-emerald-500/90 px-4 py-2 text-xs font-body font-medium uppercase tracking-[0.15em] text-[#0a0a0a] transition-colors duration-300 hover:bg-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2} />
                      Conferma
                    </button>
                    <button
                      data-testid={`res-reject-button-${r.id}`}
                      onClick={() => setStatus(r.id, "rifiutata")}
                      className="flex items-center gap-1.5 rounded-full border border-[#ff453a]/50 px-4 py-2 text-xs uppercase tracking-[0.15em] text-[#ff6b61] font-body transition-colors duration-300 hover:bg-[#ff453a]/10 focus:outline-none focus:ring-1 focus:ring-[#ff453a]"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={2} />
                      Rifiuta
                    </button>
                  </>
                )}
                {confirmId === r.id ? (
                  <button
                    data-testid={`reservation-confirm-delete-${r.id}`}
                    onClick={() => handleDelete(r.id)}
                    className="flex items-center gap-2 rounded-full border border-[#ff453a]/50 bg-[#ff453a]/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-[#ff6b61] font-body transition-colors duration-300 hover:bg-[#ff453a]/20 focus:outline-none focus:ring-1 focus:ring-[#ff453a]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Conferma
                  </button>
                ) : (
                  <button
                    data-testid={`reservation-delete-button-${r.id}`}
                    onClick={() => setConfirmId(r.id)}
                    aria-label={`Elimina prenotazione di ${r.customer_name}`}
                    className="flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-neutral-500 font-body transition-colors duration-300 hover:border-[#ff453a]/50 hover:text-[#ff6b61] focus:outline-none focus:ring-1 focus:ring-[#ff453a]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Elimina
                  </button>
                )}
              </div>
            </motion.article>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
};

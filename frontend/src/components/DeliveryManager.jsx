import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Bike, Trash2, Send } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder:text-neutral-600 font-body transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50";

const STATUS_LABELS = { assegnata: "Assegnata", in_consegna: "In consegna", consegnata: "Consegnata" };
const STATUS_STYLES = {
  assegnata: "border-white/20 bg-white/[0.05] text-neutral-300",
  in_consegna: "border-[#d4af37]/50 bg-[#d4af37]/10 text-[#d4af37]",
  consegnata: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
};

export const DeliveryManager = () => {
  const [deliveries, setDeliveries] = useState([]);
  const [riders, setRiders] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [riderId, setRiderId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [delRes, ridRes] = await Promise.all([
        axios.get(`${API}/deliveries`, { withCredentials: true }),
        axios.get(`${API}/riders`, { withCredentials: true }),
      ]);
      setDeliveries(delRes.data);
      setRiders(ridRes.data);
      if (ridRes.data.length > 0 && !riderId) setRiderId(ridRes.data[0].id);
    } catch (e) {
      console.error(e);
    }
  }, [riderId]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!customerName.trim() || !address.trim()) {
      setError("Inserisci nome cliente e indirizzo");
      return;
    }
    if (!riderId) {
      setError("Seleziona un fattorino");
      return;
    }
    setSaving(true);
    try {
      await axios.post(
        `${API}/deliveries`,
        { customer_name: customerName, address, phone, note, rider_id: riderId },
        { withCredentials: true }
      );
      setCustomerName("");
      setAddress("");
      setPhone("");
      setNote("");
      load();
    } catch (err) {
      const d = err.response?.data?.detail;
      setError(typeof d === "string" ? d : "Errore durante l'assegnazione");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/deliveries/${id}`, { withCredentials: true });
      setConfirmId(null);
      load();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <section data-testid="delivery-manager" className="w-full pb-16">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease, delay: 0.2 }}
      >
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Consegne a Domicilio</p>
        <h2 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
          Assegna una <span className="italic text-[#d4af37]">Consegna</span>
        </h2>
      </motion.div>

      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease, delay: 0.3 }}
        className="mt-10 grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl md:grid-cols-2 md:p-8"
      >
        <input
          data-testid="delivery-customer-input"
          type="text"
          placeholder="Nome cliente"
          value={customerName}
          onChange={(e) => { setCustomerName(e.target.value); setError(""); }}
          className={inputClass}
          aria-label="Nome cliente"
        />
        <input
          data-testid="delivery-address-input"
          type="text"
          placeholder="Indirizzo di consegna"
          value={address}
          onChange={(e) => { setAddress(e.target.value); setError(""); }}
          className={inputClass}
          aria-label="Indirizzo di consegna"
        />
        <input
          data-testid="delivery-phone-input"
          type="tel"
          placeholder="Telefono (facoltativo)"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className={inputClass}
          aria-label="Telefono cliente"
        />
        <select
          data-testid="delivery-rider-select"
          value={riderId}
          onChange={(e) => setRiderId(e.target.value)}
          className={`${inputClass} appearance-none`}
          aria-label="Fattorino assegnato"
        >
          {riders.length === 0 && <option value="">Nessun fattorino disponibile</option>}
          {riders.map((r) => (
            <option key={r.id} value={r.id} className="bg-[#111111]">
              {r.name} · {r.email}
            </option>
          ))}
        </select>
        <input
          data-testid="delivery-note-input"
          type="text"
          placeholder="Nota per il fattorino (facoltativa)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={`${inputClass} md:col-span-2`}
          aria-label="Nota consegna"
        />

        {error && (
          <p data-testid="delivery-form-error" className="text-sm text-[#ff6b61] font-body md:col-span-2">
            {error}
          </p>
        )}

        <motion.button
          type="submit"
          data-testid="delivery-assign-button"
          disabled={saving}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.97 }}
          className="flex items-center justify-center gap-2 rounded-full bg-[#d4af37] px-6 py-3.5 text-xs font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60 disabled:opacity-60 md:col-span-2 md:justify-self-end md:px-10"
        >
          <Send className="h-4 w-4" strokeWidth={1.5} />
          {saving ? "Assegnazione…" : "Assegna Consegna"}
        </motion.button>
      </motion.form>

      <div className="mt-8 flex flex-col gap-4">
        <AnimatePresence>
          {deliveries.map((d) => (
            <motion.article
              key={d.id}
              data-testid={`admin-delivery-card-${d.id}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.45, ease }}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-5 backdrop-blur-xl"
            >
              <div className="flex items-center gap-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10">
                  <Bike className="h-4 w-4 text-[#d4af37]" strokeWidth={1.5} />
                </span>
                <div>
                  <p className="font-heading text-xl tracking-tight text-white">{d.customer_name}</p>
                  <p className="text-xs text-neutral-400 font-body">
                    {d.address} · {d.rider_name}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.15em] font-body ${STATUS_STYLES[d.status]}`}>
                  {STATUS_LABELS[d.status]}
                </span>
                {confirmId === d.id ? (
                  <button
                    data-testid={`delivery-confirm-delete-button-${d.id}`}
                    onClick={() => handleDelete(d.id)}
                    className="flex items-center gap-2 rounded-full border border-[#ff453a]/50 bg-[#ff453a]/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-[#ff6b61] font-body transition-colors duration-300 hover:bg-[#ff453a]/20 focus:outline-none focus:ring-1 focus:ring-[#ff453a]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Conferma
                  </button>
                ) : (
                  <button
                    data-testid={`delivery-delete-button-${d.id}`}
                    onClick={() => setConfirmId(d.id)}
                    aria-label={`Elimina consegna per ${d.customer_name}`}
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

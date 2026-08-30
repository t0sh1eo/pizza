import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { ReceiptText, ChevronRight, Clock } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const STATUS_LABELS = {
  ricevuto: "Ricevuto",
  in_preparazione: "In Preparazione",
  in_consegna: "In Consegna",
  consegnato: "Consegnato",
};
const STATUS_STYLES = {
  ricevuto: "border-white/20 bg-white/[0.05] text-neutral-300",
  in_preparazione: "border-[#d4af37]/50 bg-[#d4af37]/10 text-[#d4af37]",
  in_consegna: "border-orange-400/50 bg-orange-400/10 text-orange-300",
  consegnato: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
};
const NEXT_STATUS = { ricevuto: "in_preparazione", in_preparazione: "in_consegna", in_consegna: "consegnato" };
const NEXT_LABEL = {
  ricevuto: "Inizia Preparazione",
  in_preparazione: "Invia in Consegna",
  in_consegna: "Segna Consegnato",
};
const PAYMENT_LABELS = {
  pagato: "Pagato online",
  pending: "Pagamento in attesa",
  alla_consegna: "Alla consegna",
};

const formatPrice = (value) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

export const OrderManager = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/orders`, { withCredentials: true });
      setOrders(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  const advance = async (order) => {
    const next = NEXT_STATUS[order.status];
    if (!next) return;
    try {
      const { data } = await axios.patch(
        `${API}/orders/${order.id}/status`,
        { status: next },
        { withCredentials: true }
      );
      setOrders((prev) => prev.map((o) => (o.id === order.id ? data : o)));
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <section data-testid="order-manager" className="w-full">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease, delay: 0.1 }}
      >
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Ordini Clienti</p>
        <h2 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
          Ordini in <span className="italic text-[#d4af37]">Arrivo</span>
        </h2>
        <p className="mt-3 text-sm text-neutral-400 font-body" data-testid="orders-count">
          {loading ? "Caricamento…" : `${orders.length} ${orders.length === 1 ? "ordine" : "ordini"} totali`}
        </p>
      </motion.div>

      {!loading && orders.length === 0 && (
        <div
          data-testid="orders-empty-state"
          className="mt-10 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-8 py-14 text-center"
        >
          <ReceiptText className="h-8 w-8 text-neutral-600" strokeWidth={1.5} />
          <p className="font-heading text-2xl text-white">Nessun ordine ancora</p>
          <p className="text-sm text-neutral-400 font-body">Gli ordini dei clienti appariranno qui in tempo reale.</p>
        </div>
      )}

      <div className="mt-10 flex flex-col gap-4">
        <AnimatePresence>
          {orders.map((o, i) => (
            <motion.article
              key={o.id}
              data-testid={`admin-order-card-${o.id}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease, delay: i * 0.05 }}
              className="rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-5 backdrop-blur-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10">
                    <ReceiptText className="h-4 w-4 text-[#d4af37]" strokeWidth={1.5} />
                  </span>
                  <div>
                    <p className="font-heading text-xl tracking-tight text-white">{o.customer_name}</p>
                    <p className="text-xs text-neutral-400 font-body">
                      {o.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")} · {formatPrice(o.total)} ·{" "}
                      {PAYMENT_LABELS[o.payment_status] || o.payment_status}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-500 font-body">
                      <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {o.delivery_time && o.delivery_time !== "asap"
                        ? `Consegna ore ${o.delivery_time}`
                        : "Prima possibile"}
                      {" · "}
                      {o.address} {o.street_number}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    data-testid={`admin-order-status-${o.id}`}
                    className={`rounded-full border px-3 py-1 text-xs uppercase tracking-[0.15em] font-body ${STATUS_STYLES[o.status]}`}
                  >
                    {STATUS_LABELS[o.status]}
                  </span>
                  {NEXT_STATUS[o.status] && (
                    <motion.button
                      data-testid={`order-advance-button-${o.id}`}
                      onClick={() => advance(o)}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      className="flex items-center gap-1.5 rounded-full bg-[#d4af37] px-4 py-2 text-xs font-body font-medium uppercase tracking-[0.15em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60"
                    >
                      {NEXT_LABEL[o.status]}
                      <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </motion.button>
                  )}
                </div>
              </div>
            </motion.article>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
};

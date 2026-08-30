import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import { Euro, ReceiptText, CheckCircle2, Pizza } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const formatPrice = (value) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

export const DailyReport = () => {
  const [report, setReport] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/reports/today`, { withCredentials: true });
      setReport(data);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  const stats = [
    { testid: "report-revenue", label: "Incasso di Oggi", value: report ? formatPrice(report.revenue) : "—", icon: Euro, highlight: true },
    { testid: "report-orders", label: "Ordini di Oggi", value: report ? String(report.orders_count) : "—", icon: ReceiptText },
    { testid: "report-delivered", label: "Consegnati", value: report ? String(report.delivered_count) : "—", icon: CheckCircle2 },
    { testid: "report-pizzas", label: "Pizze Vendute", value: report ? String(report.pizzas_sold) : "—", icon: Pizza },
  ];

  return (
    <section data-testid="daily-report" className="w-full">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease }}
      >
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Panoramica</p>
        <h2 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
          Report <span className="italic text-[#d4af37]">Serata</span>
        </h2>
      </motion.div>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s, i) => {
          const Icon = s.icon;
          return (
            <motion.div
              key={s.testid}
              data-testid={s.testid}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease, delay: 0.15 + i * 0.1 }}
              className={`rounded-2xl border p-6 backdrop-blur-xl ${
                s.highlight
                  ? "border-[#d4af37]/40 bg-[#d4af37]/[0.07]"
                  : "border-white/10 bg-white/[0.04]"
              }`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10">
                <Icon className="h-4 w-4 text-[#d4af37]" strokeWidth={1.5} />
              </span>
              <p className="mt-4 font-heading text-3xl md:text-4xl tracking-tight text-white">{s.value}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.15em] text-neutral-500 font-body">{s.label}</p>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};

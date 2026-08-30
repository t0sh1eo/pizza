import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import { Euro, ReceiptText, CheckCircle2, Pizza, FileDown } from "lucide-react";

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

  const handleExport = async (fmt) => {
    try {
      const res = await axios.get(`${API}/reports/today/export?format=${fmt}`, {
        withCredentials: true,
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      const dateStr = report?.date || new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `report-serata-${dateStr}.${fmt}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
    }
  };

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
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Panoramica</p>
            <h2 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
              Report <span className="italic text-[#d4af37]">Serata</span>
            </h2>
          </div>
          <div className="flex gap-3">
            <button
              data-testid="export-csv-button"
              onClick={() => handleExport("csv")}
              className="flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-neutral-300 font-body transition-colors duration-300 hover:border-[#d4af37]/60 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
            >
              <FileDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              CSV
            </button>
            <button
              data-testid="export-pdf-button"
              onClick={() => handleExport("pdf")}
              className="flex items-center gap-2 rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-[#d4af37] font-body transition-colors duration-300 hover:bg-[#d4af37] hover:text-[#0a0a0a] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
            >
              <FileDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              PDF
            </button>
          </div>
        </div>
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

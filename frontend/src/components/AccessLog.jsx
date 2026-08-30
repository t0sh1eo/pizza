import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import { ShieldCheck, LockKeyhole, Bike, User } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const ROLE_META = {
  admin: { label: "Amministratore", icon: LockKeyhole },
  rider: { label: "Fattorino", icon: Bike },
  customer: { label: "Cliente", icon: User },
};

export const AccessLog = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/access-logs`, { withCredentials: true });
      setLogs(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <section data-testid="access-log" className="w-full pb-16">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease, delay: 0.2 }}
      >
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Sicurezza</p>
        <h2 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
          Registro <span className="italic text-[#d4af37]">Accessi</span>
        </h2>
        <p className="mt-3 text-sm text-neutral-400 font-body">
          Ultimi 50 accessi riusciti alla struttura, con data, ora e indirizzo IP.
        </p>
      </motion.div>

      <div className="mt-10 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl">
        {loading && (
          <p className="px-6 py-8 text-center text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">
            Caricamento…
          </p>
        )}
        {!loading && logs.length === 0 && (
          <p data-testid="access-log-empty" className="px-6 py-8 text-center text-sm text-neutral-400 font-body">
            Nessun accesso registrato finora.
          </p>
        )}
        {logs.map((log, i) => {
          const meta = ROLE_META[log.role] || ROLE_META.customer;
          const Icon = meta.icon;
          return (
            <motion.div
              key={`${log.timestamp}-${i}`}
              data-testid={`access-log-entry-${i}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease, delay: Math.min(i * 0.03, 0.5) }}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 px-6 py-4 last:border-b-0"
            >
              <div className="flex items-center gap-4">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.03]">
                  <Icon className="h-4 w-4 text-[#d4af37]" strokeWidth={1.5} />
                </span>
                <div>
                  <p className="text-sm text-white font-body">{log.email}</p>
                  <p className="text-xs text-neutral-500 font-body">{meta.label} · IP {log.ip || "—"}</p>
                </div>
              </div>
              <span className="flex items-center gap-2 text-xs text-neutral-400 font-body">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" strokeWidth={1.5} />
                {new Date(log.timestamp).toLocaleString("it-IT", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};

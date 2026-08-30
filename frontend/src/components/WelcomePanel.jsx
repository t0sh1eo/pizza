import { motion } from "framer-motion";
import { LogOut, ShieldCheck, Pizza } from "lucide-react";

const ease = [0.16, 1, 0.3, 1];

export const WelcomePanel = ({ user, onLogout, loggingOut }) => {
  return (
    <motion.div
      data-testid="dashboard-welcome"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.7, ease }}
      className="relative z-10 w-full max-w-xl rounded-2xl border border-white/10 bg-white/[0.04] p-10 md:p-14 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8)]"
    >
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.6, ease }}
        className="mx-auto mb-8 flex h-16 w-16 items-center justify-center rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10"
      >
        <ShieldCheck className="h-7 w-7 text-[#d4af37]" strokeWidth={1.5} />
      </motion.div>

      <p className="text-center text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">
        Gestionale Pizzeria
      </p>
      <h2 className="mt-3 text-center font-heading text-4xl md:text-5xl tracking-tight text-white">
        Benvenuto, <span className="italic text-[#d4af37]">{user.name}</span>
      </h2>
      <p className="mt-4 text-center text-sm text-neutral-400 font-body" data-testid="welcome-email">
        Accesso effettuato come <span className="text-neutral-200">{user.email}</span>
      </p>

      <div className="mt-10 flex items-center justify-center gap-3 rounded-xl border border-white/10 bg-black/30 px-5 py-4">
        <Pizza className="h-5 w-5 text-[#d4af37]" strokeWidth={1.5} />
        <span className="text-sm text-neutral-300 font-body">
          Sessione amministratore attiva e protetta
        </span>
      </div>

      <motion.button
        data-testid="logout-button"
        onClick={onLogout}
        disabled={loggingOut}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        className="mt-10 flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-transparent px-6 py-3.5 text-sm font-body uppercase tracking-[0.2em] text-neutral-300 transition-colors duration-300 hover:border-[#d4af37]/60 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37] disabled:opacity-50"
      >
        <LogOut className="h-4 w-4" strokeWidth={1.5} />
        {loggingOut ? "Uscita in corso…" : "Esci dal Gestionale"}
      </motion.button>
    </motion.div>
  );
};

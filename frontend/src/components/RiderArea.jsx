import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Bike, ArrowLeft } from "lucide-react";

const ease = [0.16, 1, 0.3, 1];

export const RiderArea = () => (
  <main
    data-testid="rider-area"
    className="relative z-10 flex min-h-screen w-full items-center justify-center px-6 py-16"
  >
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease }}
      className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-10 md:p-14 text-center backdrop-blur-2xl backdrop-saturate-150 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8)]"
    >
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.6, ease }}
        className="mx-auto mb-8 flex h-16 w-16 items-center justify-center rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10"
      >
        <Bike className="h-7 w-7 text-[#d4af37]" strokeWidth={1.5} />
      </motion.div>

      <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Fattorini</p>
      <h1 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
        Area <span className="italic text-[#d4af37]">Consegne</span>
      </h1>
      <p className="mt-5 text-sm text-neutral-400 font-body leading-relaxed">
        L'area riservata ai fattorini è in arrivo. Presto potrai accedere e gestire le tue consegne da qui.
      </p>

      <Link
        to="/"
        data-testid="back-home-link"
        className="mt-10 inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-3.5 text-xs uppercase tracking-[0.2em] text-neutral-300 font-body transition-colors duration-300 hover:border-[#d4af37]/60 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
        Torna alla Home
      </Link>
    </motion.div>
  </main>
);

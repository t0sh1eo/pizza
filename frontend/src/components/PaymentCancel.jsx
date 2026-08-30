import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { XCircle } from "lucide-react";

const ease = [0.16, 1, 0.3, 1];

export const PaymentCancel = () => (
  <main
    data-testid="payment-cancel-page"
    className="relative z-10 flex min-h-screen w-full items-center justify-center px-6 py-16"
  >
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease }}
      className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-10 md:p-14 text-center backdrop-blur-2xl backdrop-saturate-150 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8)]"
    >
      <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-white/[0.05]">
        <XCircle className="h-7 w-7 text-neutral-400" strokeWidth={1.5} />
      </span>
      <h1 className="font-heading text-4xl tracking-tight text-white">
        Pagamento <span className="italic text-[#d4af37]">annullato</span>
      </h1>
      <p className="mt-4 text-sm text-neutral-400 font-body leading-relaxed">
        Nessun addebito è stato effettuato. Il tuo carrello è ancora lì che ti aspetta.
      </p>
      <Link
        to="/ordina"
        data-testid="back-to-menu-link"
        className="mt-10 inline-flex items-center justify-center rounded-full bg-[#d4af37] px-8 py-3.5 text-xs font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60"
      >
        Torna al Menù
      </Link>
    </motion.div>
  </main>
);

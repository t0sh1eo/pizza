import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

export const PaymentSuccess = () => {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const [state, setState] = useState("checking");
  const attempts = useRef(0);

  useEffect(() => {
    if (!sessionId) {
      setState("failed");
      return;
    }
    const poll = async () => {
      try {
        const { data } = await axios.get(`${API}/payments/status/${sessionId}`);
        if (data.payment_status === "paid") {
          setState("paid");
          return;
        }
        if (data.payment_status === "failed" || data.payment_status === "expired") {
          setState("failed");
          return;
        }
      } catch (e) {
        console.error(e);
      }
      attempts.current += 1;
      if (attempts.current < 20) {
        setTimeout(poll, 2000);
      } else {
        setState("timeout");
      }
    };
    poll();
  }, [sessionId]);

  return (
    <main
      data-testid="payment-success-page"
      className="relative z-10 flex min-h-screen w-full items-center justify-center px-6 py-16"
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease }}
        className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-10 md:p-14 text-center backdrop-blur-2xl backdrop-saturate-150 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.8)]"
      >
        {state === "checking" && (
          <>
            <Loader2 className="mx-auto mb-6 h-10 w-10 animate-spin text-[#d4af37]" strokeWidth={1.5} />
            <h1 className="font-heading text-3xl tracking-tight text-white">Verifica del pagamento…</h1>
            <p data-testid="payment-status-text" className="mt-4 text-sm text-neutral-400 font-body">
              Stiamo confermando il tuo pagamento con la banca.
            </p>
          </>
        )}
        {state === "paid" && (
          <>
            <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/10">
              <CheckCircle2 className="h-7 w-7 text-emerald-400" strokeWidth={1.5} />
            </span>
            <h1 className="font-heading text-4xl tracking-tight text-white">
              Pagamento <span className="italic text-[#d4af37]">confermato</span>
            </h1>
            <p data-testid="payment-status-text" className="mt-4 text-sm text-neutral-400 font-body leading-relaxed">
              Il tuo ordine è stato ricevuto dalla pizzeria. Puoi seguirne lo stato dalla tua area ordini.
            </p>
          </>
        )}
        {(state === "failed" || state === "timeout") && (
          <>
            <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-[#ff453a]/40 bg-[#ff453a]/10">
              <XCircle className="h-7 w-7 text-[#ff6b61]" strokeWidth={1.5} />
            </span>
            <h1 className="font-heading text-3xl tracking-tight text-white">
              {state === "failed" ? "Pagamento non riuscito" : "Verifica in ritardo"}
            </h1>
            <p data-testid="payment-status-text" className="mt-4 text-sm text-neutral-400 font-body leading-relaxed">
              {state === "failed"
                ? "Il pagamento non è andato a buon fine. Nessun addebito effettuato."
                : "La conferma sta impiegando più del previsto: controlla i tuoi ordini tra qualche istante."}
            </p>
          </>
        )}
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
};

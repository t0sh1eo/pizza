import { motion } from "framer-motion";
import { ReceiptText, ChefHat, Bike, CheckCircle2 } from "lucide-react";

const ease = [0.16, 1, 0.3, 1];

const STEPS = [
  { key: "ricevuto", label: "Ricevuto", icon: ReceiptText },
  { key: "in_preparazione", label: "In Preparazione", icon: ChefHat },
  { key: "in_consegna", label: "In Consegna", icon: Bike },
  { key: "consegnato", label: "Consegnato", icon: CheckCircle2 },
];

export const OrderTimeline = ({ status, testid }) => {
  const current = Math.max(0, STEPS.findIndex((s) => s.key === status));
  return (
    <div data-testid={testid || "order-timeline"} className="mt-5 flex items-start">
      {STEPS.map((s, i) => {
        const done = i <= current;
        const isCurrent = i === current && status !== "consegnato";
        const Icon = s.icon;
        return (
          <div key={s.key} className="flex flex-1 items-start last:flex-none">
            <div className="flex flex-col items-center gap-2">
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: i * 0.12, duration: 0.4, ease }}
                className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-500 ${
                  done
                    ? "border-[#d4af37]/60 bg-[#d4af37]/15 text-[#d4af37]"
                    : "border-white/10 bg-white/[0.03] text-neutral-600"
                }`}
              >
                {isCurrent && (
                  <motion.span
                    className="absolute inset-0 rounded-full border border-[#d4af37]/60"
                    animate={{ scale: [1, 1.5], opacity: [0.7, 0] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                  />
                )}
                <Icon className="h-4 w-4" strokeWidth={1.5} />
              </motion.span>
              <span
                className={`text-center text-[10px] uppercase tracking-[0.12em] font-body leading-tight transition-colors duration-500 ${
                  done ? "text-[#d4af37]" : "text-neutral-600"
                }`}
              >
                {s.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className="relative mx-1.5 mt-4.5 h-px flex-1 bg-white/10" style={{ marginTop: "18px" }}>
                <motion.div
                  className="absolute inset-y-0 left-0 bg-[#d4af37]"
                  initial={{ width: 0 }}
                  animate={{ width: i < current ? "100%" : "0%" }}
                  transition={{ duration: 0.6, ease, delay: 0.25 + i * 0.12 }}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Pizza, LockKeyhole, Bike, Flame, ArrowRight } from "lucide-react";

const ease = [0.16, 1, 0.3, 1];

const MaskedLine = ({ children, delay }) => (
  <span className="block overflow-hidden">
    <motion.span
      className="block"
      initial={{ y: "110%", opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.9, ease, delay }}
    >
      {children}
    </motion.span>
  </span>
);

const entries = [
  {
    to: "/ordina",
    testid: "welcome-cliente-button",
    icon: Pizza,
    title: "Ordina la tua Pizza",
    desc: "Sfoglia il menù e scegli la tua preferita",
  },
  {
    to: "/gestionale",
    testid: "welcome-admin-button",
    icon: LockKeyhole,
    title: "Gestionale Pizzeria",
    desc: "Accesso riservato con Email, Password e PIN",
  },
  {
    to: "/consegne",
    testid: "welcome-rider-button",
    icon: Bike,
    title: "Area Consegne",
    desc: "L'area dedicata ai fattorini",
  },
];

export const WelcomePage = () => (
  <main
    data-testid="welcome-page"
    className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-6 py-16"
  >
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.7, ease, delay: 0.15 }}
      className="mb-8 flex items-center gap-3"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10">
        <Flame className="h-5 w-5 text-[#d4af37]" strokeWidth={1.5} />
      </span>
      <span className="text-xs uppercase tracking-[0.35em] text-neutral-500 font-body">
        Pizzeria Siciliana
      </span>
    </motion.div>

    <h1 className="text-center font-heading text-5xl md:text-6xl leading-[1.05] tracking-tight text-white">
      <MaskedLine delay={0.3}>Benvenuto in</MaskedLine>
      <MaskedLine delay={0.45}>
        <span className="italic text-[#d4af37]">Pizzeria Siciliana</span>
      </MaskedLine>
    </h1>

    <motion.p
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.8, delay: 0.65 }}
      className="mt-5 max-w-md text-center text-sm md:text-base text-neutral-400 font-body"
    >
      Scegli il tuo accesso: ordina da cliente, gestisci il locale o vai in consegna.
    </motion.p>

    <div className="mt-14 grid w-full max-w-4xl grid-cols-1 gap-5 md:grid-cols-3">
      {entries.map((entry, i) => {
        const Icon = entry.icon;
        return (
          <motion.div
            key={entry.to}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease, delay: 0.75 + i * 0.15 }}
            whileHover={{ y: -6 }}
            whileTap={{ scale: 0.97 }}
          >
            <Link
              to={entry.to}
              data-testid={entry.testid}
              className="group relative flex h-full flex-col items-center gap-5 rounded-2xl border border-white/10 bg-white/[0.04] px-8 py-10 text-center backdrop-blur-2xl backdrop-saturate-150 transition-colors duration-300 hover:border-[#d4af37]/60 hover:bg-white/[0.06] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10 transition-colors duration-300 group-hover:border-[#d4af37]/70 group-hover:bg-[#d4af37]/20">
                <Icon className="h-6 w-6 text-[#d4af37]" strokeWidth={1.5} />
              </span>
              <span className="font-heading text-2xl tracking-tight text-white">{entry.title}</span>
              <span className="text-xs text-neutral-500 font-body leading-relaxed">{entry.desc}</span>
              <ArrowRight
                className="h-4 w-4 text-[#d4af37] opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100"
                strokeWidth={1.5}
              />
            </Link>
          </motion.div>
        );
      })}
    </div>

    <motion.p
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.8, delay: 1.4 }}
      className="mt-14 text-center text-xs text-neutral-600 font-body tracking-wide"
    >
      Pizzeria artigianale · Forno a legna · Consegna a domicilio
    </motion.p>
  </main>
);

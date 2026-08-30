import { useEffect, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft, Pizza as PizzaIcon } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const formatPrice = (value) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

export const CustomerMenu = () => {
  const [pizzas, setPizzas] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios
      .get(`${API}/pizzas`)
      .then((res) => setPizzas(res.data))
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main data-testid="customer-menu" className="relative z-10 mx-auto min-h-screen w-full max-w-6xl px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease }}
      >
        <Link
          to="/"
          data-testid="back-home-link"
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-neutral-500 font-body transition-colors duration-300 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          Torna alla Home
        </Link>

        <p className="mt-10 text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">
          Forno &amp; Brace · Menù
        </p>
        <h1 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
          Le nostre <span className="italic text-[#d4af37]">Pizze</span>
        </h1>
        <p className="mt-3 text-sm text-neutral-400 font-body">
          Scegli la tua preferita e ordinala al banco o al tavolo.
        </p>
      </motion.div>

      {loading && (
        <p className="mt-16 text-center text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">
          Caricamento menù…
        </p>
      )}

      {!loading && pizzas.length === 0 && (
        <div
          data-testid="customer-menu-empty"
          className="mt-16 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-8 py-16 text-center"
        >
          <PizzaIcon className="h-8 w-8 text-neutral-600" strokeWidth={1.5} />
          <p className="font-heading text-2xl text-white">Il menù sarà presto disponibile</p>
          <p className="text-sm text-neutral-400 font-body">Torna a trovarci tra poco.</p>
        </div>
      )}

      <div className="mt-12 grid grid-cols-1 gap-6 pb-10 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence>
          {pizzas.map((pizza, i) => (
            <motion.article
              key={pizza.id}
              data-testid={`menu-pizza-card-${pizza.id}`}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease, delay: i * 0.06 }}
              className="group overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl transition-colors duration-300 hover:border-[#d4af37]/40"
            >
              <div className="relative h-44 w-full overflow-hidden bg-black/40">
                {pizza.image_path ? (
                  <img
                    src={`${API}/files/${pizza.image_path}`}
                    alt={pizza.name}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <PizzaIcon className="h-10 w-10 text-neutral-700" strokeWidth={1} />
                  </div>
                )}
                <span className="absolute right-4 top-4 rounded-full border border-[#d4af37]/40 bg-black/60 px-3 py-1 text-sm font-body text-[#d4af37] backdrop-blur-md">
                  {formatPrice(pizza.price)}
                </span>
                {!pizza.available && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-[2px]">
                    <span className="rounded-full border border-[#ff453a]/60 bg-[#ff453a]/10 px-4 py-1.5 text-xs uppercase tracking-[0.25em] text-[#ff6b61] font-body">
                      Esaurita
                    </span>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-3 p-6">
                <h3 className="font-heading text-2xl tracking-tight text-white">{pizza.name}</h3>
                {pizza.description && (
                  <p className="text-sm text-neutral-400 font-body">{pizza.description}</p>
                )}
                {pizza.ingredients.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {pizza.ingredients.map((ing) => (
                      <span
                        key={ing}
                        className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-neutral-300 font-body"
                      >
                        {ing}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </motion.article>
          ))}
        </AnimatePresence>
      </div>
    </main>
  );
};

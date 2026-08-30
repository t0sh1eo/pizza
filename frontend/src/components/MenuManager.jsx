import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Pencil, Trash2, Pizza as PizzaIcon } from "lucide-react";
import { PizzaFormDialog } from "@/components/PizzaFormDialog";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ease = [0.16, 1, 0.3, 1];

const formatPrice = (value) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(value);

export const MenuManager = () => {
  const [pizzas, setPizzas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/pizzas`, { withCredentials: true });
      setPizzas(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (pizza) => {
    setEditing(pizza);
    setDialogOpen(true);
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/pizzas/${id}`, { withCredentials: true });
      setConfirmId(null);
      load();
    } catch (e) {
      console.error(e);
    }
  };

  const toggleAvailability = async (pizza) => {
    try {
      const { data } = await axios.patch(
        `${API}/pizzas/${pizza.id}/availability`,
        { available: !pizza.available },
        { withCredentials: true }
      );
      setPizzas((prev) => prev.map((p) => (p.id === pizza.id ? data : p)));
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <section data-testid="menu-manager" className="w-full pb-10">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease, delay: 0.15 }}
        className="flex flex-wrap items-end justify-between gap-6"
      >
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">Gestione Menù</p>
          <h2 className="mt-3 font-heading text-4xl md:text-5xl tracking-tight text-white">
            Le tue <span className="italic text-[#d4af37]">Pizze</span>
          </h2>
          <p className="mt-3 text-sm text-neutral-400 font-body" data-testid="menu-count">
            {loading ? "Caricamento…" : `${pizzas.length} ${pizzas.length === 1 ? "pizza" : "pizze"} nel menù`}
          </p>
        </div>
        <motion.button
          data-testid="add-pizza-button"
          onClick={openCreate}
          whileHover={{ scale: 1.03, boxShadow: "0 0 40px rgba(212,175,55,0.25)" }}
          whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 rounded-full bg-[#d4af37] px-6 py-3.5 text-xs font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          Nuova Pizza
        </motion.button>
      </motion.div>

      {!loading && pizzas.length === 0 && (
        <motion.div
          data-testid="menu-empty-state"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease, delay: 0.3 }}
          className="mt-12 flex flex-col items-center gap-5 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-8 py-16 text-center"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10">
            <PizzaIcon className="h-6 w-6 text-[#d4af37]" strokeWidth={1.5} />
          </span>
          <p className="font-heading text-2xl text-white">Il menù è ancora vuoto</p>
          <p className="max-w-sm text-sm text-neutral-400 font-body">
            Aggiungi la prima pizza con prezzo, ingredienti e una foto che faccia venire l'acquolina.
          </p>
        </motion.div>
      )}

      <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence>
          {pizzas.map((pizza, i) => (
            <motion.article
              key={pizza.id}
              data-testid={`pizza-card-${pizza.id}`}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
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
                  <div
                    data-testid={`sold-out-overlay-${pizza.id}`}
                    className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-[2px]"
                  >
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

                <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-white/5 pt-4">
                  <button
                    data-testid={`availability-toggle-${pizza.id}`}
                    onClick={() => toggleAvailability(pizza)}
                    role="switch"
                    aria-checked={pizza.available}
                    aria-label={`Disponibilità di ${pizza.name}`}
                    className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 transition-colors duration-300 hover:border-[#d4af37]/60 focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                  >
                    <span className={`relative h-4 w-7 rounded-full transition-colors duration-300 ${pizza.available ? "bg-[#d4af37]" : "bg-neutral-700"}`}>
                      <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-transform duration-300 ${pizza.available ? "translate-x-3.5" : "translate-x-0.5"}`} />
                    </span>
                    <span className={`text-xs uppercase tracking-[0.15em] font-body transition-colors duration-300 ${pizza.available ? "text-neutral-300" : "text-[#ff6b61]"}`}>
                      {pizza.available ? "Disponibile" : "Esaurita"}
                    </span>
                  </button>
                  <button
                    data-testid={`edit-pizza-button-${pizza.id}`}
                    onClick={() => openEdit(pizza)}
                    aria-label={`Modifica ${pizza.name}`}
                    className="flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-neutral-300 font-body transition-colors duration-300 hover:border-[#d4af37]/60 hover:text-[#d4af37] focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Modifica
                  </button>
                  {confirmId === pizza.id ? (
                    <button
                      data-testid={`confirm-delete-button-${pizza.id}`}
                      onClick={() => handleDelete(pizza.id)}
                      className="flex items-center gap-2 rounded-full border border-[#ff453a]/50 bg-[#ff453a]/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-[#ff6b61] font-body transition-colors duration-300 hover:bg-[#ff453a]/20 focus:outline-none focus:ring-1 focus:ring-[#ff453a]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Conferma
                    </button>
                  ) : (
                    <button
                      data-testid={`delete-pizza-button-${pizza.id}`}
                      onClick={() => setConfirmId(pizza.id)}
                      aria-label={`Elimina ${pizza.name}`}
                      className="flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs uppercase tracking-[0.15em] text-neutral-500 font-body transition-colors duration-300 hover:border-[#ff453a]/50 hover:text-[#ff6b61] focus:outline-none focus:ring-1 focus:ring-[#ff453a]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Elimina
                    </button>
                  )}
                </div>
              </div>
            </motion.article>
          ))}
        </AnimatePresence>
      </div>

      <PizzaFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        pizza={editing}
        onSaved={load}
      />
    </section>
  );
};

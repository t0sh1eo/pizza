import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { ImagePlus, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder:text-neutral-600 font-body transition-colors duration-300 focus:border-[#d4af37]/70 focus:outline-none focus:ring-1 focus:ring-[#d4af37]/50";

const labelClass = "mb-2 block text-xs uppercase tracking-[0.2em] text-neutral-500 font-body";

export const PizzaFormDialog = ({ open, onOpenChange, pizza, onSaved }) => {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    if (open) {
      setName(pizza?.name || "");
      setDescription(pizza?.description || "");
      setPrice(pizza ? String(pizza.price).replace(".", ",") : "");
      setIngredients((pizza?.ingredients || []).join(", "));
      setFile(null);
      setPreview(pizza?.image_path ? `${API}/files/${pizza.image_path}` : "");
      setError("");
      if (fileRef.current) fileRef.current.value = "";
    }
  }, [open, pizza]);

  const handleFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const priceNum = parseFloat(String(price).replace(",", "."));
    if (!name.trim()) {
      setError("Inserisci il nome della pizza");
      return;
    }
    if (isNaN(priceNum) || priceNum <= 0) {
      setError("Inserisci un prezzo valido");
      return;
    }
    setSaving(true);
    try {
      let imagePath = pizza?.image_path || null;
      if (file) {
        const form = new FormData();
        form.append("file", file);
        const up = await axios.post(`${API}/upload`, form, { withCredentials: true });
        imagePath = up.data.path;
      }
      const payload = {
        name: name.trim(),
        description: description.trim(),
        price: priceNum,
        ingredients: ingredients.split(",").map((s) => s.trim()).filter(Boolean),
        image_path: imagePath,
      };
      if (pizza) {
        await axios.put(`${API}/pizzas/${pizza.id}`, payload, { withCredentials: true });
      } else {
        await axios.post(`${API}/pizzas`, payload, { withCredentials: true });
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const d = err.response?.data?.detail;
      setError(typeof d === "string" ? d : "Errore durante il salvataggio");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="pizza-form-dialog"
        className="max-h-[90vh] overflow-y-auto border-white/10 bg-[#111111] text-white sm:rounded-2xl"
      >
        <DialogHeader>
          <DialogTitle className="font-heading text-3xl tracking-tight text-white">
            {pizza ? "Modifica" : "Nuova"} <span className="italic text-[#d4af37]">Pizza</span>
          </DialogTitle>
          <DialogDescription className="text-sm text-neutral-500 font-body">
            Compila i dettagli della pizza del menù.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-2 flex flex-col gap-5">
          <div>
            <label htmlFor="pizza-name-input" className={labelClass}>Nome</label>
            <input
              id="pizza-name-input"
              data-testid="pizza-name-input"
              type="text"
              placeholder="Margherita"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="pizza-description-input" className={labelClass}>Descrizione</label>
            <textarea
              id="pizza-description-input"
              data-testid="pizza-description-input"
              rows={2}
              placeholder="Classica della tradizione napoletana"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`${inputClass} resize-none`}
            />
          </div>

          <div>
            <label htmlFor="pizza-price-input" className={labelClass}>Prezzo (€)</label>
            <input
              id="pizza-price-input"
              data-testid="pizza-price-input"
              type="text"
              inputMode="decimal"
              placeholder="8,50"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="pizza-ingredients-input" className={labelClass}>Ingredienti</label>
            <input
              id="pizza-ingredients-input"
              data-testid="pizza-ingredients-input"
              type="text"
              placeholder="Pomodoro, mozzarella, basilico"
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
              className={inputClass}
            />
            <p className="mt-2 text-xs text-neutral-600 font-body">Separa gli ingredienti con una virgola</p>
          </div>

          <div>
            <span className={labelClass}>Foto</span>
            <input
              ref={fileRef}
              id="pizza-image-input"
              data-testid="pizza-image-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              data-testid="pizza-image-picker-button"
              onClick={() => fileRef.current?.click()}
              className="group relative flex h-36 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-white/15 bg-white/[0.02] transition-colors duration-300 hover:border-[#d4af37]/50 focus:outline-none focus:ring-1 focus:ring-[#d4af37]"
            >
              {preview ? (
                <>
                  <img src={preview} alt="Anteprima pizza" className="h-full w-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <span className="text-xs uppercase tracking-[0.2em] text-white font-body">Cambia foto</span>
                  </span>
                </>
              ) : (
                <span className="flex flex-col items-center gap-2 text-neutral-500 transition-colors duration-300 group-hover:text-[#d4af37]">
                  <ImagePlus className="h-6 w-6" strokeWidth={1.5} />
                  <span className="text-xs uppercase tracking-[0.2em] font-body">Carica foto</span>
                </span>
              )}
            </button>
          </div>

          <AnimatePresence>
            {error && (
              <motion.p
                data-testid="pizza-form-error"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden text-sm text-[#ff6b61] font-body"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>

          <motion.button
            type="submit"
            data-testid="pizza-save-button"
            disabled={saving}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#d4af37] px-6 py-3.5 text-sm font-body font-medium uppercase tracking-[0.25em] text-[#0a0a0a] transition-colors duration-300 hover:bg-[#e3c158] focus:outline-none focus:ring-2 focus:ring-[#d4af37]/60 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />}
            {saving ? "Salvataggio…" : pizza ? "Salva modifiche" : "Aggiungi al Menù"}
          </motion.button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

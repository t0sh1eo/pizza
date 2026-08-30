import { useEffect, useState } from "react";
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import { LoginScreen } from "@/components/LoginScreen";
import { WelcomePanel } from "@/components/WelcomePanel";
import { MenuManager } from "@/components/MenuManager";
import { OrderManager } from "@/components/OrderManager";
import { DeliveryManager } from "@/components/DeliveryManager";
import { RiderManager } from "@/components/RiderManager";
import { ReservationManager } from "@/components/ReservationManager";
import { AccessLog } from "@/components/AccessLog";
import { DailyReport } from "@/components/DailyReport";
import { OpeningHoursManager } from "@/components/OpeningHoursManager";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

function formatApiErrorDetail(detail) {
  if (detail == null) return "Credenziali o Codice PIN non validi";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).filter(Boolean).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

export const AdminApp = () => {
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    axios
      .get(`${API}/auth/me`, { withCredentials: true })
      .then((res) => setUser(res.data))
      .catch(() => setUser(null));
  }, []);

  const handleLogin = async ({ email, password, pin }) => {
    setError("");
    setLoading(true);
    try {
      const { data } = await axios.post(
        `${API}/auth/login`,
        { email, password, pin },
        { withCredentials: true }
      );
      setUser(data);
    } catch (e) {
      setError(formatApiErrorDetail(e.response?.data?.detail));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
    } catch (e) {
      console.error(e);
    } finally {
      setLoggingOut(false);
      setUser(null);
      setError("");
    }
  };

  return (
    <main
      className={
        user
          ? "relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center gap-16 px-4 py-16 md:py-20"
          : "relative z-10 flex min-h-screen w-full items-center justify-center px-4 py-12"
      }
    >
      {user === undefined ? (
        <div data-testid="session-loading" className="text-xs uppercase tracking-[0.3em] text-neutral-500 font-body">
          Verifica sessione…
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {user ? (
            <motion.div
              key="panel"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="flex w-full flex-col items-center gap-16"
            >
              <WelcomePanel user={user} onLogout={handleLogout} loggingOut={loggingOut} />
              <DailyReport />
              <OrderManager />
              <MenuManager />
              <DeliveryManager />
              <RiderManager />
              <ReservationManager />
              <OpeningHoursManager />
              <AccessLog />
            </motion.div>
          ) : (
            <LoginScreen key="login" onSubmit={handleLogin} error={error} loading={loading} />
          )}
        </AnimatePresence>
      )}
    </main>
  );
};

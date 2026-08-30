import { BrowserRouter, Routes, Route } from "react-router-dom";
import "@/App.css";
import { AmbientBackground } from "@/components/AmbientBackground";
import { WelcomePage } from "@/components/WelcomePage";
import { AdminApp } from "@/components/AdminApp";
import { CustomerMenu } from "@/components/CustomerMenu";
import { RiderArea } from "@/components/RiderArea";
import { PaymentSuccess } from "@/components/PaymentSuccess";
import { PaymentCancel } from "@/components/PaymentCancel";

function App() {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0a0a0a]">
      <AmbientBackground />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/gestionale" element={<AdminApp />} />
          <Route path="/ordina" element={<CustomerMenu />} />
          <Route path="/consegne" element={<RiderArea />} />
          <Route path="/payment/success" element={<PaymentSuccess />} />
          <Route path="/payment/cancel" element={<PaymentCancel />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;

# PRD — Gestionale Pizzeria: Accesso Amministratore

## Problem statement originale
Pagina di Login riservata all'Amministratore per un'applicazione di gestione pizzeria: titolo "Accesso Riservato Amministratore", campo Email con validazione, Password oscurata con toggle occhio, "Codice PIN Struttura" a 6 cifre, pulsante "Accedi al Gestionale", errore visibile "Credenziali o Codice PIN non validi", design scuro/elegante centralizzato adatto alla ristorazione.

## User personas
- Amministratore della pizzeria: unico utente, accede al gestionale con email + password + PIN struttura.

## Architettura
- Backend: FastAPI + MongoDB (motor), JWT in cookie httpOnly (access 15 min + refresh 7 gg), bcrypt per password e PIN, seed admin all'avvio, lockout anti brute-force (5 tentativi → 15 min), CORS con credentials su FRONTEND_URL.
- Frontend: React + Tailwind + Framer Motion. Schermata login glassmorphism scura (Cormorant Garamond + Outfit, accento oro #D4AF37, grain overlay, sfondo ristorante sfocato), PIN con input OTP a 6 slot, pannello benvenuto post-login.
- Endpoint: POST /api/auth/login, GET /api/auth/me, POST /api/auth/logout.

## Requisiti core (statici)
1. Titolo in alto "Accesso Riservato Amministratore" — FATTO
2. Email con validazione formato — FATTO (client + EmailStr server)
3. Password oscurata con icona occhio mostra/nascondi — FATTO
4. Codice PIN Struttura 6 caratteri — FATTO (input OTP dedicato, validato server)
5. Pulsante "Accedi al Gestionale" — FATTO
6. Errore visibile "Credenziali o Codice PIN non validi" — FATTO
7. Design scuro/elegante centralizzato — FATTO

## Implementato (cronologia)
- 2026-08-30: Login reale JWT + PIN con backend, seed admin (admin@pizzeria.it), schermata login award-style con reveal animato del titolo, pannello benvenuto con logout, lockout brute-force.
- 2026-08-30: Gestione Menu — CRUD pizze (nome, descrizione, prezzo, ingredienti, foto) con upload immagini su object storage Emergent (max 5 MB, JPG/PNG/WebP), servite via GET /api/files/{path}. Endpoint: GET/POST /api/pizzas, PUT/DELETE /api/pizzas/{id}, POST /api/upload. UI: sezione "Le tue Pizze" nel pannello admin con dialog di creazione/modifica, eliminazione con conferma, empty state.
- 2026-08-30: Disponibilità Pizza — campo `available` sul modello, endpoint PATCH /api/pizzas/{id}/availability (admin-only), toggle one-touch su ogni scheda con overlay "Esaurita" sulla foto e stato persistente.
- 2026-08-30: Portale multi-ruolo — pagina di benvenuto responsive su `/` con 3 accessi: "Ordina la tua Pizza" (cliente → /ordina, vetrina menù pubblica con foto/prezzi/esaurite), "Gestionale Pizzeria" (admin → /gestionale, login Email+Password+PIN + dashboard), "Area Consegne" (fattorino → /consegne, pagina "in arrivo" in attesa del login fattorini). Routing con react-router, sfondo ambiente condiviso, link "Torna alla Home" su ogni area.
- 2026-08-30: Login Fattorini attivo — ruolo `rider` con login email+password dedicato (POST /api/auth/rider-login), account di test seed (rider@pizzeria.it, nome Marco). Dashboard fattorino con lista consegne assegnate e avanzamento stato (assegnata → in_consegna → consegnata). Lato admin: sezione "Assegna una Consegna" (cliente, indirizzo, telefono, nota, scelta fattorino) con lista consegne, badge stato ed eliminazione. Endpoint: /api/deliveries CRUD + /api/deliveries/mine + PATCH status con controllo ruolo/proprietà.
- 2026-08-30: Registrazione Clienti permanente — su /ordina schermata con tab Registrati/Accedi. Registrazione con nome, email, password (min 6, toggle occhio), telefono, indirizzo e numero civico (POST /api/auth/customer-register, 409 su email duplicata). Login clienti dedicato (POST /api/auth/customer-login). Sessione persistente via cookie; dopo l'accesso il menù dinamico mostra SOLO le pizze disponibili e il saluto personalizzato con indirizzo di consegna salvato. Profilo cliente (telefono/indirizzo/civico) esposto in /api/auth/me.
- 2026-08-30: Pagamenti Stripe (sandbox claimable Emergent, Flow A) — carrello cliente con quantità, checkout con scelta metodo (Carta Online via Stripe Checkout / Alla Consegna), totale calcolato server-side dai prezzi DB, valuta EUR, Stripe Tax calc_only (txcd_40060003, sede Napoli). Ordini in collection `orders` (stato: ricevuto → in_preparazione → in_consegna → consegnato; pagamento: pending/pagato/alla_consegna). Webhook /api/stripe/webhook idempotente + polling fallback /api/payments/status/{session_id}. Pagine /payment/success (polling fino a conferma) e /payment/cancel. Sezione "I tuoi ordini" per il cliente con badge stato e pagamento. Endpoint admin: GET /api/orders, PATCH /api/orders/{id}/status. Sandbox onboarding_url condiviso in chat; KYC richiesto prima del deploy live.
- 2026-08-30: Tracciamento visivo + orario consegna — timeline animata a 4 step (Ricevuto → In Preparazione → In Consegna → Consegnato) con step corrente pulsante e linee di avanzamento dorate nella sezione "I tuoi ordini" del cliente (polling ogni 10s). Scelta orario al checkout: "Prima possibile (~45 min)" o fasce di 30 min fino alle 23:00, validata lato server (HH:MM). Gestionale admin: sezione "Ordini in Arrivo" con elenco ordini (cliente, pizze, totale, pagamento, orario, indirizzo) e avanzamento stato con un tocco (polling 15s).
- 2026-08-30: Assegnazione ordine→fattorino — POST /api/orders/{id}/assign-rider crea la consegna collegata (order_id) e porta l'ordine in_consegna; quando il fattorino segna la consegna "consegnata" l'ordine passa automaticamente a "consegnato". UI: select fattorino + "Assegna e Invia" nel gestionale.
- 2026-08-30: Prenotazioni Tavoli — CRUD admin (nome, telefono, data, ora, ospiti 1-30, nota) con calendario in italiano (react-day-picker + date-fns locale) in tema scuro, lista per giorno selezionato, eliminazione con conferma. Endpoint: POST/GET/DELETE /api/reservations.
- 2026-08-30: Registro Accessi — ogni login riuscito (admin/rider/cliente) registrato in access_logs con email, ruolo, IP, timestamp. GET /api/access-logs (admin, ultimi 50), sezione "Registro Accessi" nel gestionale con polling 30s.
- 2026-08-30: Prenotazioni dal Cliente — POST /api/reservations aperto ai clienti (nome/telefono presi dal profilo, customer_id collegato), GET /api/reservations/mine, cancellazione dal proprietario o admin. UI: sezione "Prenota il tuo Tavolo" nell'area cliente (data, ora, ospiti, nota) con lista delle proprie prenotazioni e annullamento con conferma; l'admin le vede nel calendario del giorno.
- 2026-08-30: Report Serata — GET /api/reports/today (admin): incasso del giorno (ordini pagati + alla consegna), ordini di oggi, consegnati, pizze vendute. UI: 4 card statistiche in cima al gestionale con polling 30s.
- 2026-08-30: Export Report Serata — GET /api/reports/today/export?format=csv|pdf (admin, fpdf2), pulsanti CSV/PDF nel Report Serata con download diretto del file report-serata-YYYY-MM-DD.
- 2026-08-30: Conferma Prenotazioni — campo status (in_attesa/confermata/rifiutata): le prenotazioni dei clienti nascono "in_attesa", quelle admin "confermata". PATCH /api/reservations/{id}/status (admin). UI admin: badge + pulsanti Conferma/Rifiuta con un tocco; il cliente vede il badge di stato sulla propria prenotazione.
- 2026-08-30: Orari di Apertura — settings configurabili (pranzo e cena con toggle e orari, timezone Europe/Rome). GET /api/settings/hours (pubblico, con is_open_now), PUT admin con validazione. Enforcement server: ordini "prima possibile" rifiutati a pizzeria chiusa, slot/orari prenotazione fuori turno rifiutati (400). UI: sezione "Orari di Apertura" nel gestionale con badge Aperta/Chiusa ora; checkout cliente filtra le fasce orarie sui turni, nasconde "Prima possibile" a chiusura e mostra avviso.
- 2026-08-30: Gestione Fattorini — POST /api/riders (admin: nome, email, password ≥6, 409 duplicati) e DELETE /api/riders/{id} (bloccato se consegne attive). UI: sezione "Gestione Fattorini" nel gestionale con form di creazione (toggle password) e rimozione con conferma; il nuovo fattorino accede subito all'Area Consegne.
- 2026-08-30: PWA — manifest.json (nome "Pizzeria Siciliana", standalone, theme #0a0a0a, icone 192/512 + maskable), service worker (app shell cache, network-first per navigazioni, cache-first asset statici, API mai in cache), icone personalizzate generate (pizza oro su nero), meta Apple (apple-touch-icon 180, web-app-capable, title) e titolo pagina aggiornati. Installabile da Android ("Aggiungi a schermata Home") e iOS (Condividi → Aggiungi a Home).
- 2026-08-30: Allineamento Brand — "Pizzeria Siciliana" ovunque nell'interfaccia (home, login admin, area cliente, area fattorini, export PDF/CSV).
- 2026-08-30: Giorni di Chiusura — closed_days (0=lun..6=dom) nelle settings, chips Lun-Dom nel gestionale, enforcement server su ordini e prenotazioni (400 "giorno di riposo"), fasce checkout filtrate.
- 2026-08-30: Notifiche Push Web (VAPID + pywebpush) — GET /api/push/public-key, POST /api/push/subscribe (rider), notify_rider() su assegnazione consegna (da ordine e manuale), cleanup subscription morte (404/410), SW con listener push + notificationclick (apre /consegne). UI rider: auto-iscrizione se permesso concesso, bottone "Attiva Notifiche", chip di stato. NOTA: nel browser di test le notifiche sono bloccate — consegna reale da verificare su smartphone (iOS richiede app installata in Home, iOS 16.4+).
- 2026-08-30: Push per i Clienti — stesso flusso di iscrizione nell'area cliente (bottone "Attiva Notifiche" in alto); notifica "Il tuo ordine è in consegna · La tua pizza sta arrivando!" inviata quando l'ordine passa a in_consegna (via PATCH status o assegnazione fattorino).
- 2026-08-30: Reset Password Fattorino — POST /api/riders/{id}/reset-password (admin, min 6 caratteri); UI: pulsante "Reimposta" su ogni fattorino con form inline e conferma "Password aggiornata".

## Backlog
- P0: —
- P1: Notifiche email cliente (conferma ordine / in consegna / prenotazione confermata) con Resend
- P2: Cambio password/PIN self-service, refresh token rotation UI, riordino pizze drag&drop, filtri registro accessi, push anche per clienti (ordine in consegna)

## Prossimi task
1. Dashboard ordini in tempo reale
2. Registro accessi amministratore
3. Prenotazioni tavoli con calendario

# Auth Testing Playbook

## Credenziali admin
- Email: admin@pizzeria.it
- Password: Forno2026!
- PIN: 123456

## Step 1: MongoDB
```
mongosh
use test_database
db.users.find({role: "admin"}).pretty()
```
Verifica: password_hash e pin_hash iniziano con `$2b$`, indice unique su users.email, indice su login_attempts.identifier.

## Step 2: API
```
curl -c cookies.txt -X POST http://localhost:8001/api/auth/login -H "Content-Type: application/json" -d '{"email":"admin@pizzeria.it","password":"Forno2026!","pin":"123456"}'
curl -b cookies.txt http://localhost:8001/api/auth/me
curl -X POST http://localhost:8001/api/auth/login -H "Content-Type: application/json" -d '{"email":"admin@pizzeria.it","password":"sbagliata","pin":"000000"}'
```
Atteso: login ok restituisce utente e imposta cookie; /me restituisce lo stesso utente; credenziali errate → 401 "Credenziali o Codice PIN non validi"; dopo 5 tentativi → 429.

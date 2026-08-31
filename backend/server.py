from pathlib import Path
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import re
import uuid
import logging
import bcrypt
import jwt
import stripe
import requests
from datetime import datetime, timezone, timedelta
from typing import Optional

from bson import ObjectId
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, UploadFile, File
from pydantic import BaseModel, EmailStr
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = 15
REFRESH_TOKEN_DAYS = 7
MAX_ATTEMPTS = 5
LOCKOUT_MINUTES = 15
INVALID_CREDENTIALS_MSG = "Credenziali o Codice PIN non validi"

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logger = logging.getLogger(__name__)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    pin: str


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "type": "access",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_MINUTES),
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "type": "refresh",
        "exp": datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_DAYS),
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    response.set_cookie(
        key="access_token", value=access_token, httponly=True, secure=True,
        samesite="none", max_age=ACCESS_TOKEN_MINUTES * 60, path="/",
    )
    response.set_cookie(
        key="refresh_token", value=refresh_token, httponly=True, secure=True,
        samesite="none", max_age=REFRESH_TOKEN_DAYS * 86400, path="/",
    )


def serialize_user(user: dict) -> dict:
    return {
        "id": str(user["_id"]),
        "email": user["email"],
        "name": user.get("name", "Amministratore"),
        "role": user.get("role", "admin"),
        "phone": user.get("phone"),
        "address": user.get("address"),
        "street_number": user.get("street_number"),
    }


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Non autenticato")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Token non valido")
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sessione scaduta")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token non valido")
    user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
    if not user:
        raise HTTPException(status_code=401, detail="Utente non trovato")
    return serialize_user(user)


async def log_access(email: str, role: str, ip: str):
    await db.access_logs.insert_one(
        {"email": email, "role": role, "ip": ip, "timestamp": datetime.now(timezone.utc)}
    )


@api_router.post("/auth/login")
async def login(body: LoginRequest, request: Request, response: Response):
    email = body.email.strip().lower()
    identifier = f"{request.client.host}:{email}"

    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("locked_until"):
        locked_until = attempt["locked_until"]
        if locked_until.tzinfo is None:
            locked_until = locked_until.replace(tzinfo=timezone.utc)
        if locked_until > datetime.now(timezone.utc):
            raise HTTPException(
                status_code=429,
                detail="Troppi tentativi. Riprova tra qualche minuto.",
            )

    if not re.fullmatch(r"[A-Za-z0-9]{6}", body.pin):
        raise HTTPException(status_code=401, detail=INVALID_CREDENTIALS_MSG)

    user = await db.users.find_one({"email": email})
    valid = (
        user is not None
        and user.get("role") == "admin"
        and verify_password(body.password, user.get("password_hash", ""))
        and verify_password(body.pin, user.get("pin_hash", ""))
    )

    if not valid:
        attempts = (attempt or {}).get("attempts", 0) + 1
        update = {"attempts": attempts}
        if attempts >= MAX_ATTEMPTS:
            update["locked_until"] = datetime.now(timezone.utc) + timedelta(minutes=LOCKOUT_MINUTES)
        await db.login_attempts.update_one(
            {"identifier": identifier}, {"$set": update}, upsert=True
        )
        raise HTTPException(status_code=401, detail=INVALID_CREDENTIALS_MSG)

    await db.login_attempts.delete_one({"identifier": identifier})
    await log_access(email, "admin", request.client.host)
    user_id = str(user["_id"])
    set_auth_cookies(response, create_access_token(user_id, email), create_refresh_token(user_id))
    return serialize_user(user)


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"message": "Logout effettuato"}


# --- Area Cliente ---
class CustomerRegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    phone: str
    address: str
    street_number: str


class CustomerLoginRequest(BaseModel):
    email: EmailStr
    password: str


@api_router.post("/auth/customer-register", status_code=201)
async def customer_register(body: CustomerRegisterRequest, response: Response):
    email = body.email.strip().lower()
    if not body.name.strip() or not body.phone.strip() or not body.address.strip() or not body.street_number.strip():
        raise HTTPException(status_code=400, detail="Compila tutti i campi obbligatori")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="La password deve avere almeno 6 caratteri")
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=409, detail="Email già registrata")
    doc = {
        "email": email,
        "password_hash": hash_password(body.password),
        "name": body.name.strip(),
        "phone": body.phone.strip(),
        "address": body.address.strip(),
        "street_number": body.street_number.strip(),
        "role": "customer",
        "created_at": datetime.now(timezone.utc),
    }
    result = await db.users.insert_one(doc)
    user_id = str(result.inserted_id)
    set_auth_cookies(response, create_access_token(user_id, email), create_refresh_token(user_id))
    doc["_id"] = result.inserted_id
    return serialize_user(doc)


@api_router.post("/auth/customer-login")
async def customer_login(body: CustomerLoginRequest, request: Request, response: Response):
    email = body.email.strip().lower()
    user = await db.users.find_one({"email": email, "role": "customer"})
    if not user or not verify_password(body.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Credenziali non valide")
    await log_access(email, "customer", request.client.host)
    user_id = str(user["_id"])
    set_auth_cookies(response, create_access_token(user_id, email), create_refresh_token(user_id))
    return serialize_user(user)


# --- Area Consegne (fattorini) ---
class RiderLoginRequest(BaseModel):
    email: EmailStr
    password: str


@api_router.post("/auth/rider-login")
async def rider_login(body: RiderLoginRequest, request: Request, response: Response):
    email = body.email.strip().lower()
    user = await db.users.find_one({"email": email, "role": "rider"})
    if not user or not verify_password(body.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Credenziali non valide")
    await log_access(email, "rider", request.client.host)
    user_id = str(user["_id"])
    set_auth_cookies(response, create_access_token(user_id, email), create_refresh_token(user_id))
    return serialize_user(user)


@api_router.get("/riders")
async def list_riders(user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    now_rome = datetime.now(ZoneInfo("Europe/Rome"))
    week_start_rome = (now_rome - timedelta(days=now_rome.weekday())).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    week_start_utc = week_start_rome.astimezone(timezone.utc)
    docs = await db.users.find({"role": "rider"}).to_list(100)
    result = []
    for d in docs:
        rider_id = str(d["_id"])
        weekly = await db.deliveries.count_documents(
            {
                "rider_id": rider_id,
                "status": "consegnata",
                "$or": [
                    {"completed_at": {"$gte": week_start_utc}},
                    {"completed_at": {"$exists": False}, "created_at": {"$gte": week_start_utc}},
                ],
            }
        )
        result.append(
            {
                "id": rider_id,
                "name": d.get("name", "Fattorino"),
                "email": d["email"],
                "weekly_completed": weekly,
            }
        )
    return result


class RiderIn(BaseModel):
    name: str
    email: EmailStr
    password: str


@api_router.post("/riders", status_code=201)
async def create_rider(body: RiderIn, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    email = body.email.strip().lower()
    if not body.name.strip():
        raise HTTPException(status_code=400, detail="Nome obbligatorio")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="La password deve avere almeno 6 caratteri")
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=409, detail="Email già registrata")
    doc = {
        "email": email,
        "password_hash": hash_password(body.password),
        "name": body.name.strip(),
        "role": "rider",
        "created_at": datetime.now(timezone.utc),
    }
    result = await db.users.insert_one(doc)
    return {"id": str(result.inserted_id), "name": doc["name"], "email": email}


@api_router.delete("/riders/{rider_id}")
async def delete_rider(rider_id: str, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    rider = await db.users.find_one({"_id": ObjectId(rider_id), "role": "rider"})
    if not rider:
        raise HTTPException(status_code=404, detail="Fattorino non trovato")
    active = await db.deliveries.count_documents(
        {"rider_id": rider_id, "status": {"$in": ["assegnata", "in_consegna"]}}
    )
    if active > 0:
        raise HTTPException(status_code=400, detail="Il fattorino ha consegne attive: completale prima di rimuoverlo")
    await db.users.delete_one({"_id": ObjectId(rider_id)})
    return {"message": "Fattorino rimosso"}


class RiderResetIn(BaseModel):
    password: str


@api_router.post("/riders/{rider_id}/reset-password")
async def reset_rider_password(rider_id: str, body: RiderResetIn, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    if len(body.password) < 6:
        raise HTTPException(status_code=400, detail="La password deve avere almeno 6 caratteri")
    result = await db.users.update_one(
        {"_id": ObjectId(rider_id), "role": "rider"},
        {"$set": {"password_hash": hash_password(body.password)}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Fattorino non trovato")
    return {"message": "Password aggiornata"}


DELIVERY_STATUSES = ("assegnata", "in_consegna", "consegnata")


class DeliveryIn(BaseModel):
    customer_name: str
    address: str
    phone: str = ""
    note: str = ""
    rider_id: str


class DeliveryStatusIn(BaseModel):
    status: str


def serialize_delivery(doc: dict) -> dict:
    created = doc.get("created_at")
    return {
        "id": str(doc["_id"]),
        "customer_name": doc["customer_name"],
        "address": doc["address"],
        "phone": doc.get("phone", ""),
        "note": doc.get("note", ""),
        "status": doc.get("status", "assegnata"),
        "rider_id": doc.get("rider_id"),
        "rider_name": doc.get("rider_name", ""),
        "created_at": created.isoformat() if created else None,
    }


@api_router.post("/deliveries", status_code=201)
async def create_delivery(body: DeliveryIn, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    rider = await db.users.find_one({"_id": ObjectId(body.rider_id), "role": "rider"})
    if not rider:
        raise HTTPException(status_code=404, detail="Fattorino non trovato")
    doc = {
        "customer_name": body.customer_name.strip(),
        "address": body.address.strip(),
        "phone": body.phone.strip(),
        "note": body.note.strip(),
        "status": "assegnata",
        "rider_id": body.rider_id,
        "rider_name": rider.get("name", "Fattorino"),
        "created_at": datetime.now(timezone.utc),
    }
    result = await db.deliveries.insert_one(doc)
    doc["_id"] = result.inserted_id
    await notify_rider(
        body.rider_id,
        {
            "type": "delivery_assigned",
            "title": "Nuova consegna assegnata",
            "body": f"{doc['customer_name']} · {doc['address']}",
            "url": "/consegne",
        },
    )
    return serialize_delivery(doc)


@api_router.get("/deliveries")
async def list_deliveries(user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    docs = await db.deliveries.find().sort("created_at", -1).to_list(500)
    return [serialize_delivery(d) for d in docs]


@api_router.get("/deliveries/mine")
async def my_deliveries(user: dict = Depends(get_current_user)):
    if user["role"] != "rider":
        raise HTTPException(status_code=403, detail="Accesso negato")
    docs = await db.deliveries.find({"rider_id": user["id"]}).sort("created_at", -1).to_list(200)
    return [serialize_delivery(d) for d in docs]


@api_router.patch("/deliveries/{delivery_id}/status")
async def update_delivery_status(delivery_id: str, body: DeliveryStatusIn, user: dict = Depends(get_current_user)):
    if body.status not in DELIVERY_STATUSES:
        raise HTTPException(status_code=400, detail="Stato non valido")
    doc = await db.deliveries.find_one({"_id": ObjectId(delivery_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Consegna non trovata")
    if user["role"] != "admin" and doc.get("rider_id") != user["id"]:
        raise HTTPException(status_code=403, detail="Accesso negato")
    await db.deliveries.update_one({"_id": ObjectId(delivery_id)}, {"$set": {"status": body.status}})
    doc["status"] = body.status
    if body.status == "consegnata":
        await db.deliveries.update_one(
            {"_id": ObjectId(delivery_id)}, {"$set": {"completed_at": datetime.now(timezone.utc)}}
        )
    if body.status == "consegnata" and doc.get("order_id"):
        await db.orders.update_one(
            {"_id": ObjectId(doc["order_id"])}, {"$set": {"status": "consegnato"}}
        )
    return serialize_delivery(doc)


@api_router.delete("/deliveries/{delivery_id}")
async def delete_delivery(delivery_id: str, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    result = await db.deliveries.delete_one({"_id": ObjectId(delivery_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Consegna non trovata")
    return {"message": "Consegna eliminata"}


# --- Object storage (foto pizze) ---
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "gestionale-pizzeria"
storage_key = None


def init_storage(force: bool = False) -> str:
    global storage_key
    if storage_key and not force:
        return storage_key
    resp = requests.post(
        f"{STORAGE_URL}/init",
        json={"emergent_key": os.environ.get("EMERGENT_LLM_KEY")},
        timeout=30,
    )
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": init_storage(), "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    resp.raise_for_status()
    return resp.json()


def get_object(path: str):
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": init_storage()},
        timeout=60,
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# --- Gestione Menu ---
class PizzaIn(BaseModel):
    name: str
    description: str = ""
    price: float
    ingredients: list[str] = []
    image_path: Optional[str] = None
    available: bool = True


def serialize_pizza(doc: dict) -> dict:
    created = doc.get("created_at")
    return {
        "id": str(doc["_id"]),
        "name": doc["name"],
        "description": doc.get("description", ""),
        "price": doc["price"],
        "ingredients": doc.get("ingredients", []),
        "image_path": doc.get("image_path"),
        "available": doc.get("available", True),
        "created_at": created.isoformat() if created else None,
    }


@api_router.get("/pizzas")
async def list_pizzas():
    docs = await db.pizzas.find().sort("name", 1).to_list(500)
    return [serialize_pizza(d) for d in docs]


@api_router.post("/pizzas", status_code=201)
async def create_pizza(body: PizzaIn, user: dict = Depends(get_current_user)):
    doc = {
        "name": body.name.strip(),
        "description": body.description.strip(),
        "price": round(body.price, 2),
        "ingredients": [i.strip() for i in body.ingredients if i.strip()],
        "image_path": body.image_path,
        "available": body.available,
        "created_at": datetime.now(timezone.utc),
    }
    result = await db.pizzas.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_pizza(doc)


@api_router.put("/pizzas/{pizza_id}")
async def update_pizza(pizza_id: str, body: PizzaIn, user: dict = Depends(get_current_user)):
    update = {
        "name": body.name.strip(),
        "description": body.description.strip(),
        "price": round(body.price, 2),
        "ingredients": [i.strip() for i in body.ingredients if i.strip()],
        "image_path": body.image_path,
        "available": body.available,
    }
    result = await db.pizzas.update_one({"_id": ObjectId(pizza_id)}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Pizza non trovata")
    doc = await db.pizzas.find_one({"_id": ObjectId(pizza_id)})
    return serialize_pizza(doc)


class AvailabilityIn(BaseModel):
    available: bool


@api_router.patch("/pizzas/{pizza_id}/availability")
async def set_availability(pizza_id: str, body: AvailabilityIn, user: dict = Depends(get_current_user)):
    result = await db.pizzas.update_one(
        {"_id": ObjectId(pizza_id)}, {"$set": {"available": body.available}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Pizza non trovata")
    doc = await db.pizzas.find_one({"_id": ObjectId(pizza_id)})
    return serialize_pizza(doc)


@api_router.delete("/pizzas/{pizza_id}")
async def delete_pizza(pizza_id: str, user: dict = Depends(get_current_user)):
    doc = await db.pizzas.find_one({"_id": ObjectId(pizza_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Pizza non trovata")
    await db.pizzas.delete_one({"_id": ObjectId(pizza_id)})
    if doc.get("image_path"):
        await db.files.update_one(
            {"storage_path": doc["image_path"]}, {"$set": {"is_deleted": True}}
        )
    return {"message": "Pizza eliminata"}


ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024


@api_router.post("/upload", status_code=201)
async def upload_image(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Formato immagine non supportato (usa JPG, PNG o WebP)")
    data = await file.read()
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=400, detail="Immagine troppo grande (max 5 MB)")
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else "jpg"
    path = f"{APP_NAME}/uploads/{uuid.uuid4()}.{ext}"
    result = put_object(path, data, file.content_type)
    await db.files.insert_one(
        {
            "storage_path": result["path"],
            "original_filename": file.filename,
            "content_type": file.content_type,
            "size": result["size"],
            "is_deleted": False,
            "created_at": datetime.now(timezone.utc),
        }
    )
    return {"path": result["path"]}


@api_router.get("/files/{path:path}")
async def serve_file(path: str):
    record = await db.files.find_one({"storage_path": path, "is_deleted": False})
    if not record:
        raise HTTPException(status_code=404, detail="File non trovato")
    try:
        data, content_type = get_object(path)
    except Exception:
        raise HTTPException(status_code=404, detail="File non trovato")
    return Response(content=data, media_type=record.get("content_type", content_type))


# --- Ordini & Pagamenti Stripe ---
stripe.api_key = os.environ.get("STRIPE_SECRET_KEY") or "sk_test_emergent"
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
ORDER_STATUSES = ("ricevuto", "in_preparazione", "in_consegna", "consegnato")


class OrderItemIn(BaseModel):
    pizza_id: str
    quantity: int


class CheckoutIn(BaseModel):
    items: list[OrderItemIn]
    payment_method: str
    origin_url: str
    note: str = ""
    delivery_time: str = "asap"


class OrderStatusIn(BaseModel):
    status: str


def serialize_order(doc: dict) -> dict:
    created = doc.get("created_at")
    return {
        "id": str(doc["_id"]),
        "customer_name": doc.get("customer_name", ""),
        "phone": doc.get("phone", ""),
        "address": doc.get("address", ""),
        "street_number": doc.get("street_number", ""),
        "items": doc.get("items", []),
        "total": doc.get("total", 0.0),
        "payment_method": doc.get("payment_method", ""),
        "payment_status": doc.get("payment_status", ""),
        "status": doc.get("status", "ricevuto"),
        "note": doc.get("note", ""),
        "delivery_time": doc.get("delivery_time", "asap"),
        "rider_name": doc.get("rider_name", ""),
        "created_at": created.isoformat() if created else None,
    }


@api_router.post("/orders/checkout", status_code=201)
async def create_order_checkout(body: CheckoutIn, user: dict = Depends(get_current_user)):
    if user["role"] != "customer":
        raise HTTPException(status_code=403, detail="Accesso negato")
    if body.payment_method not in ("carta", "contrassegno"):
        raise HTTPException(status_code=400, detail="Metodo di pagamento non valido")
    if body.delivery_time and body.delivery_time != "asap" and not re.fullmatch(
        r"([01]\d|2[0-3]):[0-5]\d", body.delivery_time
    ):
        raise HTTPException(status_code=400, detail="Orario di consegna non valido")
    hours = await get_hours()
    now_local = datetime.now(ZoneInfo("Europe/Rome"))
    if now_local.weekday() in hours.get("closed_days", []):
        raise HTTPException(status_code=400, detail="Oggi la pizzeria è chiusa (giorno di riposo)")
    if body.delivery_time and body.delivery_time != "asap":
        target = now_local.replace(
            hour=int(body.delivery_time[:2]), minute=int(body.delivery_time[3:]), second=0, microsecond=0
        )
        if target <= now_local:
            raise HTTPException(status_code=400, detail="Orario di consegna già passato")
        if not _within_hours(hours, target):
            raise HTTPException(status_code=400, detail="Orario fuori dagli orari di apertura della pizzeria")
    elif not _within_hours(hours, now_local + timedelta(minutes=45)):
        raise HTTPException(
            status_code=400,
            detail=f"La pizzeria è chiusa: gli ordini riaprono alle {_next_opening(hours)}",
        )
    if not body.items:
        raise HTTPException(status_code=400, detail="Carrello vuoto")

    items = []
    total = 0.0
    for it in body.items:
        if it.quantity < 1 or it.quantity > 20:
            raise HTTPException(status_code=400, detail="Quantità non valida")
        try:
            pizza = await db.pizzas.find_one({"_id": ObjectId(it.pizza_id)})
        except Exception:
            pizza = None
        if not pizza or not pizza.get("available", True):
            raise HTTPException(status_code=400, detail="Una pizza nel carrello non è più disponibile")
        items.append(
            {"pizza_id": it.pizza_id, "name": pizza["name"], "price": pizza["price"], "quantity": it.quantity}
        )
        total += pizza["price"] * it.quantity
    total = round(total, 2)

    order_doc = {
        "customer_id": user["id"],
        "customer_name": user.get("name", ""),
        "phone": user.get("phone", ""),
        "address": user.get("address", ""),
        "street_number": user.get("street_number", ""),
        "items": items,
        "total": total,
        "payment_method": body.payment_method,
        "payment_status": "pending" if body.payment_method == "carta" else "alla_consegna",
        "status": "ricevuto",
        "note": body.note.strip(),
        "delivery_time": body.delivery_time or "asap",
        "created_at": datetime.now(timezone.utc),
    }

    if body.payment_method == "contrassegno":
        result = await db.orders.insert_one(order_doc)
        order_doc["_id"] = result.inserted_id
        return {"order": serialize_order(order_doc), "checkout_url": None}

    result = await db.orders.insert_one(order_doc)
    order_id = str(result.inserted_id)
    line_items = [
        {
            "quantity": it["quantity"],
            "price_data": {
                "currency": "eur",
                "unit_amount": int(round(it["price"] * 100)),
                "product_data": {"name": it["name"], "tax_code": "txcd_40060003"},
            },
        }
        for it in items
    ]
    session = stripe.checkout.Session.create(
        line_items=line_items,
        mode="payment",
        success_url=f"{body.origin_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{body.origin_url}/payment/cancel",
        automatic_tax={"enabled": True},
        billing_address_collection="required",
        metadata={"order_id": order_id, "user_id": user["id"]},
    )
    await db.orders.update_one({"_id": result.inserted_id}, {"$set": {"stripe_session_id": session.id}})
    await db.payment_transactions.insert_one(
        {
            "session_id": session.id,
            "order_id": order_id,
            "user_id": user["id"],
            "amount": total,
            "currency": "eur",
            "status": "initiated",
            "payment_status": "pending",
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc),
        }
    )
    order_doc["_id"] = result.inserted_id
    return {"order": serialize_order(order_doc), "checkout_url": session.url, "session_id": session.id}


async def mark_payment_paid(session_id: str, extra: dict = None):
    update = {"status": "completed", "payment_status": "paid", "updated_at": datetime.now(timezone.utc)}
    if extra:
        update.update(extra)
    result = await db.payment_transactions.update_one(
        {"session_id": session_id, "payment_status": {"$ne": "paid"}}, {"$set": update}
    )
    if result.modified_count:
        await db.orders.update_one(
            {"stripe_session_id": session_id}, {"$set": {"payment_status": "pagato"}}
        )


@api_router.get("/payments/status/{session_id}")
async def payment_status(session_id: str):
    record = await db.payment_transactions.find_one({"session_id": session_id})
    if not record:
        raise HTTPException(status_code=404, detail="Transazione non trovata")
    if record.get("payment_status") != "paid":
        try:
            s = stripe.checkout.Session.retrieve(session_id)
            if s.payment_status == "paid" or s.status == "complete":
                await mark_payment_paid(session_id, {"stripe_payment_intent_id": s.payment_intent})
                record = await db.payment_transactions.find_one({"session_id": session_id})
        except stripe.error.StripeError:
            pass
    return {
        "session_id": record["session_id"],
        "status": record["status"],
        "payment_status": record["payment_status"],
    }


@api_router.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")
    try:
        event = stripe.Webhook.construct_event(payload, sig, STRIPE_WEBHOOK_SECRET)
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid signature")
    obj, t = event["data"]["object"], event["type"]
    if t in ("checkout.session.completed", "checkout.session.async_payment_succeeded"):
        await mark_payment_paid(obj["id"], {"stripe_payment_intent_id": obj.get("payment_intent")})
    elif t in ("checkout.session.async_payment_failed", "checkout.session.expired"):
        new_status = "failed" if "failed" in t else "expired"
        await db.payment_transactions.update_one(
            {"session_id": obj["id"]},
            {"$set": {"status": new_status, "payment_status": new_status, "updated_at": datetime.now(timezone.utc)}},
        )
    return {"status": "ok"}


@api_router.get("/orders/mine")
async def my_orders(user: dict = Depends(get_current_user)):
    if user["role"] != "customer":
        raise HTTPException(status_code=403, detail="Accesso negato")
    docs = await db.orders.find({"customer_id": user["id"]}).sort("created_at", -1).to_list(100)
    return [serialize_order(d) for d in docs]


@api_router.get("/orders")
async def list_orders(user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    docs = await db.orders.find().sort("created_at", -1).to_list(500)
    return [serialize_order(d) for d in docs]


@api_router.patch("/orders/{order_id}/status")
async def update_order_status(order_id: str, body: OrderStatusIn, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    if body.status not in ORDER_STATUSES:
        raise HTTPException(status_code=400, detail="Stato non valido")
    result = await db.orders.update_one({"_id": ObjectId(order_id)}, {"$set": {"status": body.status}})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Ordine non trovato")
    doc = await db.orders.find_one({"_id": ObjectId(order_id)})
    if body.status == "in_consegna" and doc.get("customer_id"):
        await notify_rider(
            doc["customer_id"],
            {
                "type": "order_in_consegna",
                "title": "Il tuo ordine è in consegna",
                "body": "La tua pizza sta arrivando!",
                "url": "/ordina",
            },
        )
    return serialize_order(doc)


# --- Assegnazione ordine → fattorino, Prenotazioni, Registro Accessi ---
class AssignRiderIn(BaseModel):
    rider_id: str


@api_router.post("/orders/{order_id}/assign-rider")
async def assign_rider(order_id: str, body: AssignRiderIn, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    order = await db.orders.find_one({"_id": ObjectId(order_id)})
    if not order:
        raise HTTPException(status_code=404, detail="Ordine non trovato")
    if order.get("status") not in ("ricevuto", "in_preparazione"):
        raise HTTPException(status_code=400, detail="L'ordine è già in consegna o consegnato")
    rider = await db.users.find_one({"_id": ObjectId(body.rider_id), "role": "rider"})
    if not rider:
        raise HTTPException(status_code=404, detail="Fattorino non trovato")
    items_summary = ", ".join(f"{it['quantity']}× {it['name']}" for it in order.get("items", []))
    note_parts = [f"Ordine: {items_summary}"]
    if order.get("note"):
        note_parts.append(order["note"])
    if order.get("delivery_time") not in (None, "", "asap"):
        note_parts.append(f"Consegna ore {order['delivery_time']}")
    await db.deliveries.insert_one(
        {
            "customer_name": order.get("customer_name", ""),
            "address": f"{order.get('address', '')} {order.get('street_number', '')}".strip(),
            "phone": order.get("phone", ""),
            "note": " · ".join(note_parts),
            "status": "assegnata",
            "rider_id": body.rider_id,
            "rider_name": rider.get("name", "Fattorino"),
            "order_id": order_id,
            "created_at": datetime.now(timezone.utc),
        }
    )
    await db.orders.update_one(
        {"_id": ObjectId(order_id)},
        {"$set": {"status": "in_consegna", "rider_id": body.rider_id, "rider_name": rider.get("name", "Fattorino")}},
    )
    await notify_rider(
        body.rider_id,
        {
            "type": "delivery_assigned",
            "title": "Nuova consegna assegnata",
            "body": f"{order.get('customer_name', '')} · {order.get('address', '')} {order.get('street_number', '')}".strip(),
            "url": "/consegne",
        },
    )
    if order.get("customer_id"):
        await notify_rider(
            order["customer_id"],
            {
                "type": "order_in_consegna",
                "title": "Il tuo ordine è in consegna",
                "body": "La tua pizza sta arrivando!",
                "url": "/ordina",
            },
        )
    doc = await db.orders.find_one({"_id": ObjectId(order_id)})
    return serialize_order(doc)


class ReservationIn(BaseModel):
    customer_name: str
    phone: str = ""
    date: str
    time: str
    guests: int
    note: str = ""


def serialize_reservation(doc: dict) -> dict:
    created = doc.get("created_at")
    return {
        "id": str(doc["_id"]),
        "customer_name": doc["customer_name"],
        "phone": doc.get("phone", ""),
        "date": doc["date"],
        "time": doc["time"],
        "guests": doc["guests"],
        "note": doc.get("note", ""),
        "customer_id": doc.get("customer_id"),
        "status": doc.get("status", "confermata"),
        "created_at": created.isoformat() if created else None,
    }


@api_router.post("/reservations", status_code=201)
async def create_reservation(body: ReservationIn, user: dict = Depends(get_current_user)):
    if user["role"] not in ("admin", "customer"):
        raise HTTPException(status_code=403, detail="Accesso negato")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", body.date):
        raise HTTPException(status_code=400, detail="Data non valida")
    if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", body.time):
        raise HTTPException(status_code=400, detail="Orario non valido")
    if body.guests < 1 or body.guests > 30:
        raise HTTPException(status_code=400, detail="Numero di ospiti non valido")
    hours = await get_hours()
    target = datetime.strptime(f"{body.date} {body.time}", "%Y-%m-%d %H:%M").replace(
        tzinfo=ZoneInfo("Europe/Rome")
    )
    if target <= datetime.now(ZoneInfo("Europe/Rome")):
        raise HTTPException(status_code=400, detail="Data o orario già passati")
    if target.weekday() in hours.get("closed_days", []):
        raise HTTPException(status_code=400, detail="La pizzeria è chiusa in quel giorno (giorno di riposo)")
    if not _within_hours(hours, target):
        raise HTTPException(status_code=400, detail="Orario fuori dagli orari di apertura della pizzeria")
    is_customer = user["role"] == "customer"
    name = user.get("name", "").strip() if is_customer else body.customer_name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Nome cliente obbligatorio")
    doc = {
        "customer_name": name,
        "phone": body.phone.strip() or (user.get("phone") or "" if is_customer else ""),
        "date": body.date,
        "time": body.time,
        "guests": body.guests,
        "note": body.note.strip(),
        "customer_id": user["id"] if is_customer else None,
        "status": "in_attesa" if is_customer else "confermata",
        "created_at": datetime.now(timezone.utc),
    }
    result = await db.reservations.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_reservation(doc)


@api_router.get("/reservations")
async def list_reservations(date: str = "", user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    query = {"date": date} if date else {}
    docs = await db.reservations.find(query).sort([("date", 1), ("time", 1)]).to_list(500)
    return [serialize_reservation(d) for d in docs]


@api_router.get("/reservations/mine")
async def my_reservations(user: dict = Depends(get_current_user)):
    if user["role"] != "customer":
        raise HTTPException(status_code=403, detail="Accesso negato")
    docs = await db.reservations.find({"customer_id": user["id"]}).sort([("date", 1), ("time", 1)]).to_list(100)
    return [serialize_reservation(d) for d in docs]


@api_router.delete("/reservations/{reservation_id}")
async def delete_reservation(reservation_id: str, user: dict = Depends(get_current_user)):
    doc = await db.reservations.find_one({"_id": ObjectId(reservation_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Prenotazione non trovata")
    if user["role"] != "admin" and doc.get("customer_id") != user["id"]:
        raise HTTPException(status_code=403, detail="Accesso negato")
    await db.reservations.delete_one({"_id": ObjectId(reservation_id)})
    return {"message": "Prenotazione eliminata"}


@api_router.get("/access-logs")
async def get_access_logs(user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    docs = await db.access_logs.find().sort("timestamp", -1).to_list(50)
    return [
        {
            "email": d.get("email", ""),
            "role": d.get("role", ""),
            "ip": d.get("ip", ""),
            "timestamp": d["timestamp"].isoformat(),
        }
        for d in docs
    ]


@api_router.get("/reports/today")
async def report_today(user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    now = datetime.now(timezone.utc)
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    docs = await db.orders.find({"created_at": {"$gte": start}}).to_list(1000)
    revenue = sum(o.get("total", 0.0) for o in docs if o.get("payment_status") in ("pagato", "alla_consegna"))
    pizzas = sum(it.get("quantity", 0) for o in docs for it in o.get("items", []))
    delivered = sum(1 for o in docs if o.get("status") == "consegnato")
    return {
        "date": start.date().isoformat(),
        "revenue": round(revenue, 2),
        "orders_count": len(docs),
        "delivered_count": delivered,
        "pizzas_sold": pizzas,
    }


class ReservationStatusIn(BaseModel):
    status: str


@api_router.patch("/reservations/{reservation_id}/status")
async def set_reservation_status(reservation_id: str, body: ReservationStatusIn, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    if body.status not in ("in_attesa", "confermata", "rifiutata"):
        raise HTTPException(status_code=400, detail="Stato non valido")
    result = await db.reservations.update_one(
        {"_id": ObjectId(reservation_id)}, {"$set": {"status": body.status}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Prenotazione non trovata")
    doc = await db.reservations.find_one({"_id": ObjectId(reservation_id)})
    return serialize_reservation(doc)


@api_router.get("/reports/today/export")
async def export_report_today(format: str = "csv", user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    now = datetime.now(timezone.utc)
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    docs = await db.orders.find({"created_at": {"$gte": start}}).sort("created_at", 1).to_list(1000)
    valid = [o for o in docs if o.get("payment_status") in ("pagato", "alla_consegna")]
    revenue = round(sum(o.get("total", 0.0) for o in valid), 2)
    pizzas = sum(it.get("quantity", 0) for o in docs for it in o.get("items", []))
    delivered = sum(1 for o in docs if o.get("status") == "consegnato")
    date_str = start.date().isoformat()

    def order_row(o):
        created = o.get("created_at")
        ora = created.strftime("%H:%M") if created else ""
        items = ", ".join(f"{it['quantity']}x {it['name']}" for it in o.get("items", []))
        return ora, o.get("customer_name", ""), items, o.get("total", 0.0), o.get("payment_status", ""), o.get("status", "")

    if format == "csv":
        import csv
        import io

        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(["Report Serata - Pizzeria Siciliana", date_str])
        w.writerow(["Incasso (EUR)", f"{revenue:.2f}"])
        w.writerow(["Ordini", len(docs)])
        w.writerow(["Consegnati", delivered])
        w.writerow(["Pizze vendute", pizzas])
        w.writerow([])
        w.writerow(["Ora", "Cliente", "Pizze", "Totale (EUR)", "Pagamento", "Stato"])
        for o in docs:
            ora, nome, items, totale, pagamento, stato = order_row(o)
            w.writerow([ora, nome, items, f"{totale:.2f}", pagamento, stato])
        return Response(
            content=buf.getvalue(),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="report-serata-{date_str}.csv"'},
        )

    if format == "pdf":
        from fpdf import FPDF

        pdf = FPDF()
        pdf.add_page()
        pdf.set_font("helvetica", "B", 18)
        pdf.cell(0, 12, "Report Serata - Pizzeria Siciliana", new_x="LMARGIN", new_y="NEXT")
        pdf.set_font("helvetica", "", 11)
        pdf.cell(0, 8, f"Data: {date_str}", new_x="LMARGIN", new_y="NEXT")
        pdf.ln(4)
        pdf.set_font("helvetica", "B", 13)
        pdf.cell(0, 9, f"Incasso: EUR {revenue:.2f}", new_x="LMARGIN", new_y="NEXT")
        pdf.set_font("helvetica", "", 11)
        pdf.cell(
            0, 7,
            f"Ordini di oggi: {len(docs)}   Consegnati: {delivered}   Pizze vendute: {pizzas}",
            new_x="LMARGIN", new_y="NEXT",
        )
        pdf.ln(6)
        pdf.set_font("helvetica", "B", 12)
        pdf.cell(0, 8, "Ordini", new_x="LMARGIN", new_y="NEXT")
        pdf.set_font("helvetica", "", 10)
        if not docs:
            pdf.cell(0, 6, "Nessun ordine oggi.", new_x="LMARGIN", new_y="NEXT")
        for o in docs:
            ora, nome, items, totale, pagamento, stato = order_row(o)
            pdf.multi_cell(0, 6, f"{ora}  {nome} - {items} - EUR {totale:.2f} - {pagamento} - {stato}")
        return Response(
            content=bytes(pdf.output()),
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="report-serata-{date_str}.pdf"'},
        )

    raise HTTPException(status_code=400, detail="Formato non valido (usa csv o pdf)")


# --- Notifiche Push (Web Push / VAPID) ---
import asyncio
import json
from py_vapid import Vapid
from pywebpush import webpush, WebPushException

VAPID_PUBLIC_KEY = os.environ.get("VAPID_PUBLIC_KEY", "")
VAPID_PRIVATE_KEY = os.environ.get("VAPID_PRIVATE_KEY", "")
VAPID_SUBJECT = os.environ.get("VAPID_SUBJECT", "mailto:admin@pizzeriasiciliana.it")


class PushKeys(BaseModel):
    p256dh: str
    auth: str


class PushSubscriptionIn(BaseModel):
    endpoint: str
    keys: PushKeys


@api_router.get("/push/public-key")
async def push_public_key():
    return {"publicKey": VAPID_PUBLIC_KEY}


@api_router.post("/push/subscribe", status_code=204)
async def push_subscribe(body: PushSubscriptionIn, user: dict = Depends(get_current_user)):
    await db.push_subscriptions.update_one(
        {"user_id": user["id"], "endpoint": body.endpoint},
        {"$set": {"user_id": user["id"], "endpoint": body.endpoint, "keys": body.keys.dict()}},
        upsert=True,
    )
    return None


async def send_push(subscription: dict, message: dict) -> None:
    info = {"endpoint": subscription["endpoint"], "keys": subscription["keys"]}
    vapid = Vapid.from_string(VAPID_PRIVATE_KEY)

    def send_blocking():
        return webpush(
            subscription_info=info,
            data=json.dumps(message),
            vapid_private_key=vapid,
            vapid_claims={"sub": VAPID_SUBJECT},
            ttl=3600,
        )

    try:
        await asyncio.to_thread(send_blocking)
    except WebPushException as exc:
        status = getattr(getattr(exc, "response", None), "status_code", None)
        if status in (404, 410):
            await db.push_subscriptions.delete_one({"_id": subscription["_id"]})
        else:
            logger.warning("push failed status=%s: %s", status, exc)
    except Exception as exc:
        logger.warning("push error: %s", exc)


async def notify_rider(rider_id: str, message: dict) -> None:
    if not VAPID_PRIVATE_KEY:
        return
    async for subscription in db.push_subscriptions.find({"user_id": rider_id}):
        await send_push(subscription, message)


# --- Orari di Apertura ---
from zoneinfo import ZoneInfo

DEFAULT_HOURS = {
    "lunch_enabled": True,
    "lunch_open": "12:00",
    "lunch_close": "14:30",
    "dinner_enabled": True,
    "dinner_open": "18:30",
    "dinner_close": "23:30",
    "closed_days": [],
}


async def get_hours() -> dict:
    doc = await db.settings.find_one({"key": "opening_hours"})
    if not doc:
        return dict(DEFAULT_HOURS)
    return {k: doc.get(k, DEFAULT_HOURS[k]) for k in DEFAULT_HOURS}


def _valid_time(s: str) -> bool:
    return bool(re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", s or ""))


def _within_hours(hours: dict, dt_local) -> bool:
    t = dt_local.strftime("%H:%M")
    if hours["lunch_enabled"] and hours["lunch_open"] <= t <= hours["lunch_close"]:
        return True
    if hours["dinner_enabled"] and hours["dinner_open"] <= t <= hours["dinner_close"]:
        return True
    return False


def _next_opening(hours: dict) -> str:
    now_t = datetime.now(ZoneInfo("Europe/Rome")).strftime("%H:%M")
    candidates = []
    if hours["lunch_enabled"]:
        candidates.append(hours["lunch_open"])
    if hours["dinner_enabled"]:
        candidates.append(hours["dinner_open"])
    candidates.sort()
    for c in candidates:
        if c > now_t:
            return c
    return candidates[0] if candidates else ""


class HoursIn(BaseModel):
    lunch_enabled: bool
    lunch_open: str
    lunch_close: str
    dinner_enabled: bool
    dinner_open: str
    dinner_close: str
    closed_days: list[int] = []


@api_router.get("/settings/hours")
async def get_opening_hours():
    hours = await get_hours()
    now_local = datetime.now(ZoneInfo("Europe/Rome"))
    is_open = now_local.weekday() not in hours.get("closed_days", []) and _within_hours(hours, now_local)
    return {**hours, "is_open_now": is_open}


@api_router.put("/settings/hours")
async def set_opening_hours(body: HoursIn, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Accesso negato")
    for f in (body.lunch_open, body.lunch_close, body.dinner_open, body.dinner_close):
        if not _valid_time(f):
            raise HTTPException(status_code=400, detail="Formato orario non valido")
    if body.lunch_enabled and body.lunch_open >= body.lunch_close:
        raise HTTPException(status_code=400, detail="Il pranzo deve aprire prima di chiudere")
    if body.dinner_enabled and body.dinner_open >= body.dinner_close:
        raise HTTPException(status_code=400, detail="La cena deve aprire prima di chiudere")
    if any(d < 0 or d > 6 for d in body.closed_days):
        raise HTTPException(status_code=400, detail="Giorno di chiusura non valido")
    await db.settings.update_one(
        {"key": "opening_hours"},
        {"$set": {"key": "opening_hours", **body.dict()}},
        upsert=True,
    )
    return body.dict()


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ["FRONTEND_URL"]],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def seed_admin():
    email = os.environ["ADMIN_EMAIL"].strip().lower()
    password = os.environ["ADMIN_PASSWORD"]
    pin = os.environ["ADMIN_PIN"]
    existing = await db.users.find_one({"email": email})
    if existing is None:
        await db.users.insert_one(
            {
                "email": email,
                "password_hash": hash_password(password),
                "pin_hash": hash_password(pin),
                "name": "Amministratore",
                "role": "admin",
                "created_at": datetime.now(timezone.utc),
            }
        )
        logger.info("Admin account seeded: %s", email)
    else:
        updates = {}
        if not verify_password(password, existing.get("password_hash", "")):
            updates["password_hash"] = hash_password(password)
        if not existing.get("pin_hash") or not verify_password(pin, existing["pin_hash"]):
            updates["pin_hash"] = hash_password(pin)
        if updates:
            await db.users.update_one({"email": email}, {"$set": updates})
            logger.info("Admin credentials updated: %s", email)


async def seed_rider():
    email = os.environ["RIDER_EMAIL"].strip().lower()
    password = os.environ["RIDER_PASSWORD"]
    existing = await db.users.find_one({"email": email})
    if existing is None:
        await db.users.insert_one(
            {
                "email": email,
                "password_hash": hash_password(password),
                "name": "Marco",
                "role": "rider",
                "created_at": datetime.now(timezone.utc),
            }
        )
        logger.info("Rider account seeded: %s", email)
    elif not verify_password(password, existing.get("password_hash", "")):
        await db.users.update_one(
            {"email": email}, {"$set": {"password_hash": hash_password(password)}}
        )


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.push_subscriptions.create_index(
        [("user_id", 1), ("endpoint", 1)], unique=True
    )
    await seed_admin()
    await seed_rider()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)

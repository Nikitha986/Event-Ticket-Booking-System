
import os
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash

from fastapi import FastAPI, Depends, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal, engine, get_db


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

SECRET_KEY = os.getenv("SECRET_KEY") or secrets.token_urlsafe(48)
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

password_hash = PasswordHash.recommended()
security = HTTPBearer()


# --------------------------------------------------
# DATABASE MODELS
# --------------------------------------------------

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password = Column(String(255), nullable=False)
    role = Column(String(20), default="user", nullable=False)


class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    event_code = Column(String(50), unique=True, nullable=False)
    name = Column(String(150), nullable=False)
    category = Column(String(100), nullable=False)
    venue = Column(String(200), nullable=False)
    date = Column(DateTime, nullable=False)
    ticket_price = Column(Float, nullable=False)
    available_seats = Column(Integer, nullable=False)


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    event_id = Column(Integer, ForeignKey("events.id"), nullable=False)
    tickets = Column(Integer, nullable=False)
    total_price = Column(Float, nullable=False)
    booking_date = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc).replace(tzinfo=None),
        nullable=False,
    )
    status = Column(String(20), default="confirmed", nullable=False)


# Create database tables
Base.metadata.create_all(bind=engine)


# --------------------------------------------------
# REQUEST SCHEMAS
# --------------------------------------------------

class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str
    password: str = Field(min_length=8)


class LoginRequest(BaseModel):
    email: str
    password: str


class EventRequest(BaseModel):
    event_code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=2, max_length=150)
    category: str = Field(min_length=1, max_length=100)
    venue: str = Field(min_length=1, max_length=200)
    date: datetime
    ticket_price: float = Field(gt=0)
    available_seats: int = Field(ge=0)


class AddSeatsRequest(BaseModel):
    seats: int = Field(gt=0)


class BookingRequest(BaseModel):
    tickets: int = Field(ge=1)


# --------------------------------------------------
# APPLICATION
# --------------------------------------------------

def bootstrap_admin():
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("ADMIN_PASSWORD", "")
    if not email or not password:
        return

    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.email == email).first()
        if admin is None:
            admin = User(
                name=os.getenv("ADMIN_NAME", "Administrator"),
                email=email,
                password=password_hash.hash(password),
                role="admin",
            )
            db.add(admin)
        else:
            admin.role = "admin"

        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    bootstrap_admin()
    yield


app = FastAPI(
    title="Event Ticket Booking API",
    description="REST API for event management and ticket booking",
    version="1.0.0",
    lifespan=lifespan,
)


# Allow local development and GitHub Codespaces frontend URLs
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        *[
            origin.strip()
            for origin in os.getenv("FRONTEND_ORIGINS", "").split(",")
            if origin.strip()
        ],
    ],
    allow_origin_regex=r"https://.*\.app\.github\.dev",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# HELPER FUNCTIONS
# --------------------------------------------------

def utc_now_naive():
    """Return current UTC time without timezone info for SQLite."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def normalise_datetime(value: datetime):
    """Convert a datetime to naive UTC for consistent DB storage."""
    if value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def event_has_started(event: Event):
    event_date = normalise_datetime(event.date)
    return event_date <= utc_now_naive()


def create_access_token(user: User):
    expires = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(user.id),
        "role": user.role,
        "exp": expires,
    }

    return jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):
    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = int(payload["sub"])

    except (jwt.InvalidTokenError, ValueError, KeyError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token"
        )

    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found"
        )

    return user


def admin_required(user: User = Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )

    return user


def event_to_dict(event: Event):
    return {
        "id": event.id,
        "event_code": event.event_code,
        "name": event.name,
        "category": event.category,
        "venue": event.venue,
        "date": event.date,
        "ticket_price": event.ticket_price,
        "available_seats": event.available_seats,
    }


# --------------------------------------------------
# GENERAL ROUTES
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "Event Ticket Booking API is running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }


# --------------------------------------------------
# AUTHENTICATION ROUTES
# --------------------------------------------------

@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register(
    data: RegisterRequest,
    db: Session = Depends(get_db)
):
    email = data.email.strip().lower()

    existing_user = db.query(User).filter(
        User.email == email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered"
        )

    user = User(
        name=data.name.strip(),
        email=email,
        password=password_hash.hash(data.password),
        role="user"
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not register user"
        )

    return {
        "message": "Registration successful",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role
        }
    }


@app.post("/api/auth/login")
def login(
    data: LoginRequest,
    db: Session = Depends(get_db)
):
    email = data.email.strip().lower()

    user = db.query(User).filter(
        User.email == email
    ).first()

    if not user or not password_hash.verify(
        data.password,
        user.password
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    token = create_access_token(user)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role
        }
    }


@app.get("/api/auth/me")
def get_profile(user: User = Depends(get_current_user)):
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role
    }


# --------------------------------------------------
# EVENT ROUTES
# --------------------------------------------------

@app.post("/api/events", status_code=status.HTTP_201_CREATED)
def create_event(
    data: EventRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required)
):
    event_code = data.event_code.strip()

    existing = db.query(Event).filter(
        Event.event_code == event_code
    ).first()

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event code already exists"
        )

    event = Event(
        event_code=event_code,
        name=data.name.strip(),
        category=data.category.strip(),
        venue=data.venue.strip(),
        date=normalise_datetime(data.date),
        ticket_price=data.ticket_price,
        available_seats=data.available_seats
    )

    try:
        db.add(event)
        db.commit()
        db.refresh(event)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not create event"
        )

    return event_to_dict(event)


def find_upcoming_events(
    db: Session,
    search: str = "",
    name: str = "",
    venue: str = "",
    category: str = "",
    min_price: float | None = None,
    max_price: float | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
):
    query = db.query(Event).filter(
        Event.date > utc_now_naive()
    )

    if search.strip():
        search_term = f"%{search.strip()}%"

        query = query.filter(
            (Event.name.ilike(search_term)) |
            (Event.venue.ilike(search_term)) |
            (Event.category.ilike(search_term))
        )

    if name.strip():
        query = query.filter(Event.name.ilike(f"%{name.strip()}%"))

    if venue.strip():
        query = query.filter(Event.venue.ilike(f"%{venue.strip()}%"))

    if category.strip():
        query = query.filter(
            Event.category.ilike(category.strip())
        )

    if min_price is not None:
        query = query.filter(Event.ticket_price >= min_price)

    if max_price is not None:
        query = query.filter(
            Event.ticket_price <= max_price
        )

    if start_date is not None:
        query = query.filter(Event.date >= normalise_datetime(start_date))

    if end_date is not None:
        query = query.filter(Event.date <= normalise_datetime(end_date))

    events = query.order_by(Event.date.asc()).all()

    return [event_to_dict(event) for event in events]


@app.get("/api/events")
def get_events(
    search: str = "",
    category: str = "",
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return find_upcoming_events(
        db,
        search=search,
        category=category,
        min_price=min_price,
        max_price=max_price,
        start_date=start_date,
        end_date=end_date,
    )


@app.get("/api/events/search")
def search_events(
    search: str = "",
    name: str = "",
    venue: str = "",
    category: str = "",
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if start_date and end_date and normalise_datetime(start_date) > normalise_datetime(end_date):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="start_date must be before or equal to end_date",
        )

    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="min_price must be less than or equal to max_price",
        )

    return find_upcoming_events(
        db,
        search=search,
        name=name,
        venue=venue,
        category=category,
        min_price=min_price,
        max_price=max_price,
        start_date=start_date,
        end_date=end_date,
    )


@app.put("/api/events/{event_id}")
def update_event(
    event_id: int,
    data: EventRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )

    event_code = data.event_code.strip()

    duplicate = db.query(Event).filter(
        Event.event_code == event_code,
        Event.id != event_id
    ).first()

    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event code already exists"
        )

    event.event_code = event_code
    event.name = data.name.strip()
    event.category = data.category.strip()
    event.venue = data.venue.strip()
    event.date = normalise_datetime(data.date)
    event.ticket_price = data.ticket_price
    event.available_seats = data.available_seats

    try:
        db.commit()
        db.refresh(event)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not update event"
        )

    return event_to_dict(event)


@app.delete("/api/events/{event_id}")
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )

    has_bookings = db.query(Booking).filter(
        Booking.event_id == event_id
    ).first()

    if has_bookings:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete an event with booking records"
        )

    db.delete(event)
    db.commit()

    return {
        "message": "Event deleted successfully"
    }


@app.post("/api/events/{event_id}/add-seats")
def add_seats(
    event_id: int,
    data: AddSeatsRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )

    event.available_seats += data.seats
    db.commit()
    db.refresh(event)

    return {
        "message": "Seats added successfully",
        "available_seats": event.available_seats
    }


# --------------------------------------------------
# BOOKING ROUTES
# --------------------------------------------------

@app.post(
    "/api/events/{event_id}/book",
    status_code=status.HTTP_201_CREATED
)
def book_event(
    event_id: int,
    data: BookingRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    event = db.query(Event).filter(
        Event.id == event_id
    ).first()

    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )

    if event_has_started(event):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot book an event that has already started"
        )

    if data.tickets > event.available_seats:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Not enough seats available"
        )

    # Conditional update prevents booking more seats than remain.
    updated = db.query(Event).filter(
        Event.id == event_id,
        Event.available_seats >= data.tickets
    ).update(
        {
            Event.available_seats:
                Event.available_seats - data.tickets
        },
        synchronize_session=False
    )

    if updated == 0:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Not enough seats available"
        )

    booking = Booking(
        user_id=user.id,
        event_id=event.id,
        tickets=data.tickets,
        total_price=event.ticket_price * data.tickets,
        status="confirmed"
    )

    try:
        db.add(booking)
        db.commit()
        db.refresh(booking)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not complete booking"
        )

    return {
        "message": "Booking successful",
        "booking_id": booking.id,
        "event": event.name,
        "tickets": booking.tickets,
        "total_price": booking.total_price,
        "status": booking.status
    }


@app.get("/api/bookings/me")
def my_bookings(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    bookings = db.query(Booking).filter(
        Booking.user_id == user.id
    ).order_by(
        Booking.booking_date.desc()
    ).all()

    result = []

    for booking in bookings:
        event = db.query(Event).filter(
            Event.id == booking.event_id
        ).first()

        result.append({
            "booking_id": booking.id,
            "event": event.name if event else "Event unavailable",
            "event_id": booking.event_id,
            "event_date": event.date if event else None,
            "tickets": booking.tickets,
            "total_price": booking.total_price,
            "booking_date": booking.booking_date,
            "status": booking.status
        })

    return result


@app.post("/api/bookings/{booking_id}/cancel")
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    booking = db.query(Booking).filter(
        Booking.id == booking_id
    ).first()

    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found"
        )

    if booking.user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot cancel another user's booking"
        )

    if booking.status == "cancelled":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Booking is already cancelled"
        )

    event = db.query(Event).filter(
        Event.id == booking.event_id
    ).first()

    if not event or event_has_started(event):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot cancel after the event has started"
        )

    updated = db.query(Booking).filter(
        Booking.id == booking_id,
        Booking.user_id == user.id,
        Booking.status == "confirmed",
    ).update(
        {"status": "cancelled"},
        synchronize_session=False,
    )
    if updated == 0:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Booking is already cancelled",
        )

    db.query(Event).filter(Event.id == event.id).update(
        {"available_seats": Event.available_seats + booking.tickets},
        synchronize_session=False,
    )

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not cancel booking"
        )

    return {
        "message": "Booking cancelled successfully",
        "booking_id": booking.id,
        "status": booking.status
    }


from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app, Event, User
from app.database import Base, get_db, normalise_database_url


engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestSession = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


def override_database():
    db = TestSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_database
client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        (
            "postgres://user:pass@db.example/app",
            "postgresql+psycopg://user:pass@db.example/app",
        ),
        (
            "postgresql://user:pass@db.example/app",
            "postgresql+psycopg://user:pass@db.example/app",
        ),
        (
            "postgresql+psycopg://user:pass@db.example/app",
            "postgresql+psycopg://user:pass@db.example/app",
        ),
        ("sqlite:///./event_booking.db", "sqlite:///./event_booking.db"),
    ],
)
def test_normalise_database_url(url, expected):
    assert normalise_database_url(url) == expected


def register(email="user@example.com"):
    return client.post(
        "/api/auth/register",
        json={
            "name": "Test User",
            "email": email,
            "password": "password123",
        },
    )


def login(email="user@example.com"):
    response = client.post(
        "/api/auth/login",
        json={
            "email": email,
            "password": "password123",
        },
    )
    return response.json()["access_token"]


def create_test_event():
    register("admin@example.com")
    db = TestSession()
    db.query(User).filter(
        User.email == "admin@example.com"
    ).update({"role": "admin"})
    db.commit()
    db.close()
    token = login("admin@example.com")

    return client.post(
        "/api/events",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "event_code": "EVT001",
            "name": "Music Festival",
            "category": "Concert",
            "venue": "Bangalore",
            "date": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            "ticket_price": 1500,
            "available_seats": 10,
        },
    )


def test_home():
    response = client.get("/")
    assert response.status_code == 200


def test_health():
    response = client.get("/health")
    assert response.status_code == 200


def test_register():
    response = register()
    assert response.status_code == 201


def test_registration_cannot_grant_admin_role():
    response = register("admin@example.com")

    assert response.status_code == 201
    assert response.json()["user"]["role"] == "user"


def test_configured_admin_is_bootstrapped(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", "owner@example.com")
    monkeypatch.setenv("ADMIN_PASSWORD", "strong-password-123")
    monkeypatch.setattr("app.main.SessionLocal", TestSession)

    with TestClient(app) as admin_client:
        response = admin_client.post(
            "/api/auth/login",
            json={
                "email": "owner@example.com",
                "password": "strong-password-123",
            },
        )

    assert response.status_code == 200
    assert response.json()["user"]["role"] == "admin"


def test_event_listing_and_search_require_authentication():
    assert client.get("/api/events").status_code == 401
    assert client.get("/api/events/search").status_code == 401
    register()
    token = login()
    headers = {"Authorization": f"Bearer {token}"}

    assert client.get("/api/events", headers=headers).status_code == 200
    assert client.get("/api/events/search", headers=headers).status_code == 200


def test_duplicate_registration():
    register()
    response = register()
    assert response.status_code == 409


def test_login():
    register()
    response = client.post(
        "/api/auth/login",
        json={
            "email": "user@example.com",
            "password": "password123",
        },
    )
    assert response.status_code == 200
    assert "access_token" in response.json()


def test_invalid_login():
    response = client.post(
        "/api/auth/login",
        json={
            "email": "wrong@example.com",
            "password": "wrongpassword",
        },
    )
    assert response.status_code == 401


def test_admin_can_create_event():
    response = create_test_event()
    assert response.status_code == 201


def test_duplicate_event_code_is_rejected():
    create_test_event()
    token = login("admin@example.com")

    response = client.post(
        "/api/events",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "event_code": "EVT001",
            "name": "Another Event",
            "category": "Conference",
            "venue": "London",
            "date": (datetime.now(timezone.utc) + timedelta(days=40)).isoformat(),
            "ticket_price": 500,
            "available_seats": 5,
        },
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Event code already exists"


def test_event_search_supports_text_and_price_range():
    create_test_event()
    token = login("admin@example.com")
    client.post(
        "/api/events",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "event_code": "EVT002",
            "name": "Tech Summit",
            "category": "Conference",
            "venue": "London",
            "date": (datetime.now(timezone.utc) + timedelta(days=60)).isoformat(),
            "ticket_price": 2500,
            "available_seats": 20,
        },
    )

    response = client.get(
        "/api/events/search",
        headers={"Authorization": f"Bearer {token}"},
        params={"venue": "bangalore", "min_price": 1000, "max_price": 2000},
    )

    assert response.status_code == 200
    assert [event["event_code"] for event in response.json()] == ["EVT001"]


def test_user_cannot_create_event():
    register()
    token = login()

    response = client.post(
        "/api/events",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "event_code": "EVT002",
            "name": "Test Event",
            "category": "Concert",
            "venue": "Bangalore",
            "date": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            "ticket_price": 1000,
            "available_seats": 10,
        },
    )
    assert response.status_code == 403


def test_user_can_book_event():
    create_test_event()

    register()
    token = login()

    response = client.post(
        "/api/events/1/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 2},
    )

    assert response.status_code == 201
    assert response.json()["total_price"] == 3000


def test_booking_rejects_insufficient_seats():
    create_test_event()

    register()
    token = login()

    response = client.post(
        "/api/events/1/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 20},
    )

    assert response.status_code == 400


@pytest.mark.parametrize("tickets", [0, -1, 1.5])
def test_booking_rejects_invalid_ticket_counts_without_changing_seats(tickets):
    create_test_event()
    register()
    token = login()

    response = client.post(
        "/api/events/1/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": tickets},
    )

    assert response.status_code == 422
    event = client.get(
        "/api/events",
        headers={"Authorization": f"Bearer {token}"},
    ).json()[0]
    assert event["available_seats"] == 10


def test_booking_rejects_event_that_has_already_started():
    create_test_event()
    db = TestSession()
    db.query(Event).filter(Event.id == 1).update(
        {"date": datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=1)}
    )
    db.commit()
    db.close()
    register()
    token = login()

    response = client.post(
        "/api/events/1/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 1},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Cannot book an event that has already started"
    assert client.get(
        "/api/events",
        headers={"Authorization": f"Bearer {token}"},
    ).json() == []


def test_user_can_view_bookings():
    create_test_event()

    register()
    token = login()

    client.post(
        "/api/events/1/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 2},
    )

    response = client.get(
        "/api/bookings/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert len(response.json()) == 1


def test_user_can_cancel_booking():
    create_test_event()

    register()
    token = login()
    headers = {"Authorization": f"Bearer {token}"}

    booking = client.post(
        "/api/events/1/book",
        headers=headers,
        json={"tickets": 2},
    )

    booking_id = booking.json()["booking_id"]

    response = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=headers,
    )

    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"

    event = client.get("/api/events", headers=headers).json()[0]
    assert event["available_seats"] == 10


def test_booking_cannot_be_cancelled_twice():
    create_test_event()
    register()
    token = login()
    headers = {"Authorization": f"Bearer {token}"}
    booking = client.post(
        "/api/events/1/book",
        headers=headers,
        json={"tickets": 2},
    ).json()

    assert client.post(
        f"/api/bookings/{booking['booking_id']}/cancel",
        headers=headers,
    ).status_code == 200
    response = client.post(
        f"/api/bookings/{booking['booking_id']}/cancel",
        headers=headers,
    )

    assert response.status_code == 400
    assert client.get(
        "/api/events",
        headers=headers,
    ).json()[0]["available_seats"] == 10


def test_only_booking_owner_can_cancel():
    create_test_event()
    register("first@example.com")
    first_token = login("first@example.com")
    booking = client.post(
        "/api/events/1/book",
        headers={"Authorization": f"Bearer {first_token}"},
        json={"tickets": 2},
    ).json()
    register("second@example.com")
    second_token = login("second@example.com")

    response = client.post(
        f"/api/bookings/{booking['booking_id']}/cancel",
        headers={"Authorization": f"Bearer {second_token}"},
    )

    assert response.status_code == 403
    assert client.get(
        "/api/events",
        headers={"Authorization": f"Bearer {second_token}"},
    ).json()[0]["available_seats"] == 8


def test_booking_cannot_be_cancelled_after_event_starts():
    create_test_event()
    register()
    token = login()
    booking = client.post(
        "/api/events/1/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 2},
    ).json()
    db = TestSession()
    db.query(Event).filter(Event.id == 1).update(
        {"date": datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=1)}
    )
    db.commit()
    db.close()

    response = client.post(
        f"/api/bookings/{booking['booking_id']}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
    assert client.get("/api/bookings/me", headers={
        "Authorization": f"Bearer {token}",
    }).json()[0]["status"] == "confirmed"

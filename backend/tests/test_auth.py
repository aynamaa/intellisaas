import uuid

PASSWORD = "Test@12345"


def new_email() -> str:
    return f"citest-{uuid.uuid4().hex[:10]}@example.com"


async def register(client, email: str):
    return await client.post(
        "/auth/register",
        json={"email": email, "password": PASSWORD, "full_name": "CI User"},
    )


async def test_health(client):
    r = await client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


async def test_register_returns_token(client):
    r = await register(client, new_email())
    assert r.status_code == 200
    body = r.json()
    assert body["access_token"]
    assert body["token_type"] == "bearer"


async def test_duplicate_register_rejected(client):
    email = new_email()
    assert (await register(client, email)).status_code == 200
    r = await register(client, email)
    assert r.status_code == 400


async def test_login_success(client):
    email = new_email()
    await register(client, email)
    r = await client.post("/auth/login", json={"email": email, "password": PASSWORD})
    assert r.status_code == 200
    assert r.json()["access_token"]


async def test_login_wrong_password(client):
    email = new_email()
    await register(client, email)
    r = await client.post("/auth/login", json={"email": email, "password": "wrong-password"})
    assert r.status_code == 401


async def test_protected_route_requires_token(client):
    r = await client.get("/chat/conversations")
    assert r.status_code in (401, 403)


async def test_protected_route_with_token(client):
    reg = await register(client, new_email())
    token = reg.json()["access_token"]
    r = await client.get("/chat/conversations", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert isinstance(r.json(), list)

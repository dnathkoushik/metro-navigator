# Admin API Usage Examples

Base URL: `http://localhost:5000`

## 1. Authentication (Login as Admin)
There is no default admin. Register an account through the app or
`POST /api/auth/register`, then promote it on the server with
`cd backend && npm run make-admin -- you@example.com`. Log in to get the `token`.

**Endpoint:** `POST /api/auth/login`

**Request Body:**
```json
{
  "email": "you@example.com",
  "password": "<your password>"
}
```

**Response:**
```json
{
  "_id": "65b...",
  "name": "You",
  "email": "you@example.com",
  "type": "admin",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```
*Copy the `token` from the response for the next steps.*

---

## 2. Add Station
**Endpoint:** `POST /api/admin/stations`

**Headers:**
- `Content-Type`: `application/json`
- `Authorization`: `Bearer <YOUR_ADMIN_TOKEN>`

**Request Body:**
```json
{
  "city": "kolkata",
  "name": "Central Station",
  "lines": [
    { "line": "Purple Line", "sequence": 8, "minutesToNext": 3, "kmToNext": 1.2 }
  ],
  "x": 200,
  "y": 750
}
```

**Success Response (201):**
```json
{
  "_id": "65b...",
  "name": "Central Station",
  "city": "kolkata",
  "lines": [...],
  "isInterchange": false
}
```

---

## 3. Delete Station
**Endpoint:** `DELETE /api/admin/stations/:id`
*(Replace `:id` with the actual station ID, e.g., `65b...`)*

**Headers:**
- `Content-Type`: `application/json`
- `Authorization`: `Bearer <YOUR_ADMIN_TOKEN>`

**Success Response (200):**
```json
{
  "message": "Station removed"
}
```

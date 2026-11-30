# Metro Navigator

[![CI](https://github.com/dnathkoushik/metro-navigator/actions/workflows/ci.yml/badge.svg)](https://github.com/dnathkoushik/metro-navigator/actions/workflows/ci.yml)

Route planning on the metro networks of six Indian cities (Kolkata, Delhi, Mumbai,
Bangalore, Chennai, Hyderabad; 33–91 stations each). The stack is a Node.js, Express and
MongoDB API with a Vite frontend that draws each network as an SVG map.

- **Fewest stations:** breadth-first search.
- **Fastest:** Dijkstra over (station, line) states. Each segment's minutes count, plus
  5 minutes for every change of line, so a direct route can beat a shorter one with a
  change.
- **Cheapest:** the shortest-distance route (Dijkstra on km) and its fare from distance
  slabs.
- JWT accounts. Admins add and delete stations and block users.

## How routing works

`backend/routing/` holds the algorithms. They are pure functions with no database access,
which makes them testable on their own.

- `graph.js` builds one city's graph. Nodes are station ids, and edges join consecutive
  stations on a line. Two cities can share a line name ("Blue Line") or a station name
  without their graphs touching.
- `search.js` holds `fewestStops` (BFS) and `cheapest` (Dijkstra with a penalty per
  change of line). `cheapest` returns the route's legs, one per line ridden.
- `heap.js` is a binary min-heap.
- `cache.js` keeps one built graph per city. Adding or deleting a station through the
  API invalidates that city's graph.

**Segment data.** A station's entry for a line may carry `minutesToNext` and
`kmToNext` for the segment to the next station. The seed data has neither: its `x`/`y`
values are positions on the schematic map, not distances. Every segment therefore
counts as 2 minutes and 1.5 km. With those defaults the cheapest route is also the one
with the fewest stations, and the fastest differs only where a change of line costs more
than the stops it saves.

## Getting started

Requires Node.js 20+ (the frontend's Vite 7 needs 20.19+) and MongoDB.

```bash
git clone https://github.com/dnathkoushik/metro-navigator.git
cd metro-navigator
npm install && (cd backend && npm install)

cp backend/.env.example backend/.env
# set JWT_SECRET to 32+ random characters, e.g.:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

docker run -d --name metro-mongo -p 27017:27017 mongo:7    # or any MongoDB
(cd backend && npm run data:import)                         # the six cities
(cd backend && npm run dev)                                 # API on :5000
npm run dev                                                 # frontend (index.html, admin.html)
```

The server refuses to start without `MONGO_URI`, or with a `JWT_SECRET` shorter than
32 characters. It has no default admin. Register in the app, then promote that account:

```bash
cd backend && npm run make-admin -- you@example.com
```

The API caches each city's graph in memory. Restart it after re-running the seeder.
For a separately hosted API, build the frontend with `VITE_API_URL=https://.../api`.

## Tests

```bash
docker run -d --rm --name metro-test-mongo -p 127.0.0.1:27018:27017 mongo:7
cd backend && npm test          # MONGO_TEST_URI overrides mongodb://127.0.0.1:27018
```

- `test/routing.test.js` needs no database. It checks known routes on small networks
  and on the Kolkata data. It then checks every ordered pair of stations in all six
  cities (18,006 pairs): fewest stops against Floyd–Warshall, and time and distance
  against Bellman–Ford over (station, line) states. Each route's cost is recomputed from
  its legs.
- `test/api.test.js`, `auth.test.js` and `admin.test.js` drive the Express app with
  supertest against a real MongoDB, one database per file. They cover:
  - cities never sharing a graph, with 404s for an unknown city or station;
  - that nobody can register as an admin;
  - rejected tokens: a deleted account, or another signing secret;
  - concurrent sign-ups with one email;
  - error responses without stack traces;
  - blocking, and adding or deleting stations with the route cache.

CI (`.github/workflows/ci.yml`) runs the tests on Node 20 and 22 against MongoDB 7,
and builds the frontend.

## API

Every endpoint is under `/api`. Path and admin endpoints need `Authorization: Bearer <token>`.

| Method | Endpoint | Body | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | `{ name, email, password }` | always creates a rider; a `type` field is rejected |
| `POST` | `/auth/login` | `{ email, password }` | returns a JWT valid for 30 days |
| `GET` | `/auth/profile` | | |
| `GET` | `/cities` | | active cities |
| `GET` | `/cities/:slug/stations` | | one city's stations |
| `POST` | `/path/min-stations` | `{ from, to, citySlug }` | `path`, `stationsCount` |
| `POST` | `/path/min-time` | `{ from, to, citySlug }` | `path`, `time` (min), `legs`, `transfers` |
| `POST` | `/path/min-cost` | `{ from, to, citySlug }` | `path`, `distance`, `cost` (₹), `legs` |
| `POST` | `/admin/stations` | `{ city, name, lines: [{ line, sequence, minutesToNext?, kmToNext? }], x, y }` | `city` is the slug |
| `DELETE` | `/admin/stations/:id` | | |
| `PUT` | `/admin/users/:id/block` | | toggles; admins cannot be blocked |

`citySlug` is required. An unknown city, or a station that is not in that city, gives
404. Non-admins get 403 on admin routes.

## Layout

```
backend/
├── app.js          # Express app (used by the tests)
├── server.js       # checks the environment, connects to MongoDB, listens
├── routing/        # graph, BFS/Dijkstra, heap, per-city cache
├── controllers/    middleware/    models/    routes/
├── data/cities.js  # the six networks
├── utils/          # seedCity, generateToken
├── scripts/        # makeAdmin.js
├── seeder.js
└── test/
index.html, admin.html, src/   # Vite frontend
```

## Limitations

- No measured segment times or distances (see above), so the times and fares are
  estimates from per-stop defaults.
- In the data, Kolkata's Purple Line (Joka–Majerhat) shares no station with the other
  lines, so no route connects it to them.
- The graph cache lives in one process. Several API processes would each need their own
  invalidation, for example through a change stream.
- No hosted demo yet.

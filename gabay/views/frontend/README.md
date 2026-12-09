# Gabay frontend (React)

React + Vite + React Router + Bootstrap. Built from the approved wireframes.

## Run
The app now reads real data from the Django backend, so run **both** (the database must be set up first, see the main README):
```
python dev.py            # from the project root: backend + frontend together
```
or in two terminals:
```
python manage.py runserver            # project root, backend on 127.0.0.1:8000
cd gabay/views/frontend
npm install
npm run dev                           # frontend, usually http://localhost:5173
```
Open the address shown by `npm run dev`. Vite forwards every `/api/...` request to Django on `127.0.0.1:8000`
(`vite.config.js`), so the browser only ever talks to one address and the login cookie works without any CORS setup.

## Login (real accounts)
Create the demo accounts once with `python manage.py seed_demo` (all passwords are `gabay123`).

| Username | Role | What the app shows |
|---|---|---|
| `nanay` | Parent | Maria Cruz only (her link to Jose has no consent) |
| `tatay` | Parent | Jose Reyes only |
| `sir`, `maam`, `principal` | Staff | Refused for now: "This app is for parents for now" (the session is closed again) |

How login works (session cookie, no tokens stored in the browser):
1. `GET /api/auth/csrf/` sets the CSRF cookie.
2. `POST /api/auth/login/` with `{username, password, remember}` starts the session and returns `{id, username, name, role}`.
3. Every later request sends the session cookie automatically. Requests that change data also send the `X-CSRFToken` header (`src/api.js` does this).
4. `GET /api/auth/me/` tells the app who is logged in when the page loads or is refreshed (401 = nobody).
5. `POST /api/auth/logout/` ends the session.

"Remember me" keeps the session for 8 hours (the server's session age). Without it, the session ends when the browser closes.

## Routes
| Path | Page | Status |
|---|---|---|
| `/` | redirects to `/login` | done |
| `/login` | Login (desktop and mobile layouts) | done, real login |
| `/dashboard` | Parent dashboard | done, real data; requires login |
| `/attendance` | Attendance encoding (teacher) | not built yet |
| `/grades` | Grade encoding (teacher) | not built yet |

Any unknown address goes to `/login`. A person who is not logged in and opens `/dashboard` is sent to `/login`.

## Folder guide
```
src/
├── main.jsx                  app entry (Bootstrap CSS first, then index.css)
├── App.jsx                   routes and the login guard
├── AuthContext.jsx           who is logged in (asks the server), sign in, sign out
├── auth.js                   the login, logout and "me" API calls
├── api.js                    fetch helper: JSON, session cookie, CSRF header, error handling
├── childData.js              turns API rows into what the dashboard shows (grades, attendance)
├── childData.test.js         tests for childData.js (npm test)
├── index.css                 colors, fonts, and layout styles
├── pages/
│   ├── Login.jsx
│   └── ParentDashboard.jsx
└── components/
    ├── ParentNavbar.jsx      top bar, hamburger menu, child selector, log out
    ├── TrendChart.jsx        grade trend line chart (plain SVG, no library)
    ├── AttendanceCalendar.jsx
    └── ConferenceModal.jsx   "Book a slot" form (not used until the conference endpoint exists)
```

## What the dashboard shows (and where it comes from)
| On screen | API |
|---|---|
| Child selector and header | `GET /api/students/` (the server returns only the parent's consented children) |
| Grades table, general average, trend, chart, "Good news" | `GET /api/students/<id>/grades/` |
| Attendance calendar, rate, absences, lates | `GET /api/students/<id>/attendance/` |

Privacy: the app never builds a list of students itself. It shows what `/api/students/` returns, and the backend
(`Student.objects.visible_to`) is what keeps other families' children out. A child the parent may not see gives 404.

How the numbers are worked out (`src/childData.js`; placeholders until the school's grading rules are confirmed):
- A quarter grade is the average of that subject's item percentages (score ÷ highest possible score).
- General average is the mean of the subjects' latest quarter grades. "Change" compares it with the earlier quarter, using only subjects graded in both.
- "Needed to pass" is the average still needed in the quarters not graded yet to reach 75 for the year (average of 4 quarters).
- Attendance rate is the share of recorded class periods marked present or late. A calendar day shows its most serious mark (absent > late > excused > present). The calendar and the monthly counts use the month of the newest record.

## Not connected yet (hidden, not faked)
These were in the old dummy screens. They need backend endpoints first, so they are not shown:
| Removed from the screen | Needs |
|---|---|
| Absence reason banner, "Reasons given" | Endpoint to save a parent's reason for an absence |
| "Acknowledge report card" | Endpoint to save the acknowledgment |
| Parent-teacher conference card and "Book a slot" | Conference model and endpoints (`ConferenceModal.jsx` is kept for this) |
| "This week in plain words" (English/Filipino/Bisaya) | Summary generation and teacher review |
| Notices link and bell count | Notices model and endpoint |

## Open on a phone (same Wi-Fi)
```
set DJANGO_ALLOWED_HOSTS=192.168.1.23     (your PC's IP; PowerShell: $env:DJANGO_ALLOWED_HOSTS="192.168.1.23")
python manage.py runserver
cd gabay/views/frontend
npm run dev -- --host
```
Then open `http://192.168.1.23:5173` on the phone. Only the frontend port is needed, because Vite forwards `/api` to Django on the PC.

## Tests
```
npm test        # childData.js: grade and attendance calculations (Node's built-in runner)
```
The backend side (login, CSRF, and "a parent only gets their own child") is tested in `tests/test_auth_api.py`.

## Build check
```
npm run build
```

## Where it fits (MVC)
This app is the **View layer** for parents (proposal section 2.3: "the React interface serves as the view").
It only shows data and handles what the person clicks. It lives in `gabay/views/frontend/`, next to the Django view files.

```
src/
  App.jsx, AuthContext.jsx   routes, login guard, who is logged in
  pages/           Login, ParentDashboard
  components/      ParentNavbar, TrendChart, AttendanceCalendar, ConferenceModal
  api.js, auth.js  calls to the Django API
  childData.js     shapes API rows for the screens (display math only)
  index.css
```
Rules and permissions belong to the Django side (models, controllers, services), not here. The app does no access
checks of its own: it shows what the API returns.

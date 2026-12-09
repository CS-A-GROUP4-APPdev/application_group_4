# Gabay: Student Progress and Attendance Monitoring System

A school system where parents see their own child's grades and attendance, and teachers record attendance per subject and class period. The project has a Django + Django REST Framework backend (PostgreSQL, with a SQLite fallback for quick development) and a React frontend (Vite), organized with the MVC architecture from the project proposal (section 2.3).

**Last updated:** December 8, 2026

## Update log

| Date | Part | What changed |
| --- | --- | --- |
| December 8, 2026 | Frontend + Backend | Added the Attendance encoding screen at `/attendance` for teachers, advisers and admins (Issue #19). A teacher picks a class, subject, date and period, marks each student present, absent, late or excused, and saves. Saving a period that was already recorded updates it, so the database rule of one record per student, subject, date and period always holds. New endpoints: `GET /api/attendance/options/` and `GET`/`PUT /api/attendance/sheet/`. |
| December 8, 2026 | Frontend + Backend | Connected the React app to the real backend (Issue #18). Login now uses the Django session through `/api/auth/*`, and the Parent Dashboard shows the real child's data and nobody else's. The dummy data was removed. `python dev.py` now runs the database setup, backend and frontend with one command, and prints the address to open on a phone. |
| November 16, 2026 | Backend | Merged PR #16: added the core models (Section, Subject, Grade, Attendance), enforced the parent-to-child privacy rule in one function (`Student.objects.visible_to`), and moved to PostgreSQL. |
| November 11, 2026 | Frontend | Merged PR #13: built the Login page and Parent Dashboard from the approved wireframes, with dummy data. |
| November 6, 2026 | Backend | Added grouped Grade Level choices for Student and Section (Issue #7), with a migration. |
| October 28, 2026 | Backend | Merged PR #5: initial Django project with the User, Student and ParentLink models, a PostgreSQL stored procedure and function, model managers, and tests. |

## Current status

| Part | Status | Last updated |
| --- | --- | --- |
| Backend: models, privacy rule, PostgreSQL, stored procedures | Done | November 16, 2026 |
| Backend: login, role-based pages, JSON API (students, grades, attendance) | Done | December 8, 2026 |
| Backend: attendance encoding API | Done | December 8, 2026 |
| Frontend: login and Parent Dashboard (real data) | Done | December 8, 2026 |
| Frontend: Attendance encoding screen (teachers) | Done | December 8, 2026 |
| Grade encoding screen, notice list, absence reasons, acknowledgments, goals, conference booking | Not built yet | |
| Smart services, QR-verified report card and PDF export | Not built yet | |

The proposal also lists the models AbsenceReason, RiskFlag, ActionPlan, Goal, Consent, Notification, ConferenceSlot and Acknowledgment, and the ActionPlan and Conference controllers. None of those are built yet, so the parts of the old dummy dashboard that needed them (absence-reason banner, conference booking, notices, plain-words summary) are not shown. The "Not connected yet" table in the Frontend section lists each one.

## Project structure

The project follows the MVC (Model-View-Controller) architecture described in the proposal.

```text
application_group_4/
├── config/                          settings.py and urls.py (the router: every route in one file)
├── gabay/
│   ├── models/                      MODEL       user, student, parent_link, section, subject, grade, attendance
│   ├── controllers/                 CONTROLLER  auth, parent_portal, grade, attendance, report
│   ├── views/                       VIEW        one file per controller (JSON serializers, page rendering)
│   │   └── frontend/                React + Vite app (the main View)
│   │       └── src/
│   │           ├── pages/           Login, ParentDashboard, AttendanceEncoding
│   │           ├── components/      ParentNavbar, StaffNavbar, TrendChart, AttendanceCalendar, ConferenceModal
│   │           ├── AuthContext.jsx  who is logged in (asks the server)
│   │           ├── api.js, auth.js  API client: JSON, session cookie, CSRF header, login and logout
│   │           ├── childData.js     shapes API rows for the parent dashboard
│   │           ├── attendanceSheet.js  logic of the attendance screen
│   │           └── App.jsx          routes and role guards
│   ├── services/                    SERVICE     smart logic (reserved, not built yet)
│   ├── templates/                   HTML pages for the server-rendered views
│   └── management/commands/         seed_demo (dummy accounts and data)
├── libraries/                       shared helper (stored_procedure.py)
├── assets/stored_procedure/         PostgreSQL stored procedure and function (SQL)
├── tests/                           model tests, one test file per controller, structure rules
├── dev.py                           runs the whole app with one command
├── manage.py
├── requirements.txt                 backend dependencies
├── LICENSE
└── README.md
```

### MVC mapping

| Layer | Folder | Role | Currently built |
| --- | --- | --- | --- |
| Model | `gabay/models/` | Data and rules: tables, queries, the privacy rule, who may record attendance, stored procedure calls | `User`, `Student`, `ParentLink`, `Section`, `Subject`, `Grade`, `Attendance` |
| View | `gabay/views/`, `gabay/templates/` | How data is shown: JSON serializers, page rendering, and the React app | One view file per controller, the HTML pages, and the React app |
| Controller | `gabay/controllers/` | Takes the request, checks the role, asks the Model, gives the result to the View | `auth`, `grade`, `attendance`, `parent_portal`, `report` |
| Service | `gabay/services/` | Smart logic as plain Python: summary generator, pass calculator, pattern detector, risk scorer, QR verifier | None yet (folder reserved) |

What each layer must not do:

| Layer | Must NOT |
| --- | --- |
| Model | Know about requests, pages, or JSON |
| View | Query the database or call a controller |
| Controller | Build database queries itself |
| Service | Touch requests, pages, or queries |

Request flow: the React app calls the API through `api.js`, the route in `config/urls.py` sends the request to a controller, the controller checks the role and calls the model, the model reads or writes the database, and the controller hands the result to the view, which turns it into JSON. A Model never calls a View. `tests/test_project_structure.py` fails if a layer does another layer's job, so the structure stays MVC as the project grows.

**Adding a feature:** add `gabay/models/<model>.py` (and import it in `gabay/models/__init__.py`), then `gabay/controllers/<name>_controller.py` and `gabay/views/<name>_view.py`, and list its routes in `config/urls.py`.

## Requirements

- Python 3.12 or newer (the project uses Django 6.1)
- A current Node.js LTS and npm, for the React app
- PostgreSQL is the main database. It is optional for development: `python dev.py` falls back to SQLite when PostgreSQL is not running.

## Quick start on Windows

Open PowerShell in the project root folder.

**1. Create the virtual environment and install the backend packages (once per computer):**

```powershell
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

If PowerShell says running scripts is disabled, run this once and try again:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

**2. (Optional) Set up PostgreSQL:**

Skip this step to use SQLite. To use PostgreSQL, create a database and a user that match the defaults below (pgAdmin's Query Tool works), and give the user permission to create databases so `python manage.py test` can make a test database:

```sql
CREATE ROLE gabay WITH LOGIN PASSWORD 'gabay' CREATEDB;
CREATE DATABASE gabay OWNER gabay;
```

| Setting | Default | Environment variable |
| --- | --- | --- |
| Database name | `gabay` | `DB_NAME` |
| User | `gabay` | `DB_USER` |
| Password | `gabay` | `DB_PASSWORD` |
| Host | `127.0.0.1` | `DB_HOST` |
| Port | `5432` | `DB_PORT` |

If several PostgreSQL versions are installed, they use different ports (5432, 5433, ...). Set `DB_PORT` to the port of the server where you created the role.

**3. Start everything with one command:**

```powershell
python dev.py
```

The first run also installs the frontend packages (`npm install`). The command then picks PostgreSQL if it is running (otherwise SQLite), applies the migrations, loads the demo accounts, finds your PC's Wi-Fi address, starts the backend and the frontend, and prints the links to open.

| App | Address |
| --- | --- |
| Frontend (open this one) | http://localhost:5173 |
| Backend API | http://127.0.0.1:8000 |
| Phone on the same Wi-Fi | `http://<your PC address>:5173`, printed by `python dev.py` |

Open http://localhost:5173 and log in with a demo account (see [Demo logins](#demo-logins)). Press Ctrl+C once in the terminal to stop both servers. On public or school Wi-Fi, run `python dev.py --local` so only your PC can reach the app.

## Backend

**Last updated:** December 8, 2026

A Django REST API and server-rendered pages. The backend alone is started with `python manage.py runserver`.

### Setup by hand (what `python dev.py` does for you)

```powershell
python manage.py migrate
python manage.py seed_demo          # dummy accounts and data (safe to run again)
python manage.py runserver
```

To force SQLite, set `DB_ENGINE=sqlite` first (`$env:DB_ENGINE="sqlite"` in PowerShell, `set DB_ENGINE=sqlite` in cmd). SQLite uses the ORM instead of the stored procedures. Use PostgreSQL before merging to `develop`.

### Run the tests

```powershell
python manage.py test                                  # PostgreSQL
$env:DB_ENGINE="sqlite"; python manage.py test          # SQLite fallback
```

### Demo logins

Created by `python manage.py seed_demo`. The password for all of them is `gabay123`.

| Username | Role | In the React app (`:5173`) | In the Django pages (`:8000`) |
| --- | --- | --- | --- |
| `nanay` | Parent | Parent Dashboard: Maria Cruz only (her link to Jose has no consent) | `/portal/` |
| `tatay` | Parent | Parent Dashboard: Jose Reyes only | `/portal/` |
| `sir` | Teacher | Attendance encoding | `/staff/` |
| `maam` | Adviser | Attendance encoding | `/staff/` |
| `principal` | Principal | Refused: no screen in the app yet | `/staff/` and `/staff/overview/` |

### Creating accounts

1. Run `python manage.py createsuperuser` (once), then open http://127.0.0.1:8000/admin/ and log in.
2. Go to **Users > Add user**, enter a username and password, choose the **Role**, and save.

The role sets everything else automatically (`User.apply_role_defaults` in `gabay/models/user.py`):

| Role | Admin-site access | Group |
| --- | --- | --- |
| Parent/Guardian, Student | No | Parent / Student |
| Subject Teacher, Adviser, Principal | No | Teacher / Adviser / Principal (with that role's permissions) |
| Admin | Yes (staff + superuser) | Admin |

Staff status, superuser status and groups are shown read-only on the user page; change the role instead. For a parent, also add the child under **Students** and a **Parent link** with **Consent given** ticked.

### The privacy rule

`Student.objects.visible_to(user)` in `gabay/models/student.py` is the only place that decides which students a user may see. Every controller must use it. Do not query `Student.objects` directly to show student data.

| Who | Sees |
| --- | --- |
| Parent | Only linked students WITH consent. No consent means nothing is shown |
| Student | Own record only |
| Teacher, adviser, principal, admin, superuser | All students (until sections and teacher assignments are linked to students) |
| Not logged in, or inactive | Nobody |

### Who can record attendance

`can_encode_attendance(user)` in `gabay/models/user.py` is the single rule. Teachers, advisers and admins can record attendance. The principal can only view. Parents and students cannot. The API refuses everyone else with `403`, whatever the screen shows.

### Models

`User`, `Student`, `ParentLink` (consent), `Section`, `Subject`, `Grade` (the score is checked to be 0 up to the highest score), and `Attendance` (the database enforces one record per student, subject, date and period with a `UNIQUE` constraint).

The Django app label is still `users` (see `gabay/apps.py`), so table names, migrations and `AUTH_USER_MODEL` did not change.

### Stored procedure and function (PostgreSQL)

The SQL is in `assets/stored_procedure/` and is installed by `gabay/migrations/0002_stored_procedures.py`:

- `sp_link_parent(parent_id, student_id, relationship, consent)`: PROCEDURE
- `fn_students_of_parent(parent_id)`: FUNCTION (consent must be given)

Models call them through `libraries/stored_procedure.py`. On SQLite the same methods use the ORM.

### Pages

| Path | Who can open it |
| --- | --- |
| `/login/`, `/logout/` (POST) | Everyone |
| `/portal/` | Parents only |
| `/staff/` | Teacher, adviser, principal, admin |
| `/staff/overview/` | Principal and admin only |
| `/students/<id>/` | Anyone logged in, but only for students they may view (else 404) |
| `/admin/` | Django admin |

A logged-in user who opens a page their role cannot use sees the custom 403 page (`gabay/templates/auth/403.html`). Anonymous users are sent to the login page.

### API reference

Base URL: `http://127.0.0.1:8000`. In development the React app calls the same paths on its own address (`http://localhost:5173/api/...`) and Vite forwards them to Django, so no CORS setup is needed.

All request and response bodies use JSON. Login is a session: the browser keeps the session cookie. Every `POST` and `PUT` must also send the CSRF token in the `X-CSRFToken` header (the value of the `csrftoken` cookie that `GET /api/auth/csrf/` sets). Errors have the form `{"detail": "A readable message"}`.

| Endpoint | Who |
| --- | --- |
| `GET /api/auth/csrf/` | Everyone |
| `POST /api/auth/login/` | Everyone |
| `POST /api/auth/logout/` | Everyone |
| `GET /api/auth/me/` | Everyone (`401` when logged out) |
| `GET /api/students/`, `GET /api/students/<id>/` | Logged in. Same visibility rule as above; a student the user may not see gives `404` |
| `GET /api/students/<id>/grades/`, `GET /api/students/<id>/attendance/` | Logged in. Same visibility rule |
| `GET /api/attendance/options/` | Teacher, adviser, admin |
| `GET /api/attendance/sheet/`, `PUT /api/attendance/sheet/` | Teacher, adviser, admin |

#### `GET /api/auth/csrf/`

Sets the `csrftoken` cookie. Call it once before the first `POST`. Success: `200 OK`, `{"detail": "CSRF cookie set."}`.

#### `POST /api/auth/login/`

Request:

```json
{
  "username": "nanay",
  "password": "gabay123",
  "remember": false
}
```

Success: `200 OK`

```json
{
  "id": 3,
  "username": "nanay",
  "name": "Elena Cruz",
  "role": "parent"
}
```

`role` is one of `parent`, `student`, `teacher`, `adviser`, `principal`, `admin`. With `"remember": true` the session lasts 8 hours; without it, the session ends when the browser closes. Common errors: `400` for a wrong username or password (the message is the same for an unknown user and an inactive account); `403` if the CSRF token is missing.

#### `POST /api/auth/logout/`

Ends the session. Requires the CSRF token. Success: `200 OK`, `{"detail": "Logged out."}`.

#### `GET /api/auth/me/`

Returns the logged-in user in the same shape as login. When nobody is logged in: `401`, `{"detail": "Not logged in."}`.

#### `GET /api/students/`

Returns only the students the logged-in user may view.

```json
[
  {
    "id": 1,
    "lrn": "111111111111",
    "first_name": "Maria",
    "last_name": "Cruz",
    "grade_level": 7,
    "section": "Rizal"
  }
]
```

`grade_level` 13 means College. Without a session: `403`.

#### `GET /api/students/<id>/grades/`

```json
[
  {
    "id": 5,
    "subject": "Mathematics",
    "quarter": 2,
    "component": "quiz",
    "title": "Quiz 1",
    "score": "40.00",
    "highest_possible_score": "50.00"
  }
]
```

#### `GET /api/students/<id>/attendance/`

Newest first.

```json
[
  {
    "id": 9,
    "subject": "Mathematics",
    "date": "2026-12-08",
    "period": 1,
    "status": "absent"
  }
]
```

`status` is one of `present`, `absent`, `late`, `excused`.

#### `GET /api/attendance/options/`

The choices for the attendance screen. Success: `200 OK`

```json
{
  "classes": [
    { "grade_level": 7, "section": "Rizal", "total": 2 }
  ],
  "subjects": [
    { "id": 2, "name": "English" },
    { "id": 1, "name": "Mathematics" }
  ],
  "max_period": 12,
  "statuses": [
    { "value": "present", "label": "Present" },
    { "value": "absent", "label": "Absent" },
    { "value": "late", "label": "Late" },
    { "value": "excused", "label": "Excused" }
  ]
}
```

Common errors: `403` if the user's role cannot record attendance.

#### `GET /api/attendance/sheet/`

One class period: every student of the class with the status already recorded (`null` if none). All five query parameters are required: `grade_level`, `section`, `subject` (the subject id), `date` (`YYYY-MM-DD`) and `period` (1 to 12).

Example: `GET /api/attendance/sheet/?grade_level=7&section=Rizal&subject=1&date=2026-12-08&period=1`

Success: `200 OK`

```json
{
  "subject": 1,
  "date": "2026-12-08",
  "period": 1,
  "recorded": 1,
  "students": [
    { "id": 1, "lrn": "111111111111", "name": "Cruz, Maria", "status": "absent" },
    { "id": 2, "lrn": "222222222222", "name": "Reyes, Jose", "status": null }
  ]
}
```

Common errors: `400` for a missing or invalid parameter; `404` if the subject does not exist; `403` if the role cannot record attendance.

#### `PUT /api/attendance/sheet/`

Saves one class period. Requires the CSRF token. Send the same five fields as the query above, plus `records`:

```json
{
  "grade_level": 7,
  "section": "Rizal",
  "subject": 1,
  "date": "2026-12-08",
  "period": 1,
  "records": [
    { "student": 1, "status": "present" },
    { "student": 2, "status": "late" }
  ]
}
```

Success: `200 OK`, the refreshed sheet in the same shape as `GET`, plus `"saved": 2`.

The rules (in `Attendance.objects.encode`):

- There is one record per student, subject, date and period. Saving a period that is already recorded **updates** it. It never adds a second record.
- Only the students sent in `records` are saved. Students left out keep whatever they had.
- Every student must belong to the class sent. Otherwise nothing is saved.
- The period must be from 1 to 12, and the date cannot be in the future (one day of leeway for time zones).
- Everything is saved together or not at all.

Common errors, all with a readable `detail`: `400` for an invalid status, an empty or duplicated `records` list, a student outside the class, a future date, or a period out of range; `404` if the subject does not exist; `403` if the role cannot record attendance or the CSRF token is missing.

### Example: log in and read a child's data (PowerShell)

```powershell
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/auth/csrf/" -WebSession $session | Out-Null
$token = ($session.Cookies.GetCookies("http://127.0.0.1:8000") | Where-Object Name -eq "csrftoken").Value

$login = @{ username = "nanay"; password = "gabay123" } | ConvertTo-Json
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/auth/login/" -Method Post `
  -ContentType "application/json" -Headers @{ "X-CSRFToken" = $token } -Body $login -WebSession $session

Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/students/" -WebSession $session
```

In Postman, log in at http://127.0.0.1:8000/login/ in the browser, copy the `sessionid` cookie, and send it as a `Cookie: sessionid=<value>` header on your `GET` requests.

## Frontend

**Last updated:** December 8, 2026

A React app built with Vite, React Router and Bootstrap, in `gabay/views/frontend/`. It reads all its data from the backend API above and keeps no password or user data in the browser. Who is logged in always comes from the server (`GET /api/auth/me/`), so a page refresh keeps you logged in while the session lasts.

### Pages

| Page | Path | Access |
| --- | --- | --- |
| Log in | `/login` | Everyone (logged-in users are sent to their own page) |
| Parent Dashboard | `/dashboard` | Parents |
| Attendance encoding | `/attendance` | Teachers, advisers and admins |
| Grade encoding | `/grades` | Not built yet |

`/` and any unknown address go to `/login`. A person who opens a page their role cannot use is sent to their own page, and the server checks the role again on every request. Principals can log in to the Django pages but have no screen in the app yet, so the app refuses them with a message.

### Parent Dashboard

| On screen | API |
| --- | --- |
| Child selector and header | `GET /api/students/` (the server returns only the parent's consented children) |
| Grades table, general average, trend, chart, "Good news" | `GET /api/students/<id>/grades/` |
| Attendance calendar, rate, absences, lates | `GET /api/students/<id>/attendance/` |

The app never builds a list of students itself. It shows what `/api/students/` returns, and the backend decides who is in it.

How the numbers are worked out (`src/childData.js`). These are placeholders until the school's grading rules are confirmed:

- A quarter grade is the average of that subject's item percentages (score divided by the highest possible score).
- The general average is the mean of the subjects' latest quarter grades. "Change" compares it with the earlier quarter, using only subjects graded in both.
- "Needed to pass" is the average still needed in the quarters not graded yet to reach 75 for the year (the average of 4 quarters).
- The attendance rate is the share of recorded class periods marked present or late. A calendar day shows its most serious mark (absent, then late, excused, present). The calendar and the monthly counts use the month of the newest record.

### Attendance encoding

For teachers, advisers and admins. The screen works in four steps:

1. Choose the **class**, **subject**, **date** and **period**. The date cannot be in the future.
2. The class list loads with anything already recorded for that period pre-selected, and a note says so.
3. Mark each student **Present**, **Absent**, **Late** or **Excused**. **Mark everyone else present** fills in the students not marked yet and never changes anyone already marked.
4. Press **Save attendance**.

What to know:

- **One record per period.** Saving a period again updates it. It never creates a second record for the same student, subject, date and period.
- **Unmarked students are left out.** The screen says how many; they keep whatever they had before.
- **Unsaved changes are protected.** Changing the class, subject, date or period, or closing the page, asks first.
- **Parents see it.** What a teacher saves shows up in the parent's attendance calendar.
- Any teacher can currently record for any class, because sections and teacher assignments are not linked to students yet.

### Not connected yet

These were in the old dummy screens. They need backend models and endpoints first, so they are not shown:

| Removed from the screen | Needs |
| --- | --- |
| Absence reason banner, "Reasons given" | Endpoint to save a parent's reason for an absence |
| "Acknowledge report card" | Endpoint to save the acknowledgment |
| Parent-teacher conference card and "Book a slot" | Conference model and endpoints (`ConferenceModal.jsx` is kept for this) |
| "This week in plain words" (English, Filipino, Bisaya) | Summary generation and teacher review |
| Notices link and bell count | Notices model and endpoint |

### Open the app on a phone

Use the same Wi-Fi as your PC and run `python dev.py` (not `--local`). It prints a line such as `Phone : http://192.168.1.23:5173`. Open that address in the phone's browser. Only the frontend port is needed, because Vite forwards `/api` to Django on the PC. If it does not load, allow Node.js through Windows Firewall on **Private networks**.

### Run the frontend alone

Start the backend first, then:

```powershell
cd gabay\views\frontend
npm install
npm run dev
```

### Frontend tests

```powershell
cd gabay\views\frontend
npm test
```

This uses Node's built-in test runner (nothing extra to install) and covers the calculations in `childData.js` and `attendanceSheet.js`.

## Available commands

**Project root**

| Command | Description |
| --- | --- |
| `python dev.py` | Run the whole app: database, backend and frontend, reachable from a phone on the same Wi-Fi |
| `python dev.py --local` | Same, but this PC only (use on public or school Wi-Fi) |
| `python manage.py migrate` | Create or update the database tables |
| `python manage.py seed_demo` | Create the demo accounts and dummy data |
| `python manage.py runserver` | Run only the backend |
| `python manage.py createsuperuser` | Create an admin account for `/admin/` |
| `python manage.py test` | Run the backend tests |

**Frontend (`gabay/views/frontend/`)**

| Command | Description |
| --- | --- |
| `npm install` | Install the frontend packages |
| `npm run dev` | Run only the frontend |
| `npm test` | Run the frontend tests |
| `npm run lint` | Check the code with oxlint |
| `npm run build` | Build the app for production |

## Troubleshooting

- **`password authentication failed for user "gabay"`:** PostgreSQL has no `gabay` user with the password `gabay`. Create it as shown in the Quick start, or set `DB_USER` and `DB_PASSWORD`. Or use `python dev.py`, which switches to SQLite when PostgreSQL is not running.
- **The login works in one terminal but not another:** `DB_*` variables only last for one terminal window. Set them again, and make sure `seed_demo` and `runserver` use the same database and `DB_PORT`.
- **`'npm' is not recognized` or `'node' is not recognized`:** Install the Node.js LTS from nodejs.org, then close every terminal (and VS Code) and open a new one.
- **`npm : File ...npm.ps1 cannot be loaded because running scripts is disabled`:** Run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` once.
- **`npm error ENOENT ... package.json`:** You ran `npm` in the wrong folder. Use `python dev.py` from the project root, or `cd gabay\views\frontend` first.
- **"Cannot reach the server" on the login page:** The backend is not running. Start it with `python dev.py` or `python manage.py runserver`.
- **`403` `Authentication credentials were not provided` on `/api/...`:** You are not logged in. Log in first (see the example above), and use `GET` for read-only endpoints.
- **`403` `CSRF Failed` on a `POST` or `PUT`:** Call `GET /api/auth/csrf/` first and send the `csrftoken` cookie value in the `X-CSRFToken` header.
- **`403` `Only teachers and advisers can record attendance`:** The logged-in account is a parent, student or principal. Log in as `sir` or `maam`.
- **`Some students are not in this class` when saving attendance:** The class on screen and the students sent do not match. Reload the page and try again.
- **`Bad Request (400)` when opening the app from a phone:** Django does not know your PC's address. `python dev.py` sets it for you. If you start the backend yourself, set `DJANGO_ALLOWED_HOSTS` to your PC's address first.
- **The phone cannot open the page:** Check the phone is on the same Wi-Fi (not mobile data or a guest network), allow Node.js through the firewall on Private networks, and note that the address changes if the PC reconnects. Do not use `--local`.
- **"That port is already in use":** Another copy of the app is still running. Stop it, or close the old terminal.

## Branches

- `main`: stable
- `develop`: integration and QA testing
- feature branches: one per task, merged by pull request

## License

MIT. See the `LICENSE` file.

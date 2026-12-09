# Gabay frontend (React)

React + Vite + React Router + Bootstrap, built from the approved wireframes.

The full documentation (how to run it, the pages, how login works, the API it calls, the attendance screen, and troubleshooting) is in the main [README](../../../README.md#frontend). The short version:

```
python dev.py                       # from the project root: database, backend and frontend together
```

Or the frontend alone (start the backend first):

```
cd gabay/views/frontend
npm install
npm run dev
npm test                            # tests for childData.js and attendanceSheet.js
```

Open http://localhost:5173 and log in with a demo account (password `gabay123`): `nanay` for the Parent Dashboard, `sir` for Attendance encoding.

## Folder guide
```
src/
├── main.jsx                  app entry (Bootstrap CSS first, then index.css)
├── App.jsx                   routes and role guards
├── AuthContext.jsx           who is logged in (asks the server), sign in, sign out
├── auth.js                   login, logout and "me" calls; which role lands where
├── api.js                    fetch helper: JSON, session cookie, CSRF header, error handling
├── childData.js              turns API rows into what the parent dashboard shows
├── attendanceSheet.js        logic of the attendance screen (marks, changes, what to send)
├── *.test.js                 tests (npm test)
├── index.css                 colors, fonts, and layout styles
├── pages/                    Login, ParentDashboard, AttendanceEncoding
└── components/               ParentNavbar, StaffNavbar, TrendChart, AttendanceCalendar,
                              ConferenceModal (kept for when the conference endpoint exists)
```

Rules and permissions belong to the Django side (models, controllers, services), not here. The app does no access checks of its own: it shows what the API returns, and the guards in `App.jsx` only decide which screen to show.

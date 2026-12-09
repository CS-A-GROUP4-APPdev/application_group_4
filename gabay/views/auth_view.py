"""VIEW for the Auth controller: the login, logged-out and "access denied" pages.
No database queries and no decisions here."""
from django.http import JsonResponse
from django.shortcuts import render

from gabay.models import effective_role

LOGIN_TEMPLATE = "auth/login.html"
LOGGED_OUT_TEMPLATE = "auth/logged_out.html"
FORBIDDEN_TEMPLATE = "auth/403.html"


def render_forbidden(request, home_url):
    """The 403 page. ``home_url`` is where to send the user, or None if not logged in."""
    return render(request, FORBIDDEN_TEMPLATE, {"home_url": home_url}, status=403)


# ---- JSON for the React app (/api/auth/...)
def json_user(user):
    """Who is logged in, as the React app needs it. Never includes the password or other private fields."""
    return JsonResponse({
        "id": user.id,
        "username": user.username,
        "name": user.get_full_name() or user.username,
        "role": effective_role(user),
    })


def json_message(message, status=200):
    return JsonResponse({"detail": message}, status=status)

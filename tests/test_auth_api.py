"""Auth API tests: the JSON login the React app uses (/api/auth/...), and what a logged-in parent can reach."""
import json

from django.test import Client, TestCase
from django.urls import reverse

from tests.base import PrivacyFixtureMixin


class AuthApiTestCase(PrivacyFixtureMixin, TestCase):
    def post_json(self, name, body, client=None, **extra):
        return (client or self.client).post(reverse(name), json.dumps(body), content_type="application/json", **extra)

    def login_json(self, username, password="pw12345!", **extra):
        return self.post_json("api-login", {"username": username, "password": password, **extra})


class LoginApiTests(AuthApiTestCase):
    def test_login_returns_the_user_and_starts_a_session(self):
        r = self.login_json("nanay")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {"id": self.nanay.id, "username": "nanay", "name": "nanay", "role": "parent"})
        self.assertEqual(self.client.get("/api/students/").status_code, 200)

    def test_login_never_returns_the_password(self):
        self.assertNotIn("password", self.login_json("nanay").json())

    def test_wrong_password_unknown_user_and_inactive_user_get_the_same_answer(self):
        self.tatay.is_active = False
        self.tatay.save()
        answers = {
            self.login_json("nanay", "wrong").content,
            self.login_json("nobody").content,
            self.login_json("tatay").content,
        }
        self.assertEqual(len(answers), 1)
        self.assertEqual(self.login_json("nanay", "wrong").status_code, 400)
        self.assertIn(self.client.get("/api/students/").status_code, (401, 403))  # still not logged in

    def test_missing_or_broken_body_is_a_failed_login_not_a_crash(self):
        self.assertEqual(self.client.post(reverse("api-login"), "not json", content_type="application/json").status_code, 400)
        self.assertEqual(self.post_json("api-login", {}).status_code, 400)
        self.assertEqual(self.post_json("api-login", ["nanay"]).status_code, 400)

    def test_login_only_accepts_post(self):
        self.assertEqual(self.client.get(reverse("api-login")).status_code, 405)

    def test_without_remember_the_session_ends_with_the_browser(self):
        self.login_json("nanay")
        self.assertTrue(self.client.session.get_expire_at_browser_close())

    def test_remember_me_keeps_the_session(self):
        self.login_json("nanay", remember=True)
        self.assertFalse(self.client.session.get_expire_at_browser_close())

    def test_staff_can_log_in_and_the_role_tells_the_app_what_to_show(self):
        self.assertEqual(self.login_json("sir").json()["role"], "teacher")


class CsrfTests(AuthApiTestCase):
    def test_csrf_endpoint_sets_the_cookie(self):
        self.assertIn("csrftoken", self.client.get(reverse("api-csrf")).cookies)

    def test_login_and_logout_need_the_csrf_token(self):
        strict = Client(enforce_csrf_checks=True)
        self.assertEqual(self.post_json("api-login", {"username": "nanay", "password": "pw12345!"}, client=strict).status_code, 403)

        token = strict.get(reverse("api-csrf")).cookies["csrftoken"].value
        ok = self.post_json("api-login", {"username": "nanay", "password": "pw12345!"}, client=strict, HTTP_X_CSRFTOKEN=token)
        self.assertEqual(ok.status_code, 200)

        token = strict.cookies["csrftoken"].value  # logging in rotates the token
        self.assertEqual(self.post_json("api-logout", {}, client=strict).status_code, 403)
        self.assertEqual(self.post_json("api-logout", {}, client=strict, HTTP_X_CSRFTOKEN=token).status_code, 200)


class MeAndLogoutTests(AuthApiTestCase):
    def test_me_when_logged_out_is_401(self):
        self.assertEqual(self.client.get(reverse("api-me")).status_code, 401)

    def test_me_when_logged_in_returns_the_user(self):
        self.login(self.nanay)
        self.assertEqual(self.client.get(reverse("api-me")).json()["username"], "nanay")

    def test_logout_ends_the_session(self):
        self.login_json("nanay")
        self.assertEqual(self.post_json("api-logout", {}).status_code, 200)
        self.assertEqual(self.client.get(reverse("api-me")).status_code, 401)
        self.assertIn(self.client.get("/api/students/").status_code, (401, 403))


class ParentSeesOnlyTheirChildThroughTheLoginFlowTests(AuthApiTestCase):
    """The same calls the React dashboard makes, after a real JSON login."""

    def test_nanay_gets_maria_only(self):
        self.login_json("nanay")
        students = self.client.get("/api/students/").json()
        self.assertEqual([s["lrn"] for s in students], ["111111111111"])
        self.assertEqual(len(self.client.get(f"/api/students/{self.maria.pk}/grades/").json()), 1)
        self.assertEqual(len(self.client.get(f"/api/students/{self.maria.pk}/attendance/").json()), 1)

    def test_nanay_cannot_reach_other_children_by_id(self):
        self.login_json("nanay")
        for student in (self.jose, self.ana):  # jose: link without consent; ana: no link at all
            for suffix in ("", "grades/", "attendance/"):
                self.assertEqual(self.client.get(f"/api/students/{student.pk}/{suffix}").status_code, 404)

    def test_tatay_gets_jose_only(self):
        self.login_json("tatay")
        self.assertEqual([s["lrn"] for s in self.client.get("/api/students/").json()], ["222222222222"])
        self.assertEqual(self.client.get(f"/api/students/{self.maria.pk}/grades/").status_code, 404)

    def test_switching_accounts_in_the_same_browser_does_not_leak_the_first_childs_data(self):
        self.login_json("nanay")
        self.login_json("tatay")
        self.assertEqual([s["lrn"] for s in self.client.get("/api/students/").json()], ["222222222222"])

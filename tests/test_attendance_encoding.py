"""Attendance encoding tests: who may record, what is saved, and the one-record-per-period database rule."""
import json
from datetime import date, timedelta

from django.contrib.auth.models import AnonymousUser
from django.db import IntegrityError, transaction
from django.test import Client, TestCase
from django.urls import reverse

from gabay.models import Attendance, Student, Subject, User, can_encode_attendance
from gabay.models.attendance import MAX_PERIOD
from tests.base import PrivacyFixtureMixin

TODAY = date.today()


class EncodingTestCase(PrivacyFixtureMixin, TestCase):
    def setUp(self):
        super().setUp()
        self.math = Subject.objects.get(name="Mathematics")
        self.english = Subject.objects.create(name="English")

    def period(self, **extra):
        """The class period used by most tests: Grade 7 Rizal (Maria and Jose), Mathematics."""
        return {"grade_level": 7, "section": "Rizal", "subject": self.math.pk,
                "date": TODAY.isoformat(), "period": 1, **extra}

    def get_sheet(self, **changes):
        return self.client.get(reverse("attendance-sheet"), {**self.period(), **changes})

    def save(self, records, client=None, **changes):
        body = {**self.period(), "records": records, **changes}
        return (client or self.client).put(
            reverse("attendance-sheet"), json.dumps(body), content_type="application/json")

    def mark(self, student, status):
        return {"student": student.pk, "status": status}

    def rows(self, **filters):
        return Attendance.objects.filter(subject=self.english, **filters)


class WhoCanRecordTests(EncodingTestCase):
    def test_teacher_adviser_and_admin_can(self):
        for user in (self.teacher, self.adviser, self.admin_user):
            self.assertTrue(can_encode_attendance(user), user)

    def test_everyone_else_cannot(self):
        for user in (self.principal, self.nanay, self.stu_user):
            self.assertFalse(can_encode_attendance(user), user)

    def test_inactive_or_anonymous_teacher_cannot(self):
        self.teacher.is_active = False
        self.assertFalse(can_encode_attendance(self.teacher))
        self.assertFalse(can_encode_attendance(AnonymousUser()))

    def test_other_roles_are_refused_by_every_endpoint(self):
        for user in (self.principal, self.nanay, self.stu_user):
            self.client.force_login(user)
            self.assertEqual(self.client.get(reverse("attendance-options")).status_code, 403, user)
            self.assertEqual(self.get_sheet().status_code, 403, user)
            self.assertEqual(self.save([self.mark(self.maria, "present")], subject=self.english.pk).status_code, 403, user)
        self.assertFalse(self.rows().exists())

    def test_anonymous_is_refused(self):
        self.assertIn(self.client.get(reverse("attendance-options")).status_code, (401, 403))
        self.assertIn(self.get_sheet().status_code, (401, 403))
        self.assertIn(self.save([self.mark(self.maria, "present")]).status_code, (401, 403))


class OptionsTests(EncodingTestCase):
    def test_lists_classes_with_student_counts_and_subjects(self):
        self.login(self.teacher)
        data = self.client.get(reverse("attendance-options")).json()
        self.assertEqual(data["classes"], [
            {"grade_level": 7, "section": "Rizal", "total": 2},
            {"grade_level": 8, "section": "Luna", "total": 1},
        ])
        self.assertEqual([s["name"] for s in data["subjects"]], ["English", "Mathematics"])  # A to Z
        self.assertEqual(data["max_period"], MAX_PERIOD)
        self.assertEqual([s["value"] for s in data["statuses"]], ["present", "absent", "late", "excused"])


class SheetTests(EncodingTestCase):
    def test_sheet_lists_the_class_with_recorded_statuses(self):
        self.login(self.teacher)
        data = self.get_sheet().json()
        self.assertEqual([(s["name"], s["status"]) for s in data["students"]],
                         [("Cruz, Maria", "absent"), ("Reyes, Jose", "absent")])  # fixture: both absent in P1
        self.assertEqual(data["recorded"], 2)
        self.assertEqual((data["date"], data["period"], data["subject"]), (TODAY.isoformat(), 1, self.math.pk))

    def test_a_period_nobody_recorded_yet_has_no_statuses(self):
        self.login(self.teacher)
        data = self.get_sheet(period=2).json()
        self.assertEqual([s["status"] for s in data["students"]], [None, None])
        self.assertEqual(data["recorded"], 0)

    def test_sheet_only_has_the_chosen_class(self):
        self.login(self.teacher)
        names = [s["name"] for s in self.get_sheet().json()["students"]]
        self.assertNotIn("Lim, Ana", names)

    def test_bad_requests_get_a_readable_message(self):
        self.login(self.teacher)
        r = self.get_sheet(date="07-12-2026")
        self.assertEqual(r.status_code, 400)
        self.assertIn("date", r.json()["detail"])
        self.assertEqual(self.get_sheet(period=0).status_code, 400)
        self.assertEqual(self.get_sheet(period=MAX_PERIOD + 1).status_code, 400)

    def test_unknown_subject_is_404(self):
        self.login(self.teacher)
        self.assertEqual(self.get_sheet(subject=99999).status_code, 404)


class SavingTests(EncodingTestCase):
    def setUp(self):
        super().setUp()
        self.login(self.teacher)

    def test_saves_one_row_per_student_for_the_period(self):
        r = self.save([self.mark(self.maria, "present"), self.mark(self.jose, "late")], subject=self.english.pk)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["saved"], 2)
        self.assertEqual({a.student_id: a.status for a in self.rows(date=TODAY, period=1)},
                         {self.maria.pk: "present", self.jose.pk: "late"})
        self.assertEqual([s["status"] for s in r.json()["students"]], ["present", "late"])  # the sheet comes back

    def test_saving_the_same_period_again_updates_it_and_never_duplicates(self):
        self.save([self.mark(self.maria, "present"), self.mark(self.jose, "present")], subject=self.english.pk)
        self.save([self.mark(self.maria, "absent"), self.mark(self.jose, "excused")], subject=self.english.pk)
        self.assertEqual(self.rows(date=TODAY, period=1).count(), 2)
        self.assertEqual({a.student_id: a.status for a in self.rows(date=TODAY, period=1)},
                         {self.maria.pk: "absent", self.jose.pk: "excused"})

    def test_saving_over_an_existing_record_updates_it(self):
        before = Attendance.objects.count()  # the fixture already marked both absent in Mathematics P1
        self.save([self.mark(self.maria, "present")])
        self.assertEqual(Attendance.objects.count(), before)
        self.assertEqual(Attendance.objects.get(student=self.maria, subject=self.math, date=TODAY, period=1).status,
                         "present")
        self.assertEqual(Attendance.objects.get(student=self.jose, subject=self.math, date=TODAY, period=1).status,
                         "absent")  # not sent, so untouched

    def test_different_period_subject_or_date_makes_a_new_record(self):
        self.save([self.mark(self.maria, "present")], subject=self.english.pk)
        self.save([self.mark(self.maria, "late")], subject=self.english.pk, period=2)
        self.save([self.mark(self.maria, "absent")], subject=self.english.pk, date=(TODAY - timedelta(days=1)).isoformat())
        self.assertEqual(Attendance.objects.filter(student=self.maria, subject=self.english).count(), 3)

    def test_only_the_marked_students_are_saved(self):
        self.save([self.mark(self.maria, "present")], subject=self.english.pk)
        self.assertEqual(list(self.rows().values_list("student_id", flat=True)), [self.maria.pk])

    def test_adviser_and_admin_can_save_too(self):
        for user in (self.adviser, self.admin_user):
            self.client.force_login(user)
            self.assertEqual(self.save([self.mark(self.maria, "present")], subject=self.english.pk).status_code, 200)

    def test_what_the_teacher_saves_shows_up_for_the_parent(self):
        self.save([self.mark(self.maria, "late")], subject=self.english.pk, period=3)
        self.login(self.nanay)
        records = self.client.get(f"/api/students/{self.maria.pk}/attendance/").json()
        self.assertIn(("English", 3, "late"), [(r["subject"], r["period"], r["status"]) for r in records])

    def test_the_database_rule_still_stands_underneath(self):
        self.save([self.mark(self.maria, "present")], subject=self.english.pk)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Attendance.objects.create(student=self.maria, subject=self.english, date=TODAY, period=1, status="late")


class RefusedSavesTests(EncodingTestCase):
    """Anything wrong means nothing at all is saved."""

    def setUp(self):
        super().setUp()
        self.login(self.teacher)

    def refused(self, records=None, message="", **changes):
        before = Attendance.objects.count()
        r = self.save(records if records is not None else [self.mark(self.maria, "present")],
                      subject=self.english.pk, **changes)
        self.assertEqual(r.status_code, 400, r.content)
        self.assertIn(message, r.json()["detail"])
        self.assertEqual(Attendance.objects.count(), before)

    def test_unknown_status(self):
        self.refused([self.mark(self.maria, "sleeping")], "status")

    def test_no_students(self):
        self.refused([], "records")

    def test_same_student_twice(self):
        self.refused([self.mark(self.maria, "present"), self.mark(self.maria, "absent")], "more than once")

    def test_student_from_another_class_refuses_the_whole_save(self):
        self.refused([self.mark(self.maria, "present"), self.mark(self.ana, "present")], "not in this class")

    def test_student_that_does_not_exist(self):
        self.refused([{"student": 99999, "status": "present"}], "not in this class")

    def test_future_date(self):
        self.refused(message="future", date=(TODAY + timedelta(days=5)).isoformat())

    def test_period_out_of_range(self):
        self.refused(message="period", period=0)
        self.refused(message="period", period=MAX_PERIOD + 1)

    def test_bad_date(self):
        self.refused(message="date", date="tomorrow")

    def test_unknown_subject_is_404_and_saves_nothing(self):
        before = Attendance.objects.count()
        self.assertEqual(self.save([self.mark(self.maria, "present")], subject=99999).status_code, 404)
        self.assertEqual(Attendance.objects.count(), before)


class CsrfTests(EncodingTestCase):
    def test_saving_needs_the_csrf_token(self):
        strict = Client(enforce_csrf_checks=True)
        strict.force_login(self.teacher)
        r = self.save([self.mark(self.maria, "present")], client=strict, subject=self.english.pk)
        self.assertEqual(r.status_code, 403)
        self.assertFalse(self.rows().exists())


class EncodeMethodTests(EncodingTestCase):
    """The model method on its own, without the web layer."""

    def test_returns_how_many_were_saved(self):
        roster = Student.objects.in_class(7, "Rizal")
        saved = Attendance.objects.encode(roster, self.english.pk, TODAY, 1,
                                          {self.maria.pk: "present", self.jose.pk: "absent"})
        self.assertEqual(saved, 2)

    def test_rules_are_enforced_without_the_web_layer(self):
        roster = Student.objects.in_class(7, "Rizal")
        with self.assertRaisesMessage(ValueError, "not in this class"):
            Attendance.objects.encode(roster, self.english.pk, TODAY, 1, {self.ana.pk: "present"})
        with self.assertRaisesMessage(ValueError, "future"):
            Attendance.objects.encode(roster, self.english.pk, TODAY + timedelta(days=9), 1, {self.maria.pk: "present"})
        with self.assertRaisesMessage(ValueError, "Mark at least one"):
            Attendance.objects.encode(roster, self.english.pk, TODAY, 1, {})
        self.assertFalse(self.rows().exists())


class AdminRoleHelperTests(TestCase):
    def test_superuser_counts_as_admin(self):
        boss = User.objects.create_superuser("boss", password="pw12345!")
        self.assertTrue(can_encode_attendance(boss))

"""MODEL: Attendance. Per-subject, per-period records, one row per student, subject, date, and period."""
from datetime import timedelta

from django.core.validators import MinValueValidator
from django.db import models, transaction
from django.utils import timezone

from gabay.models.student import Student
from gabay.models.subject import Subject


MAX_PERIOD = 12  # the highest class period a teacher can record


class AttendanceManager(models.Manager):
    def for_student(self, student):
        """All attendance records of one student, newest first, with the subject loaded."""
        return self.filter(student=student).select_related("subject")

    def recent_for_student(self, student, limit=30):
        """The newest ``limit`` records of one student."""
        return self.for_student(student)[:limit]

    def count_absent_on(self, students, day):
        """How many of ``students`` were marked absent on ``day``."""
        return self.filter(student__in=students, date=day, status=Attendance.Status.ABSENT).count()

    def statuses_for(self, students, subject_id, day, period):
        """``{student_id: status}`` already recorded for ``students`` in one subject, date and period."""
        rows = self.filter(student__in=students, subject_id=subject_id, date=day, period=period)
        return dict(rows.values_list("student_id", "status"))

    def encode(self, roster, subject_id, day, period, statuses):
        """Record one class period: ``statuses`` is ``{student_id: status}``. Returns how many were saved.

        Saving a period that is already recorded updates it. The database rule (one row per student,
        subject, date and period) is what decides this, so two teachers saving at once cannot create
        duplicates. ``roster`` is the students the teacher may record for (their class); anyone outside it
        is refused. Nothing is saved unless everything is valid. Raises ``ValueError`` with a message
        the teacher can read.
        """
        if not statuses:
            raise ValueError("Mark at least one student.")
        if not 1 <= period <= MAX_PERIOD:
            raise ValueError(f"Period must be from 1 to {MAX_PERIOD}.")
        if day > timezone.localdate() + timedelta(days=1):  # one day of leeway for time zones
            raise ValueError("Attendance cannot be recorded for a future date.")
        if not Subject.objects.filter(pk=subject_id).exists():
            raise ValueError("That subject does not exist.")
        valid = set(Attendance.Status.values)
        if any(status not in valid for status in statuses.values()):
            raise ValueError("Status must be present, absent, late or excused.")
        in_class = set(roster.filter(pk__in=list(statuses)).values_list("pk", flat=True))
        if in_class != set(statuses):
            raise ValueError("Some students are not in this class.")

        rows = [
            Attendance(student_id=student_id, subject_id=subject_id, date=day, period=period, status=status)
            for student_id, status in statuses.items()
        ]
        with transaction.atomic():
            self.bulk_create(
                rows, update_conflicts=True,
                unique_fields=["student", "subject", "date", "period"], update_fields=["status"],
            )
        return len(rows)


class Attendance(models.Model):
    """Per-subject, per-period attendance. One row per student, subject, date, and period."""

    class Status(models.TextChoices):
        PRESENT = "present", "Present"
        ABSENT = "absent", "Absent"
        LATE = "late", "Late"
        EXCUSED = "excused", "Excused"

    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name="attendance_records")
    subject = models.ForeignKey(Subject, on_delete=models.PROTECT, related_name="attendance_records")
    date = models.DateField()
    period = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)], help_text="Class period, starting at 1")
    status = models.CharField(max_length=10, choices=Status.choices)

    objects = AttendanceManager()

    class Meta:
        ordering = ["-date", "period"]
        verbose_name_plural = "attendance records"
        constraints = [
            # Database-level rule: no duplicate record for the same student, subject, date, and period.
            models.UniqueConstraint(
                fields=["student", "subject", "date", "period"],
                name="unique_attendance_per_period",
            )
        ]

    def __str__(self):
        return f"{self.student} {self.subject} {self.date} P{self.period}: {self.status}"

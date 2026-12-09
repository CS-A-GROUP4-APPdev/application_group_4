"""VIEW for the Attendance controller: how attendance is shown as JSON, and the shape of what teachers send."""
from rest_framework import serializers

from gabay.models import Attendance
from gabay.models.attendance import MAX_PERIOD


class AttendanceSerializer(serializers.ModelSerializer):
    subject = serializers.CharField(source="subject.name")

    class Meta:
        model = Attendance
        fields = ["id", "subject", "date", "period", "status"]


# ---------------------------------------------------------------- what a teacher sends
# These only check the SHAPE of the request (right types, valid status words). The rules about
# students, subjects and dates are checked by the model (Attendance.objects.encode).
class AttendanceEntrySerializer(serializers.Serializer):
    student = serializers.IntegerField(min_value=1)
    status = serializers.ChoiceField(choices=Attendance.Status.choices)


class SheetQuerySerializer(serializers.Serializer):
    """Which class period is on screen: the class, the subject, the date and the period."""

    grade_level = serializers.IntegerField(min_value=1)
    section = serializers.CharField(max_length=50)
    subject = serializers.IntegerField(min_value=1)
    date = serializers.DateField()
    period = serializers.IntegerField(min_value=1, max_value=MAX_PERIOD)


class SheetSaveSerializer(SheetQuerySerializer):
    records = AttendanceEntrySerializer(many=True, allow_empty=False)

    def validate_records(self, records):
        students = [r["student"] for r in records]
        if len(students) != len(set(students)):
            raise serializers.ValidationError("A student is listed more than once.")
        return records


def first_error(errors):
    """One readable sentence from a serializer's errors, e.g. "date: Date has wrong format."."""
    def walk(node, label):
        if isinstance(node, dict):
            for key, value in node.items():
                key = str(key)
                # "non_field_errors" and list positions say nothing, so keep the field name found so far
                found = walk(value, label if key == "non_field_errors" or key.isdigit() else key)
                if found:
                    return found
        elif isinstance(node, (list, tuple)):
            for value in node:
                found = walk(value, label)
                if found:
                    return found
        elif node:
            return f"{label}: {node}" if label else str(node)
        return None

    return walk(errors, "") or "The request is not valid."


# ---------------------------------------------------------------- what is sent back
def options_payload(classes, subjects):
    """The choices for the screen: classes (grade level, section, student count) and subjects."""
    return {
        "classes": [
            {"grade_level": c["grade_level"], "section": c["section"], "total": c["total"]} for c in classes
        ],
        "subjects": [{"id": s.id, "name": s.name} for s in subjects],
        "max_period": MAX_PERIOD,
        "statuses": [{"value": value, "label": label} for value, label in Attendance.Status.choices],
    }


def sheet_payload(subject, day, period, students, statuses):
    """One class period: every student of the class with the status already recorded (or null)."""
    return {
        "subject": subject.id,
        "date": day.isoformat(),
        "period": period,
        "students": [
            {
                "id": s.id,
                "lrn": s.lrn,
                "name": f"{s.last_name}, {s.first_name}",
                "status": statuses.get(s.id),
            }
            for s in students
        ],
        "recorded": len(statuses),
    }

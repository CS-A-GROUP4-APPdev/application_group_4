"""CONTROLLER: Attendance.

GET /api/students/<id>/attendance/   a student's records (read only, same visibility rule as the portal)
GET /api/attendance/options/         the classes and subjects a teacher can choose from
GET /api/attendance/sheet/           one class period: every student with the status already recorded
PUT /api/attendance/sheet/           save one class period (teacher, adviser, admin)
"""
from django.shortcuts import get_object_or_404
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from gabay.models import Attendance, Student, Subject, can_encode_attendance
from gabay.views import attendance_view
from gabay.views.attendance_view import AttendanceSerializer


class StudentAttendanceApiController(APIView):
    def get(self, request, pk):
        student = get_object_or_404(Student.objects.visible_to(request.user), pk=pk)  # 404 if not allowed
        return Response(AttendanceSerializer(Attendance.objects.for_student(student), many=True).data)


class CanEncodeAttendance(BasePermission):
    """Only teachers, advisers and admins record attendance (the rule itself is in the model)."""

    message = "Only teachers and advisers can record attendance."

    def has_permission(self, request, view):
        return can_encode_attendance(request.user)


class AttendanceOptionsApiController(APIView):
    permission_classes = [IsAuthenticated, CanEncodeAttendance]

    def get(self, request):
        classes = Student.objects.visible_to(request.user).class_groups()
        return Response(attendance_view.options_payload(classes, Subject.objects.in_order()))


class AttendanceSheetApiController(APIView):
    permission_classes = [IsAuthenticated, CanEncodeAttendance]

    def get(self, request):
        query = attendance_view.SheetQuerySerializer(data=request.query_params)
        if not query.is_valid():
            return Response({"detail": attendance_view.first_error(query.errors)}, status=400)
        return Response(self._sheet(request, query.validated_data))

    def put(self, request):
        body = attendance_view.SheetSaveSerializer(data=request.data)
        if not body.is_valid():
            return Response({"detail": attendance_view.first_error(body.errors)}, status=400)
        data = body.validated_data

        roster = Student.objects.visible_to(request.user).in_class(data["grade_level"], data["section"])
        subject = get_object_or_404(Subject, pk=data["subject"])
        try:
            saved = Attendance.objects.encode(
                roster, subject.pk, data["date"], data["period"],
                {r["student"]: r["status"] for r in data["records"]},
            )
        except ValueError as problem:  # the model explains what was wrong
            return Response({"detail": str(problem)}, status=400)
        return Response({**self._sheet(request, data), "saved": saved})

    def _sheet(self, request, data):
        """The period on screen, built from the request's class, subject, date and period."""
        roster = Student.objects.visible_to(request.user).in_class(data["grade_level"], data["section"])
        subject = get_object_or_404(Subject, pk=data["subject"])
        statuses = Attendance.objects.statuses_for(roster, subject.pk, data["date"], data["period"])
        return attendance_view.sheet_payload(subject, data["date"], data["period"], roster, statuses)

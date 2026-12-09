"""MODEL: Subject."""
from django.db import models


class SubjectManager(models.Manager):
    def in_order(self):
        """Every subject, A to Z (for dropdown lists)."""
        return self.order_by("name")


class Subject(models.Model):
    name = models.CharField(max_length=100, unique=True)
    code = models.CharField(max_length=20, blank=True)

    objects = SubjectManager()

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

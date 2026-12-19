import uuid
from django.conf import settings
from django.db import models
from django.db.models.functions import Lower


class Workspace(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=120)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='owned_workspaces',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return self.name


class CustomRole(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(
        Workspace,
        on_delete=models.CASCADE,
        related_name='custom_roles',
    )
    name = models.CharField(max_length=80)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']
        constraints = [
            models.UniqueConstraint(
                Lower('name'),
                'workspace',
                name='unique_custom_role_per_workspace_ci',
            )
        ]

    def __str__(self):
        return f'{self.name} ({self.workspace.name})'


class WorkspaceMembership(models.Model):
    ACCESS_ADMIN = 'ADMIN'
    ACCESS_MEMBER = 'MEMBER'
    ACCESS_CHOICES = [
        (ACCESS_ADMIN, 'Workspace Administrator'),
        (ACCESS_MEMBER, 'Team Member'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(
        Workspace,
        on_delete=models.CASCADE,
        related_name='memberships',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='workspace_memberships',
    )
    name = models.CharField(max_length=120)
    email = models.EmailField(blank=True, default='')
    access_role = models.CharField(
        max_length=16,
        choices=ACCESS_CHOICES,
        default=ACCESS_MEMBER,
    )
    responsibility_role = models.ForeignKey(
        CustomRole,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='members',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']

    @property
    def is_admin(self):
        return self.access_role == self.ACCESS_ADMIN

    def __str__(self):
        return f'{self.name} [{self.access_role}]'


class Meeting(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(
        Workspace,
        on_delete=models.CASCADE,
        related_name='meetings',
    )
    title = models.CharField(max_length=200)
    meeting_date = models.DateField()
    notes = models.TextField(blank=True, default='')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_meetings',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-meeting_date', '-created_at']

    def __str__(self):
        return f'{self.title} ({self.meeting_date})'


class Task(models.Model):
    STATUS_TODO = 'To Do'
    STATUS_IN_PROGRESS = 'In Progress'
    STATUS_COMPLETED = 'Completed'
    STATUS_CHOICES = [
        (STATUS_TODO, 'To Do'),
        (STATUS_IN_PROGRESS, 'In Progress'),
        (STATUS_COMPLETED, 'Completed'),
    ]

    METHOD_RULE_BASED = 'rule_based'
    METHOD_LLM = 'llm'
    METHOD_MANUAL = 'manual'
    EXTRACTION_METHOD_CHOICES = [
        (METHOD_RULE_BASED, 'Rule-Based'),
        (METHOD_LLM, 'LLM Fallback'),
        (METHOD_MANUAL, 'Manual'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(
        Workspace,
        on_delete=models.CASCADE,
        related_name='tasks',
    )
    meeting = models.ForeignKey(
        Meeting,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='tasks',
    )
    title = models.CharField(max_length=300)
    description = models.TextField(blank=True, default='')
    owner = models.ForeignKey(
        WorkspaceMembership,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_tasks',
    )
    deadline = models.DateField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_TODO,
    )
    extraction_method = models.CharField(
        max_length=20,
        choices=EXTRACTION_METHOD_CHOICES,
        default=METHOD_RULE_BASED,
    )
    source_text = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title

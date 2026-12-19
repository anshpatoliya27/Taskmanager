from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import CustomRole, Meeting, Task, Workspace, WorkspaceMembership

User = get_user_model()


class CustomRoleSerializer(serializers.ModelSerializer):
    member_count = serializers.SerializerMethodField()

    class Meta:
        model = CustomRole
        fields = ['id', 'name', 'member_count', 'created_at']
        read_only_fields = ['id', 'member_count', 'created_at']

    def get_member_count(self, obj):
        return obj.members.count()


class WorkspaceMembershipSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()
    responsibility_role_id = serializers.UUIDField(
        source='responsibility_role.id',
        read_only=True,
        allow_null=True,
    )
    role_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, required=False, allow_blank=True, min_length=6)
    has_login = serializers.SerializerMethodField()

    class Meta:
        model = WorkspaceMembership
        fields = [
            'id',
            'name',
            'email',
            'access_role',
            'role',
            'responsibility_role_id',
            'role_name',
            'password',
            'has_login',
            'created_at',
        ]
        read_only_fields = ['id', 'role', 'responsibility_role_id', 'has_login', 'created_at']

    def get_role(self, obj):
        return obj.responsibility_role.name if obj.responsibility_role else ''

    def get_has_login(self, obj):
        return bool(obj.user_id)


class MeetingSerializer(serializers.ModelSerializer):
    task_count = serializers.SerializerMethodField()
    completed_count = serializers.SerializerMethodField()

    class Meta:
        model = Meeting
        fields = [
            'id',
            'title',
            'meeting_date',
            'notes',
            'task_count',
            'completed_count',
            'created_at',
        ]
        read_only_fields = ['id', 'task_count', 'completed_count', 'created_at']

    def get_task_count(self, obj):
        return obj.tasks.count()

    def get_completed_count(self, obj):
        return obj.tasks.filter(status=Task.STATUS_COMPLETED).count()


class TaskSerializer(serializers.ModelSerializer):
    owner_id = serializers.UUIDField(
        source='owner.id', read_only=True, allow_null=True
    )
    owner_name = serializers.SerializerMethodField()
    owner_role = serializers.SerializerMethodField()
    meeting_id = serializers.UUIDField(
        source='meeting.id', read_only=True, allow_null=True
    )
    meeting_title = serializers.SerializerMethodField()

    # Write fields
    owner = serializers.PrimaryKeyRelatedField(
        queryset=WorkspaceMembership.objects.all(),
        required=False,
        allow_null=True,
    )
    meeting = serializers.PrimaryKeyRelatedField(
        queryset=Meeting.objects.all(),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = Task
        fields = [
            'id',
            'meeting',
            'meeting_id',
            'meeting_title',
            'title',
            'description',
            'owner',
            'owner_id',
            'owner_name',
            'owner_role',
            'deadline',
            'status',
            'extraction_method',
            'source_text',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_owner_name(self, obj):
        return obj.owner.name if obj.owner else None

    def get_owner_role(self, obj):
        if obj.owner and obj.owner.responsibility_role:
            return obj.owner.responsibility_role.name
        return ''

    def get_meeting_title(self, obj):
        return obj.meeting.title if obj.meeting else 'Manual Task'

    def validate_owner(self, value):
        workspace = self.context.get('workspace')
        if value and workspace and value.workspace_id != workspace.id:
            raise serializers.ValidationError('Selected owner does not belong to this workspace.')
        return value

    def validate_meeting(self, value):
        workspace = self.context.get('workspace')
        if value and workspace and value.workspace_id != workspace.id:
            raise serializers.ValidationError('Selected meeting does not belong to this workspace.')
        return value


class WorkspaceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Workspace
        fields = ['id', 'name', 'created_at']

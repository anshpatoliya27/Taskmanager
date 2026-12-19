import datetime
from django.contrib.auth import authenticate, get_user_model
from django.db import connection, transaction
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import CustomRole, Meeting, Task, Workspace, WorkspaceMembership
from .permissions import IsWorkspaceAdmin, IsWorkspaceMember, get_active_membership
from .services.date_parser import parse_iso_date
from .services.llm_extraction_service import (
    LlmExtractionError,
    LlmNotConfiguredError,
    extract_tasks_with_llm,
    get_llm_config,
)
from .services.rule_extraction_service import extract_structured_tasks

User = get_user_model()

DEFAULT_ROLE_NAMES = [
    'Developer',
    'Designer',
    'Product Manager',
    'QA Engineer',
    'Marketing Manager',
]


def _serialize_auth_payload(user, membership, token):
    return {
        'token': token.key,
        'user': {
            'id': user.id,
            'username': user.username,
            'email': user.email,
        },
        'workspace': {
            'id': str(membership.workspace.id),
            'name': membership.workspace.name,
        },
        'membership': {
            'id': str(membership.id),
            'name': membership.name,
            'access_role': membership.access_role,
            'responsibility_role': (
                membership.responsibility_role.name
                if membership.responsibility_role
                else ''
            ),
        },
    }


def _get_or_create_role(workspace, role_name):
    cleaned = (role_name or '').strip()
    if not cleaned:
        return None
    existing = CustomRole.objects.filter(
        workspace=workspace, name__iexact=cleaned
    ).first()
    if existing:
        return existing
    return CustomRole.objects.create(workspace=workspace, name=cleaned)


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    engine = connection.settings_dict.get('ENGINE', '')
    db_connected = False
    try:
        connection.ensure_connection()
        db_connected = True
    except Exception:
        db_connected = False

    payload = {
        'status': 'ok' if db_connected else 'degraded',
        'database': 'postgresql' if 'postgresql' in engine else 'sqlite',
        'db_connected': db_connected,
        'llm_configured': bool(get_llm_config()),
    }
    return Response(
        payload,
        status=status.HTTP_200_OK if db_connected else status.HTTP_503_SERVICE_UNAVAILABLE,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def register_view(request):
    username = (request.data.get('username') or '').strip()
    email = (request.data.get('email') or '').strip()
    password = request.data.get('password') or ''
    workspace_name = (request.data.get('workspace_name') or 'MeetFlow Workspace').strip()
    display_name = (request.data.get('name') or username).strip()

    if not username or len(password) < 6:
        return Response(
            {'detail': 'Username and a password of at least 6 characters are required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if User.objects.filter(username__iexact=username).exists():
        return Response(
            {'detail': 'That username is already taken.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        user = User.objects.create_user(
            username=username, email=email, password=password
        )
        workspace = Workspace.objects.create(name=workspace_name, created_by=user)
        for role_name in DEFAULT_ROLE_NAMES:
            CustomRole.objects.create(workspace=workspace, name=role_name)

        dev_role = CustomRole.objects.filter(
            workspace=workspace, name='Product Manager'
        ).first()
        membership = WorkspaceMembership.objects.create(
            workspace=workspace,
            user=user,
            name=display_name or username,
            email=email,
            access_role=WorkspaceMembership.ACCESS_ADMIN,
            responsibility_role=dev_role,
        )
        token, _ = Token.objects.get_or_create(user=user)

    return Response(
        _serialize_auth_payload(user, membership, token),
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    username = (request.data.get('username') or '').strip()
    password = request.data.get('password') or ''
    user = authenticate(request, username=username, password=password)
    if not user:
        return Response(
            {'detail': 'Invalid username or password.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )
    membership = get_active_membership(user)
    if not membership:
        return Response(
            {'detail': 'User does not belong to any workspace.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    token, _ = Token.objects.get_or_create(user=user)
    return Response(_serialize_auth_payload(user, membership, token))


@api_view(['POST'])
@permission_classes([AllowAny])
def demo_login_view(request):
    """
    Signs into a seeded demo workspace as Admin ('demo_admin') or Member ('demo_member')
    for instant evaluation.
    """
    role_choice = (request.data.get('role') or 'ADMIN').upper()
    with transaction.atomic():
        admin_user, created_admin = User.objects.get_or_create(
            username='demo_admin',
            defaults={'email': 'admin@meetflow.io'},
        )
        if created_admin or not admin_user.has_usable_password():
            admin_user.set_password('meetflow-demo-pass')
            admin_user.save()

        workspace = Workspace.objects.filter(created_by=admin_user).first()
        if not workspace:
            workspace = Workspace.objects.create(
                name='MeetFlow Demo Workspace', created_by=admin_user
            )
            roles = {
                name: CustomRole.objects.create(workspace=workspace, name=name)
                for name in DEFAULT_ROLE_NAMES + ['Backend Developer']
            }
            WorkspaceMembership.objects.create(
                workspace=workspace,
                user=admin_user,
                name='Meera',
                email='meera@meetflow.io',
                access_role=WorkspaceMembership.ACCESS_ADMIN,
                responsibility_role=roles['Product Manager'],
            )
            ansh = WorkspaceMembership.objects.create(
                workspace=workspace,
                name='Ansh',
                email='ansh@meetflow.io',
                access_role=WorkspaceMembership.ACCESS_MEMBER,
                responsibility_role=roles['Backend Developer'],
            )
            priya_user, cp = User.objects.get_or_create(
                username='demo_member',
                defaults={'email': 'priya@meetflow.io'},
            )
            if cp or not priya_user.has_usable_password():
                priya_user.set_password('meetflow-demo-pass')
                priya_user.save()
            priya = WorkspaceMembership.objects.create(
                workspace=workspace,
                user=priya_user,
                name='Priya',
                email='priya@meetflow.io',
                access_role=WorkspaceMembership.ACCESS_MEMBER,
                responsibility_role=roles['QA Engineer'],
            )
            rahul = WorkspaceMembership.objects.create(
                workspace=workspace,
                name='Rahul',
                email='rahul@meetflow.io',
                access_role=WorkspaceMembership.ACCESS_MEMBER,
                responsibility_role=roles['Designer'],
            )

            today = datetime.date.today()
            mtg = Meeting.objects.create(
                workspace=workspace,
                title='Q4 Release Readiness Sync',
                meeting_date=today - datetime.timedelta(days=2),
                notes=(
                    '- Ansh will complete the dashboard by December 22.\n'
                    '- Priya needs to test the API by Friday.\n'
                    '- Assign the landing page design to Rahul by 25 December.'
                ),
                created_by=admin_user,
            )
            Task.objects.create(
                workspace=workspace,
                meeting=mtg,
                title='Complete the dashboard',
                description='Ansh will complete the dashboard by December 22.',
                owner=ansh,
                deadline=today - datetime.timedelta(days=1),
                status=Task.STATUS_IN_PROGRESS,
                extraction_method=Task.METHOD_RULE_BASED,
                source_text='Ansh will complete the dashboard by December 22.',
            )
            Task.objects.create(
                workspace=workspace,
                meeting=mtg,
                title='Test the API',
                description='Priya needs to test the API by Friday.',
                owner=priya,
                deadline=today + datetime.timedelta(days=3),
                status=Task.STATUS_TODO,
                extraction_method=Task.METHOD_RULE_BASED,
                source_text='Priya needs to test the API by Friday.',
            )
            Task.objects.create(
                workspace=workspace,
                meeting=mtg,
                title='Landing page design',
                description='Assign the landing page design to Rahul by 25 December.',
                owner=rahul,
                deadline=datetime.date(2026, 12, 25),
                status=Task.STATUS_COMPLETED,
                extraction_method=Task.METHOD_RULE_BASED,
                source_text='Assign the landing page design to Rahul by 25 December.',
            )

        if role_choice == 'MEMBER':
            target_user = User.objects.filter(username='demo_member').first() or admin_user
        else:
            target_user = admin_user

        membership = get_active_membership(target_user, workspace.id)
        token, _ = Token.objects.get_or_create(user=target_user)

    return Response(_serialize_auth_payload(target_user, membership, token))


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    Token.objects.filter(user=request.user).delete()
    return Response({'detail': 'Logged out.'})


@api_view(['GET'])
@permission_classes([IsWorkspaceMember])
def me_view(request):
    token, _ = Token.objects.get_or_create(user=request.user)
    return Response(_serialize_auth_payload(request.user, request.membership, token))


@api_view(['GET', 'POST'])
@permission_classes([IsWorkspaceMember])
def roles_list_create(request):
    from .serializers import CustomRoleSerializer

    workspace = request.workspace
    if request.method == 'GET':
        roles = CustomRole.objects.filter(workspace=workspace)
        return Response(CustomRoleSerializer(roles, many=True).data)

    if not request.membership.is_admin:
        return Response(
            {'detail': 'Only workspace administrators can create roles.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    name = (request.data.get('name') or '').strip()
    if not name:
        return Response({'detail': 'Role name is required.'}, status=status.HTTP_400_BAD_REQUEST)
    if CustomRole.objects.filter(workspace=workspace, name__iexact=name).exists():
        return Response(
            {'detail': f'Role "{name}" already exists.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    role = CustomRole.objects.create(workspace=workspace, name=name)
    return Response(CustomRoleSerializer(role).data, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsWorkspaceAdmin])
def role_delete(request, role_id):
    role = CustomRole.objects.filter(id=role_id, workspace=request.workspace).first()
    if not role:
        return Response({'detail': 'Role not found.'}, status=status.HTTP_404_NOT_FOUND)
    role.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET', 'POST'])
@permission_classes([IsWorkspaceMember])
def members_list_create(request):
    from .serializers import WorkspaceMembershipSerializer

    workspace = request.workspace
    if request.method == 'GET':
        members = WorkspaceMembership.objects.select_related(
            'responsibility_role'
        ).filter(workspace=workspace)
        return Response(WorkspaceMembershipSerializer(members, many=True).data)

    if not request.membership.is_admin:
        return Response(
            {'detail': 'Only workspace administrators can add team members.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    name = (request.data.get('name') or '').strip()
    email = (request.data.get('email') or '').strip()
    role_name = (request.data.get('role_name') or request.data.get('role') or '').strip()
    access_role = (request.data.get('access_role') or WorkspaceMembership.ACCESS_MEMBER).upper()
    username = (request.data.get('username') or '').strip()
    password = request.data.get('password') or ''

    if not name:
        return Response({'detail': 'Member name is required.'}, status=status.HTTP_400_BAD_REQUEST)
    if access_role not in (WorkspaceMembership.ACCESS_ADMIN, WorkspaceMembership.ACCESS_MEMBER):
        access_role = WorkspaceMembership.ACCESS_MEMBER

    with transaction.atomic():
        linked_user = None
        if username and password:
            if User.objects.filter(username__iexact=username).exists():
                return Response(
                    {'detail': 'That login username already exists.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            linked_user = User.objects.create_user(
                username=username, email=email, password=password
            )

        resp_role = _get_or_create_role(workspace, role_name)
        member = WorkspaceMembership.objects.create(
            workspace=workspace,
            user=linked_user,
            name=name,
            email=email,
            access_role=access_role,
            responsibility_role=resp_role,
        )

    return Response(
        WorkspaceMembershipSerializer(member).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsWorkspaceAdmin])
def member_detail(request, member_id):
    from .serializers import WorkspaceMembershipSerializer

    member = WorkspaceMembership.objects.filter(
        id=member_id, workspace=request.workspace
    ).first()
    if not member:
        return Response({'detail': 'Team member not found.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'DELETE':
        if member.user_id == request.user.id:
            return Response(
                {'detail': 'You cannot remove your own active admin membership.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        # Task.owner uses on_delete=SET_NULL so existing tasks stay intact as Unassigned
        member.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    name = (request.data.get('name') or member.name).strip()
    if not name:
        return Response({'detail': 'Member name is required.'}, status=status.HTTP_400_BAD_REQUEST)

    member.name = name
    if 'email' in request.data:
        member.email = (request.data.get('email') or '').strip()
    if 'access_role' in request.data:
        next_access = (request.data.get('access_role') or '').upper()
        if next_access in (WorkspaceMembership.ACCESS_ADMIN, WorkspaceMembership.ACCESS_MEMBER):
            member.access_role = next_access
    if 'role_name' in request.data or 'role' in request.data:
        role_val = request.data.get('role_name')
        if role_val is None:
            role_val = request.data.get('role')
        member.responsibility_role = _get_or_create_role(request.workspace, role_val)

    member.save()
    return Response(WorkspaceMembershipSerializer(member).data)


@api_view(['GET', 'POST'])
@permission_classes([IsWorkspaceMember])
def meetings_list_create(request):
    from .serializers import MeetingSerializer

    workspace = request.workspace
    if request.method == 'GET':
        meetings = Meeting.objects.filter(workspace=workspace)
        return Response(MeetingSerializer(meetings, many=True).data)

    if not request.membership.is_admin:
        return Response(
            {'detail': 'Only workspace administrators can create meetings.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    title = (request.data.get('title') or '').strip()
    meeting_date = parse_iso_date(request.data.get('meeting_date')) or datetime.date.today()
    notes = request.data.get('notes') or ''
    if not title:
        return Response({'detail': 'Meeting title is required.'}, status=status.HTTP_400_BAD_REQUEST)

    meeting = Meeting.objects.create(
        workspace=workspace,
        title=title,
        meeting_date=meeting_date,
        notes=notes,
        created_by=request.user,
    )
    return Response(MeetingSerializer(meeting).data, status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
@permission_classes([IsWorkspaceAdmin])
def meeting_detail(request, meeting_id):
    meeting = Meeting.objects.filter(id=meeting_id, workspace=request.workspace).first()
    if not meeting:
        return Response({'detail': 'Meeting not found.'}, status=status.HTTP_404_NOT_FOUND)
    meeting.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
@permission_classes([IsWorkspaceAdmin])
def extract_structured_view(request):
    notes = request.data.get('notes') or ''
    meeting_date = (
        parse_iso_date(request.data.get('meeting_date')) or datetime.date.today()
    ).isoformat()

    if not str(notes).strip():
        return Response(
            {'detail': 'Meeting notes are required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    members = WorkspaceMembership.objects.select_related('responsibility_role').filter(
        workspace=request.workspace
    )
    roles = CustomRole.objects.filter(workspace=request.workspace)
    result = extract_structured_tasks(notes, meeting_date, members, roles)
    return Response(result)


@api_view(['POST'])
@permission_classes([IsWorkspaceAdmin])
def extract_ai_view(request):
    notes = request.data.get('notes') or ''
    meeting_date = (
        parse_iso_date(request.data.get('meeting_date')) or datetime.date.today()
    ).isoformat()

    if not str(notes).strip():
        return Response(
            {'detail': 'Meeting notes are required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    members = WorkspaceMembership.objects.select_related('responsibility_role').filter(
        workspace=request.workspace
    )
    roles = CustomRole.objects.filter(workspace=request.workspace)

    try:
        result = extract_tasks_with_llm(notes, meeting_date, members, roles)
        return Response(result)
    except LlmNotConfiguredError as exc:
        return Response(
            {'detail': str(exc), 'code': 'llm_not_configured'},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    except LlmExtractionError as exc:
        return Response(
            {'detail': str(exc), 'code': 'llm_extraction_failed'},
            status=status.HTTP_502_BAD_GATEWAY,
        )


@api_view(['POST'])
@permission_classes([IsWorkspaceAdmin])
def confirm_tasks_view(request):
    from .serializers import MeetingSerializer, TaskSerializer

    workspace = request.workspace
    title = (request.data.get('title') or '').strip()
    meeting_date = parse_iso_date(request.data.get('meeting_date')) or datetime.date.today()
    notes = request.data.get('notes') or ''
    existing_meeting_id = request.data.get('meeting_id')
    draft_tasks = request.data.get('tasks') or []

    if not title:
        return Response({'detail': 'Meeting title is required.'}, status=status.HTTP_400_BAD_REQUEST)
    if not isinstance(draft_tasks, list):
        return Response({'detail': 'Tasks must be a list.'}, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        meeting = None
        if existing_meeting_id:
            meeting = Meeting.objects.filter(
                id=existing_meeting_id, workspace=workspace
            ).first()
        if not meeting:
            meeting = Meeting.objects.filter(
                workspace=workspace,
                title__iexact=title,
                meeting_date=meeting_date,
                notes=notes.strip(),
            ).first()
        if meeting:
            meeting.title = title
            meeting.meeting_date = meeting_date
            meeting.notes = notes
            meeting.save()
        else:
            meeting = Meeting.objects.create(
                workspace=workspace,
                title=title,
                meeting_date=meeting_date,
                notes=notes,
                created_by=request.user,
            )

        existing_signatures = {
            ' '.join(t.title.strip().lower().split())
            for t in Task.objects.filter(workspace=workspace, meeting=meeting)
        }
        member_ids = {
            str(mid)
            for mid in WorkspaceMembership.objects.filter(workspace=workspace).values_list(
                'id', flat=True
            )
        }

        created_tasks = []
        skipped_count = 0
        for item in draft_tasks:
            if not isinstance(item, dict):
                continue
            task_title = (item.get('title') or '').strip()
            if not task_title:
                continue
            sig = ' '.join(task_title.lower().split())
            if sig in existing_signatures:
                skipped_count += 1
                continue
            existing_signatures.add(sig)

            raw_owner_id = str(item.get('owner_id')) if item.get('owner_id') else None
            owner_id = raw_owner_id if raw_owner_id in member_ids else None
            deadline = parse_iso_date(item.get('deadline'))
            method = item.get('extraction_method')
            if method not in (Task.METHOD_RULE_BASED, Task.METHOD_LLM, Task.METHOD_MANUAL):
                method = Task.METHOD_RULE_BASED
            task_status = item.get('status')
            if task_status not in (
                Task.STATUS_TODO,
                Task.STATUS_IN_PROGRESS,
                Task.STATUS_COMPLETED,
            ):
                task_status = Task.STATUS_TODO

            created_tasks.append(
                Task.objects.create(
                    workspace=workspace,
                    meeting=meeting,
                    title=task_title[:300],
                    description=(item.get('description') or '').strip(),
                    owner_id=owner_id,
                    deadline=deadline,
                    status=task_status,
                    extraction_method=method,
                    source_text=(item.get('source_text') or '').strip(),
                )
            )

    return Response(
        {
            'meeting': MeetingSerializer(meeting).data,
            'tasks': TaskSerializer(created_tasks, many=True).data,
            'added_count': len(created_tasks),
            'skipped_count': skipped_count,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET', 'POST'])
@permission_classes([IsWorkspaceMember])
def tasks_list_create(request):
    from .serializers import TaskSerializer

    workspace = request.workspace
    if request.method == 'GET':
        qs = Task.objects.select_related(
            'owner', 'owner__responsibility_role', 'meeting'
        ).filter(workspace=workspace)
        if not request.membership.is_admin:
            qs = qs.filter(owner=request.membership)
        return Response(TaskSerializer(qs, many=True).data)

    if not request.membership.is_admin:
        return Response(
            {'detail': 'Only workspace administrators can create tasks.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    payload = request.data.copy()
    if 'owner_id' in payload and 'owner' not in payload:
        payload['owner'] = payload.get('owner_id')
    if 'meeting_id' in payload and 'meeting' not in payload:
        payload['meeting'] = payload.get('meeting_id')
    if 'extraction_method' not in payload:
        payload['extraction_method'] = Task.METHOD_MANUAL

    serializer = TaskSerializer(data=payload, context={'workspace': workspace})
    serializer.is_valid(raise_exception=True)
    task = serializer.save(workspace=workspace)
    return Response(TaskSerializer(task).data, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsWorkspaceAdmin])
def task_detail(request, task_id):
    from .serializers import TaskSerializer

    task = Task.objects.filter(id=task_id, workspace=request.workspace).first()
    if not task:
        return Response({'detail': 'Task not found.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'DELETE':
        task.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    payload = request.data.copy()
    if 'owner_id' in payload and 'owner' not in payload:
        payload['owner'] = payload.get('owner_id')
    if 'meeting_id' in payload and 'meeting' not in payload:
        payload['meeting'] = payload.get('meeting_id')

    serializer = TaskSerializer(
        task, data=payload, partial=True, context={'workspace': request.workspace}
    )
    serializer.is_valid(raise_exception=True)
    updated = serializer.save()
    return Response(TaskSerializer(updated).data)


@api_view(['PATCH'])
@permission_classes([IsWorkspaceMember])
def task_status_update(request, task_id):
    from .serializers import TaskSerializer

    task = Task.objects.filter(id=task_id, workspace=request.workspace).first()
    if not task:
        return Response({'detail': 'Task not found.'}, status=status.HTTP_404_NOT_FOUND)

    if not request.membership.is_admin and task.owner_id != request.membership.id:
        return Response(
            {'detail': 'You can only update the status of tasks assigned to you.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    next_status = request.data.get('status')
    if next_status not in (
        Task.STATUS_TODO,
        Task.STATUS_IN_PROGRESS,
        Task.STATUS_COMPLETED,
    ):
        return Response(
            {'detail': 'Invalid task status.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    task.status = next_status
    task.save(update_fields=['status', 'updated_at'])
    return Response(TaskSerializer(task).data)


@api_view(['GET'])
@permission_classes([IsWorkspaceMember])
def dashboard_stats(request):
    qs = Task.objects.filter(workspace=request.workspace)
    if not request.membership.is_admin:
        qs = qs.filter(owner=request.membership)

    today = datetime.date.today()
    total = qs.count()
    todo = qs.filter(status=Task.STATUS_TODO).count()
    in_progress = qs.filter(status=Task.STATUS_IN_PROGRESS).count()
    completed = qs.filter(status=Task.STATUS_COMPLETED).count()
    overdue = qs.filter(deadline__lt=today).exclude(status=Task.STATUS_COMPLETED).count()

    return Response(
        {
            'total': total,
            'todo': todo,
            'in_progress': in_progress,
            'completed': completed,
            'overdue': overdue,
        }
    )

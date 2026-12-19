from rest_framework.permissions import BasePermission
from .models import WorkspaceMembership


def get_active_membership(user, workspace_id=None):
    if not user or not user.is_authenticated:
        return None
    qs = WorkspaceMembership.objects.select_related(
        'workspace', 'responsibility_role'
    ).filter(user=user)
    if workspace_id:
        return qs.filter(workspace_id=workspace_id).first()
    return qs.order_by('created_at').first()


class IsWorkspaceMember(BasePermission):
    message = 'You must belong to an active workspace to access this resource.'

    def has_permission(self, request, view):
        workspace_id = request.headers.get('X-Workspace-ID')
        membership = get_active_membership(request.user, workspace_id)
        if not membership:
            return False
        request.membership = membership
        request.workspace = membership.workspace
        return True


class IsWorkspaceAdmin(BasePermission):
    message = 'Administrator permission is required for this action.'

    def has_permission(self, request, view):
        workspace_id = request.headers.get('X-Workspace-ID')
        membership = get_active_membership(request.user, workspace_id)
        if not membership:
            return False
        request.membership = membership
        request.workspace = membership.workspace
        return membership.is_admin

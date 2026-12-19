from django.urls import path
from . import views

urlpatterns = [
    path('health/', views.health_check, name='health-check'),
    path('auth/register/', views.register_view, name='auth-register'),
    path('auth/login/', views.login_view, name='auth-login'),
    path('auth/demo-login/', views.demo_login_view, name='auth-demo-login'),
    path('auth/logout/', views.logout_view, name='auth-logout'),
    path('auth/me/', views.me_view, name='auth-me'),
    path('roles/', views.roles_list_create, name='roles-list-create'),
    path('roles/<uuid:role_id>/', views.role_delete, name='role-delete'),
    path('members/', views.members_list_create, name='members-list-create'),
    path('members/<uuid:member_id>/', views.member_detail, name='member-detail'),
    path('meetings/', views.meetings_list_create, name='meetings-list-create'),
    path('meetings/<uuid:meeting_id>/', views.meeting_detail, name='meeting-detail'),
    path('meetings/extract-structured/', views.extract_structured_view, name='extract-structured'),
    path('meetings/extract-ai/', views.extract_ai_view, name='extract-ai'),
    path('meetings/confirm-tasks/', views.confirm_tasks_view, name='confirm-tasks'),
    path('tasks/', views.tasks_list_create, name='tasks-list-create'),
    path('tasks/<uuid:task_id>/', views.task_detail, name='task-detail'),
    path('tasks/<uuid:task_id>/status/', views.task_status_update, name='task-status-update'),
    path('dashboard/stats/', views.dashboard_stats, name='dashboard-stats'),
]

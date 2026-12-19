import os
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .models import CustomRole, Meeting, Task, Workspace, WorkspaceMembership
from .services.llm_extraction_service import validate_and_normalize_llm_items

User = get_user_model()


class MeetFlowBackendTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_user(
            username='admin1', email='admin@test.io', password='password123'
        )
        self.member_user = User.objects.create_user(
            username='member1', email='member@test.io', password='password123'
        )
        self.other_user = User.objects.create_user(
            username='other1', email='other@test.io', password='password123'
        )

        self.workspace = Workspace.objects.create(name='Alpha Team', created_by=self.admin_user)
        self.other_ws = Workspace.objects.create(name='Beta Team', created_by=self.other_user)

        self.role_backend = CustomRole.objects.create(workspace=self.workspace, name='Backend Developer')
        self.role_qa = CustomRole.objects.create(workspace=self.workspace, name='QA Engineer')
        self.role_dev = CustomRole.objects.create(workspace=self.workspace, name='Developer')

        self.admin_member = WorkspaceMembership.objects.create(
            workspace=self.workspace,
            user=self.admin_user,
            name='Ansh',
            email='ansh@test.io',
            access_role=WorkspaceMembership.ACCESS_ADMIN,
            responsibility_role=self.role_backend,
        )
        self.priya = WorkspaceMembership.objects.create(
            workspace=self.workspace,
            user=self.member_user,
            name='Priya',
            email='priya@test.io',
            access_role=WorkspaceMembership.ACCESS_MEMBER,
            responsibility_role=self.role_qa,
        )
        self.dev1 = WorkspaceMembership.objects.create(
            workspace=self.workspace,
            name='DevOne',
            access_role=WorkspaceMembership.ACCESS_MEMBER,
            responsibility_role=self.role_dev,
        )
        self.dev2 = WorkspaceMembership.objects.create(
            workspace=self.workspace,
            name='DevTwo',
            access_role=WorkspaceMembership.ACCESS_MEMBER,
            responsibility_role=self.role_dev,
        )

        self.other_member = WorkspaceMembership.objects.create(
            workspace=self.other_ws,
            user=self.other_user,
            name='Outsider',
            access_role=WorkspaceMembership.ACCESS_ADMIN,
        )

    def test_structured_extraction_supports_all_formats_and_shared_assignment(self):
        self.client.force_authenticate(user=self.admin_user)
        notes = "\n".join([
            "Task: Complete dashboard",
            "Owner: Ansh",
            "Deadline: 2026-12-22",
            "",
            "Priya | Verify checkout | 2026-12-23",
            "- Backend Developer will integrate the API by December 24.",
            "- QA Engineer will test the application by Friday.",
            "- Developer will refactor cache by next Monday.",
            "- Update footer links ASAP.",
        ])
        resp = self.client.post(
            '/api/meetings/extract-structured/',
            {'notes': notes, 'meeting_date': '2026-12-19'},
            format='json',
        )
        self.assertEqual(resp.status_code, 200)
        items = resp.data['items']
        self.assertEqual(len(items), 6)

        # Block format -> Ansh
        self.assertEqual(items[0]['title'], 'Complete dashboard')
        self.assertEqual(items[0]['owner_id'], str(self.admin_member.id))
        self.assertEqual(items[0]['deadline'], '2026-12-22')
        self.assertEqual(items[0]['extraction_method'], 'rule_based')

        # Pipe format -> Priya
        self.assertEqual(items[1]['title'], 'Verify checkout')
        self.assertEqual(items[1]['owner_id'], str(self.priya.id))
        self.assertEqual(items[1]['deadline'], '2026-12-23')

        # Unique role Backend Developer -> Ansh
        self.assertEqual(items[2]['owner_id'], str(self.admin_member.id))
        self.assertEqual(items[2]['owner_match_reason'], 'unique_role')
        self.assertEqual(items[2]['deadline'], '2026-12-24')

        # Unique role QA Engineer -> Priya, Friday from Sat 2026-12-19 = 2026-12-25
        self.assertEqual(items[3]['owner_id'], str(self.priya.id))
        self.assertEqual(items[3]['deadline'], '2026-12-25')

        # Ambiguous role Developer (2 members) -> Unassigned with candidates
        self.assertIsNone(items[4]['owner_id'])
        self.assertEqual(items[4]['owner_match_reason'], 'ambiguous_role')
        self.assertEqual(len(items[4]['ambiguous_candidates']), 2)
        self.assertEqual(items[4]['deadline'], '2026-12-21')

        # Missing owner + vague ASAP -> Unassigned, None
        self.assertIsNone(items[5]['owner_id'])
        self.assertIsNone(items[5]['deadline'])

    def test_llm_returns_honest_503_when_unconfigured_and_validates_with_shared_engine(self):
        self.client.force_authenticate(user=self.admin_user)
        with patch.dict(os.environ, {'LLM_API_KEY': '', 'OPENAI_API_KEY': '', 'GEMINI_API_KEY': ''}, clear=False):
            resp = self.client.post(
                '/api/meetings/extract-ai/',
                {'notes': 'We chatted about Q4 goals.', 'meeting_date': '2026-12-19'},
                format='json',
            )
        self.assertEqual(resp.status_code, 503)
        self.assertEqual(resp.data['code'], 'llm_not_configured')

        # Shared assignment validation on parsed LLM items
        members = list(WorkspaceMembership.objects.select_related('responsibility_role').filter(workspace=self.workspace))
        roles = list(CustomRole.objects.filter(workspace=self.workspace))
        validated = validate_and_normalize_llm_items(
            [
                {
                    'title': 'Review billing webhooks',
                    'description': 'Check webhook retries',
                    'owner_name': None,
                    'owner_role': 'QA Engineer',
                    'deadline': 'tomorrow',
                    'source_text': 'Have QA check billing webhooks tomorrow.',
                }
            ],
            '2026-12-19',
            members,
            roles,
        )
        self.assertEqual(len(validated), 1)
        self.assertEqual(validated[0]['owner_id'], str(self.priya.id))
        self.assertEqual(validated[0]['deadline'], '2026-12-20')
        self.assertEqual(validated[0]['extraction_method'], 'llm')

    def test_confirm_tasks_atomic_deduplication_and_rbac_isolation(self):
        self.client.force_authenticate(user=self.admin_user)
        payload = {
            'title': 'Sprint Sync',
            'meeting_date': '2026-12-19',
            'notes': 'Task: Complete dashboard\nOwner: Ansh\nDeadline: 2026-12-22',
            'tasks': [
                {
                    'title': 'Complete dashboard',
                    'description': 'Build metrics',
                    'owner_id': str(self.admin_member.id),
                    'deadline': '2026-12-22',
                    'extraction_method': 'rule_based',
                    'source_text': 'Task: Complete dashboard',
                },
                {
                    'title': 'Verify API tests',
                    'description': 'Run integration tests',
                    'owner_id': str(self.priya.id),
                    'deadline': '2026-12-25',
                    'extraction_method': 'rule_based',
                    'source_text': 'QA Engineer will test',
                },
            ],
        }
        r1 = self.client.post('/api/meetings/confirm-tasks/', payload, format='json')
        self.assertEqual(r1.status_code, 201)
        self.assertEqual(r1.data['added_count'], 2)

        # Re-confirming skips duplicates
        r2 = self.client.post('/api/meetings/confirm-tasks/', payload, format='json')
        self.assertEqual(r2.status_code, 201)
        self.assertEqual(r2.data['added_count'], 0)
        self.assertEqual(r2.data['skipped_count'], 2)

        # Member sees ONLY their assigned task and cannot create roles or edit others' tasks
        self.client.force_authenticate(user=self.member_user)
        member_tasks = self.client.get('/api/tasks/')
        self.assertEqual(member_tasks.status_code, 200)
        self.assertEqual(len(member_tasks.data), 1)
        self.assertEqual(member_tasks.data[0]['title'], 'Verify API tests')

        priya_task_id = member_tasks.data[0]['id']
        status_resp = self.client.patch(
            f'/api/tasks/{priya_task_id}/status/',
            {'status': 'In Progress'},
            format='json',
        )
        self.assertEqual(status_resp.status_code, 200)
        self.assertEqual(status_resp.data['status'], 'In Progress')

        # Member blocked from creating roles or deleting tasks
        self.assertEqual(
            self.client.post('/api/roles/', {'name': 'Hacker'}, format='json').status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(f'/api/tasks/{priya_task_id}/').status_code,
            403,
        )

        # Cross-workspace isolation
        self.client.force_authenticate(user=self.other_user)
        self.assertEqual(len(self.client.get('/api/tasks/').data), 0)
        self.assertEqual(
            self.client.patch(
                f'/api/tasks/{priya_task_id}/status/',
                {'status': 'Completed'},
                format='json',
            ).status_code,
            404,
        )

    def test_auth_demo_login_and_member_deletion_preserves_tasks(self):
        # Register new workspace admin
        reg = self.client.post(
            '/api/auth/register/',
            {
                'username': 'newadmin',
                'email': 'new@test.io',
                'password': 'password123',
                'workspace_name': 'New Co',
                'name': 'Alex',
            },
            format='json',
        )
        self.assertEqual(reg.status_code, 201)
        self.assertIn('token', reg.data)
        self.assertEqual(reg.data['membership']['access_role'], 'ADMIN')

        # Demo admin login + deleting member preserves task as Unassigned
        self.client.force_authenticate(user=self.admin_user)
        t = Task.objects.create(
            workspace=self.workspace,
            title='Keep task after owner removal',
            owner=self.dev1,
            extraction_method=Task.METHOD_MANUAL,
        )
        del_resp = self.client.delete(f'/api/members/{self.dev1.id}/')
        self.assertEqual(del_resp.status_code, 204)
        t.refresh_from_db()
        self.assertIsNone(t.owner_id)

        stats = self.client.get('/api/dashboard/stats/')
        self.assertEqual(stats.status_code, 200)
        self.assertEqual(stats.data['total'], 1)
        self.assertEqual(stats.data['todo'], 1)

        health = self.client.get('/api/health/')
        self.assertEqual(health.status_code, 200)
        self.assertTrue(health.data['db_connected'])


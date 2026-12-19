import re
from .date_parser import resolve_deadline_date


def _member_role_name(member):
    if member.responsibility_role_id and member.responsibility_role:
        return member.responsibility_role.name.strip()
    return ''


def collect_workspace_roles(roles, members):
    role_map = {}
    for role in roles:
        if role.name and role.name.strip():
            role_map[role.name.strip().lower()] = role.name.strip()
    for member in members:
        r_name = _member_role_name(member)
        if r_name and r_name.lower() not in role_map:
            role_map[r_name.lower()] = r_name
    return sorted(role_map.values(), key=len, reverse=True)


def match_member_by_name(raw_name, members):
    if not raw_name or not members:
        return None
    needle = raw_name.strip().lower()
    if not needle:
        return None

    exact = [m for m in members if m.name.strip().lower() == needle]
    if len(exact) == 1:
        return exact[0]

    first_name = [
        m for m in members if m.name.strip().lower().split()[0] == needle
    ]
    if len(first_name) == 1:
        return first_name[0]

    return None


def match_role_against_members(raw_role, role_names, members):
    if not raw_role:
        return None
    needle = re.sub(r'^the\s+', '', raw_role.strip(), flags=re.IGNORECASE).lower()
    matched_role = next((r for r in role_names if r.lower() == needle), None)
    if not matched_role:
        return None

    candidates = [
        m for m in members if _member_role_name(m).lower() == matched_role.lower()
    ]
    if len(candidates) == 1:
        return {
            'role_name': matched_role,
            'owner': candidates[0],
            'owner_match_reason': 'unique_role',
            'ambiguous_candidates': [],
        }
    if len(candidates) > 1:
        return {
            'role_name': matched_role,
            'owner': None,
            'owner_match_reason': 'ambiguous_role',
            'ambiguous_candidates': [
                {
                    'id': str(c.id),
                    'name': c.name,
                    'role': _member_role_name(c),
                }
                for c in candidates
            ],
        }
    return {
        'role_name': matched_role,
        'owner': None,
        'owner_match_reason': 'unassigned',
        'ambiguous_candidates': [],
    }


def resolve_assignee(owner_name=None, owner_role=None, members=None, roles=None):
    """
    Shared assignment priority:
    1. Match explicitly mentioned team member names.
    2. Match explicitly mentioned roles against registered team members.
    3. If exactly 1 member matches role -> assign that member.
    4. If multiple members match -> require manual selection (Unassigned + candidates).
    5. If no member matches -> mark Unassigned.
    """
    members = list(members or [])
    roles = list(roles or [])
    role_names = collect_workspace_roles(roles, members)

    cleaned_name = (owner_name or '').strip()
    cleaned_name = re.sub(r'^@', '', cleaned_name)
    cleaned_name = re.sub(r'^the\s+', '', cleaned_name, flags=re.IGNORECASE).strip()

    cleaned_role = (owner_role or '').strip()
    cleaned_role = re.sub(r'^the\s+', '', cleaned_role, flags=re.IGNORECASE).strip()

    if cleaned_name and not re.match(r'^(unassigned|none|tbd|n/a)$', cleaned_name, re.IGNORECASE):
        member_match = match_member_by_name(cleaned_name, members)
        if member_match:
            return {
                'owner_id': str(member_match.id),
                'owner_name': member_match.name,
                'mentioned_name': member_match.name,
                'mentioned_role': _member_role_name(member_match) or (cleaned_role or None),
                'owner_match_reason': 'explicit_name',
                'ambiguous_candidates': [],
            }

        # Maybe the owner token is actually a role name (e.g. "Owner: Backend Developer")
        role_from_name = match_role_against_members(cleaned_name, role_names, members)
        if role_from_name:
            owner = role_from_name['owner']
            return {
                'owner_id': str(owner.id) if owner else None,
                'owner_name': owner.name if owner else None,
                'mentioned_name': None,
                'mentioned_role': role_from_name['role_name'],
                'owner_match_reason': role_from_name['owner_match_reason'],
                'ambiguous_candidates': role_from_name['ambiguous_candidates'],
            }

    if cleaned_role:
        role_match = match_role_against_members(cleaned_role, role_names, members)
        if role_match:
            owner = role_match['owner']
            return {
                'owner_id': str(owner.id) if owner else None,
                'owner_name': owner.name if owner else None,
                'mentioned_name': cleaned_name or None,
                'mentioned_role': role_match['role_name'],
                'owner_match_reason': role_match['owner_match_reason'],
                'ambiguous_candidates': role_match['ambiguous_candidates'],
            }

    return {
        'owner_id': None,
        'owner_name': None,
        'mentioned_name': cleaned_name or None,
        'mentioned_role': cleaned_role or None,
        'owner_match_reason': 'unassigned',
        'ambiguous_candidates': [],
    }


def normalize_extracted_item(
    *,
    title,
    description='',
    owner_name=None,
    owner_role=None,
    raw_deadline=None,
    meeting_date=None,
    source_text='',
    extraction_method='rule_based',
    members=None,
    roles=None,
):
    clean_title = (title or '').strip()
    clean_title = re.sub(r'^[-:•*\s]+', '', clean_title)
    clean_title = re.sub(r'[.,;:]+$', '', clean_title).strip()
    if not clean_title:
        return None
    clean_title = clean_title[0].upper() + clean_title[1:]

    assignee = resolve_assignee(
        owner_name=owner_name,
        owner_role=owner_role,
        members=members,
        roles=roles,
    )
    resolved_deadline = resolve_deadline_date(raw_deadline, meeting_date)

    return {
        'title': clean_title[:300],
        'description': (description or source_text or clean_title).strip(),
        'owner_id': assignee['owner_id'],
        'owner_name': assignee['owner_name'],
        'mentioned_name': assignee['mentioned_name'],
        'mentioned_role': assignee['mentioned_role'],
        'owner_match_reason': assignee['owner_match_reason'],
        'ambiguous_candidates': assignee['ambiguous_candidates'],
        'deadline': resolved_deadline,
        'deadline_text': (raw_deadline or '').strip() or None,
        'status': 'To Do',
        'extraction_method': extraction_method,
        'source_text': (source_text or '').strip(),
    }

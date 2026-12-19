import re
from .assignment_service import (
    collect_workspace_roles,
    match_member_by_name,
    match_role_against_members,
    normalize_extracted_item,
)
from .date_parser import VAGUE_DEADLINE_RE, resolve_deadline_date

NON_ACTION_HEADER_RE = re.compile(
    r'^(agenda|attendees|participants|present|date|time|location|meeting\s*notes?|notes?|summary|overview|topics?|background|context|recap|minutes)\s*:',
    re.IGNORECASE,
)

DISCUSSION_ONLY_RE = re.compile(
    r'^(we|the team|everyone|all|they|stakeholders?|management)\s+(discussed|talked about|reviewed|agreed|noted|mentioned|chatted|brainstormed|explored|debated|considered|looked at|shared|acknowledged)\b',
    re.IGNORECASE,
)

PAST_NARRATIVE_RE = re.compile(
    r'^(last week|yesterday|earlier|previously|in the last sprint)\s+(we|the team|they)\b',
    re.IGNORECASE,
)

ACTION_VERBS = {
    'add', 'align', 'analyze', 'audit', 'build', 'check', 'clean', 'cleanup',
    'complete', 'configure', 'confirm', 'coordinate', 'create', 'debug',
    'deliver', 'deploy', 'design', 'document', 'draft', 'edit', 'email',
    'enable', 'ensure', 'evaluate', 'export', 'finalize', 'finish', 'fix',
    'follow', 'followup', 'generate', 'implement', 'improve', 'integrate',
    'investigate', 'launch', 'migrate', 'monitor', 'notify', 'optimize',
    'organize', 'patch', 'plan', 'prepare', 'present', 'publish', 'refactor',
    'release', 'remove', 'research', 'resolve', 'review', 'run', 'schedule',
    'send', 'set', 'setup', 'share', 'ship', 'submit', 'sync', 'test', 'track',
    'update', 'upgrade', 'upload', 'validate', 'verify', 'write',
}

DATE_EXPRESSION_RE = re.compile(
    r'\b(?:by|due(?:\s+on)?|before|until|on)\s+((?:\d{4}[-/]\d{1,2}[-/]\d{1,2})|(?:\d{1,2}[-/]\d{1,2}[-/]\d{4})|(?:(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?)|(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:,?\s*\d{4})?)|(?:today|tomorrow|tmrw|day after tomorrow|next week|end of (?:this )?week|eow|eod|end of day)|(?:in\s+\d+\s+(?:days?|weeks?))|(?:(?:this|next)\s+)?(?:monday|mon|tuesday|tue|tues|wednesday|wed|thursday|thu|thur|thurs|friday|fri|saturday|sat|sunday|sun)|(?:asap|soon|tbd|later))\b[.!?]*$',
    re.IGNORECASE,
)

STANDALONE_TRAILING_REL_DATE_RE = re.compile(
    r'\b(today|tomorrow|tmrw|day after tomorrow|next week|end of (?:this )?week|eow|eod|end of day|asap)\b[.!?]*$',
    re.IGNORECASE,
)

BLOCK_KV_RE = re.compile(
    r'^(task|action(?:\s+item)?|todo|title|owner|assignee|assigned\s+to|role|deadline|due(?:\s+date)?)\s*:\s*(.+)$',
    re.IGNORECASE,
)


def _strip_list_marker(line):
    cleaned = re.sub(r'\*\*([^*]+)\*\*', r'\1', line)
    cleaned = re.sub(r'__([^_]+)__', r'\1', cleaned)
    checkbox = re.match(r'^\s*(?:[-*•]\s*)?\[\s*[xX ]?\s*\]\s+(.*)$', cleaned)
    if checkbox:
        return checkbox.group(1).strip(), True
    bullet = re.match(r'^\s*(?:[-*•]+|\d+[.)])\s+(.*)$', cleaned)
    if bullet:
        return bullet.group(1).strip(), False
    return cleaned.strip(), False


def _extract_trailing_deadline(text, meeting_date):
    working = text.strip()
    kv = re.search(
        r'(?:^|[.|;]\s*)(?:deadline|due(?:\s+date)?|by)\s*:\s*([^|;]+?)(?:[.|;]|$)',
        working,
        re.IGNORECASE,
    )
    if kv:
        raw_date = kv.group(1).strip()
        working = (working[: kv.start()] + ' ' + working[kv.end() :]).strip()
        return working, raw_date

    dm = DATE_EXPRESSION_RE.search(working)
    if dm:
        raw_date = dm.group(1).strip()
        if resolve_deadline_date(raw_date, meeting_date) or VAGUE_DEADLINE_RE.match(raw_date):
            return working[: dm.start()].strip(), raw_date

    sm = STANDALONE_TRAILING_REL_DATE_RE.search(working)
    if sm:
        raw_date = sm.group(1).strip()
        if resolve_deadline_date(raw_date, meeting_date) or VAGUE_DEADLINE_RE.match(raw_date):
            return working[: sm.start()].strip(), raw_date

    return working, None


def _group_multiline_blocks(lines):
    """
    Groups multi-line structured Task/Owner/Role/Deadline blocks into single units,
    e.g.:
      Task: Complete dashboard
      Owner: Ansh
      Deadline: 2026-12-22
    Returns list of (raw_segment, is_multiline_block) tuples.
    """
    segments = []
    current_block = []

    def flush_block():
        if current_block:
            segments.append((' | '.join(current_block), True))
            current_block.clear()

    for raw_line in lines:
        trimmed = raw_line.strip()
        if not trimmed:
            flush_block()
            continue

        stripped, _ = _strip_list_marker(trimmed)
        kv = BLOCK_KV_RE.match(stripped)
        if kv and '|' not in stripped:
            key = kv.group(1).lower()
            is_task_start = key in ('task', 'action', 'action item', 'todo', 'title')
            if is_task_start and current_block:
                flush_block()
            current_block.append(stripped)
            continue

        flush_block()
        if '|' in trimmed or re.search(r'\b(?:deadline|due)\s*:', trimmed, re.IGNORECASE):
            segments.append((trimmed, False))
        else:
            num = re.match(r'^(\d+[.)]\s+)(.+)$', trimmed)
            body = num.group(2) if num else trimmed
            sentences = [
                s.strip()
                for s in re.split(r'(?<=[.!?])\s+(?=[A-Z@•\-*\d])', body)
                if s.strip()
            ]
            if len(sentences) > 1:
                if num:
                    segments.append((f'{num.group(1)}{sentences[0]}', False))
                    for s in sentences[1:]:
                        segments.append((s, False))
                else:
                    for s in sentences:
                        segments.append((s, False))
            else:
                segments.append((trimmed, False))

    flush_block()
    return segments


def _parse_pipe_row(text, meeting_date, members, role_names):
    parts = [p.strip() for p in re.split(r'\s*[|;]\s*', text) if p.strip()]
    if len(parts) < 2 and not re.search(r'\b(task|action|todo)\s*:', text, re.IGNORECASE):
        return None

    # First check key-value pipe format: Task: X | Owner: Y | Deadline: Z
    kv_hits = [BLOCK_KV_RE.match(p) for p in parts]
    if any(kv_hits):
        task_text = ''
        owner_name = None
        owner_role = None
        raw_deadline = None
        has_task_key = False
        for p, kv in zip(parts, kv_hits):
            if not kv:
                if not task_text:
                    task_text = p
                continue
            key = kv.group(1).lower()
            val = re.sub(r'[.]+$', '', kv.group(2).strip())
            if key in ('task', 'action', 'action item', 'todo', 'title'):
                task_text = val
                has_task_key = True
            elif key in ('owner', 'assignee', 'assigned to'):
                owner_name = val
            elif key == 'role':
                owner_role = val
            elif key in ('deadline', 'due', 'due date'):
                raw_deadline = val

        if not (has_task_key or len(parts) >= 2) or not task_text:
            return None
        if not raw_deadline:
            task_text, raw_deadline = _extract_trailing_deadline(task_text, meeting_date)
        return normalize_extracted_item(
            title=task_text,
            owner_name=owner_name,
            owner_role=owner_role,
            raw_deadline=raw_deadline,
            meeting_date=meeting_date,
            source_text=text,
            extraction_method='rule_based',
            members=members,
            roles=None,  # passed from caller via wrapper
        )

    # Positional pipe format: "Ansh | Complete dashboard | 2026-12-22" or "Complete dashboard | Ansh | 2026-12-22"
    if '|' in text and len(parts) >= 2:
        # Ignore markdown table header separator rows like --- | ---
        if all(re.match(r'^[-:]+$', p) for p in parts):
            return None
        if re.match(r'^(owner|assignee|name|member)$', parts[0], re.IGNORECASE) and re.match(
            r'^(task|action|title)$', parts[1], re.IGNORECASE
        ):
            return None

        col0 = parts[0]
        col1 = parts[1]
        col2 = parts[2] if len(parts) > 2 else None

        col0_is_assignee = bool(
            match_member_by_name(col0, members)
            or match_role_against_members(col0, role_names, members)
            or (len(col0.split()) <= 2 and len(col1.split()) >= 2 and col0[0].isupper())
        )
        if col0_is_assignee:
            return {
                'title': col1,
                'owner_name': col0,
                'owner_role': None,
                'raw_deadline': col2,
                'source_text': text,
            }
        return {
            'title': col0,
            'owner_name': col1,
            'owner_role': None,
            'raw_deadline': col2,
            'source_text': text,
        }

    return None


def _parse_body_for_assignee(text, members, role_names):
    at_match = re.match(
        r'^@([A-Za-z][A-Za-z0-9._-]{1,30})\s+(?:will\s+|needs?\s+to\s+|should\s+|must\s+|to\s+)?(.+)$',
        text,
        re.IGNORECASE,
    )
    if at_match:
        return True, at_match.group(2), at_match.group(1), None

    modal_match = re.match(
        r'^((?:the\s+)?[A-Za-z][A-Za-z\s.&-]{1,35}?)\s+(?:will|needs?\s+to|should|must|has\s+to|is\s+responsible\s+for|is\s+going\s+to)\s+(.+)$',
        text,
        re.IGNORECASE,
    )
    if modal_match:
        token = modal_match.group(1).strip()
        lower = re.sub(r'^the\s+', '', token, flags=re.IGNORECASE).lower()
        pronouns = {
            'we', 'i', 'you', 'they', 'it', 'this', 'that', 'these', 'those',
            'there', 'everyone', 'someone', 'team', 'the team', 'system', 'app', 'page',
        }
        if lower not in pronouns:
            is_known_member = bool(match_member_by_name(lower, members))
            is_known_role = any(r.lower() == lower for r in role_names)
            looks_like_name = bool(re.match(r'^[A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?$', token))
            if is_known_member or is_known_role or looks_like_name:
                return True, modal_match.group(2), None if is_known_role else token, token if is_known_role else None

    to_match = re.match(
        r'^((?:the\s+)?[A-Za-z][A-Za-z\s.&-]{1,35}?)\s+to\s+([a-z].+)$',
        text,
        re.IGNORECASE,
    )
    if to_match:
        token = to_match.group(1).strip()
        if match_member_by_name(token, members) or match_role_against_members(token, role_names, members):
            return True, to_match.group(2), token, None

    have_match = re.match(
        r'^have\s+([A-Za-z][A-Za-z\s.&-]{1,30}?)\s+([a-z].+)$',
        text,
        re.IGNORECASE,
    )
    if have_match:
        token = have_match.group(1).strip()
        if match_member_by_name(token, members) or match_role_against_members(token, role_names, members):
            return True, have_match.group(2), token, None

    return False, text, None, None


def extract_structured_tasks(notes, meeting_date, members, roles):
    if not notes or not isinstance(notes, str) or not notes.strip():
        return {
            'items': [],
            'skipped_count': 0,
            'extraction_method': 'rule_based',
            'suggestion': 'Enter structured meeting notes to extract action items.',
        }

    role_names = collect_workspace_roles(roles, members)
    segments = _group_multiline_blocks(notes.splitlines())
    items = []
    skipped_count = 0

    for segment, is_block in segments:
        stripped, is_explicit_marker = _strip_list_marker(segment)
        if not stripped or len(stripped) < 4:
            skipped_count += 1
            continue

        if not is_block and (
            re.match(r'^#{1,6}\s+', stripped)
            or NON_ACTION_HEADER_RE.match(stripped)
            or DISCUSSION_ONLY_RE.match(stripped)
            or PAST_NARRATIVE_RE.match(stripped)
        ):
            skipped_count += 1
            continue

        # 1. Pipe / multi-line structured block
        if '|' in stripped or re.match(r'^(task|action(?:\s+item)?|todo)\s*:', stripped, re.IGNORECASE):
            pipe_parsed = _parse_pipe_row(stripped, meeting_date, members, role_names)
            if isinstance(pipe_parsed, dict) and 'extraction_method' in pipe_parsed:
                # Re-normalize with workspace roles
                normalized = normalize_extracted_item(
                    title=pipe_parsed['title'],
                    owner_name=pipe_parsed['mentioned_name'],
                    owner_role=pipe_parsed['mentioned_role'],
                    raw_deadline=pipe_parsed['deadline_text'],
                    meeting_date=meeting_date,
                    source_text=segment,
                    extraction_method='rule_based',
                    members=members,
                    roles=roles,
                )
                if normalized:
                    items.append(normalized)
                    continue
            elif isinstance(pipe_parsed, dict):
                normalized = normalize_extracted_item(
                    title=pipe_parsed['title'],
                    owner_name=pipe_parsed.get('owner_name'),
                    owner_role=pipe_parsed.get('owner_role'),
                    raw_deadline=pipe_parsed.get('raw_deadline'),
                    meeting_date=meeting_date,
                    source_text=segment,
                    extraction_method='rule_based',
                    members=members,
                    roles=roles,
                )
                if normalized:
                    items.append(normalized)
                    continue

        without_deadline, raw_deadline = _extract_trailing_deadline(stripped, meeting_date)

        # 2. Colon prefix: "Developer: Complete API integration" or "Action: ..."
        colon_match = re.match(r'^([A-Za-z][A-Za-z\s.&/-]{1,40}):\s+(.+)$', without_deadline)
        if colon_match:
            prefix = colon_match.group(1).strip()
            body = colon_match.group(2).strip()
            if re.match(r'^(action|action item|todo|task)$', prefix, re.IGNORECASE):
                _, task_text, o_name, o_role = _parse_body_for_assignee(body, members, role_names)
                normalized = normalize_extracted_item(
                    title=task_text,
                    owner_name=o_name,
                    owner_role=o_role,
                    raw_deadline=raw_deadline,
                    meeting_date=meeting_date,
                    source_text=segment,
                    extraction_method='rule_based',
                    members=members,
                    roles=roles,
                )
                if normalized:
                    items.append(normalized)
                    continue
            elif match_member_by_name(prefix, members) or match_role_against_members(prefix, role_names, members):
                normalized = normalize_extracted_item(
                    title=body,
                    owner_name=prefix,
                    raw_deadline=raw_deadline,
                    meeting_date=meeting_date,
                    source_text=segment,
                    extraction_method='rule_based',
                    members=members,
                    roles=roles,
                )
                if normalized:
                    items.append(normalized)
                    continue

        # 3. "Assign <task> to <person/role>"
        assign_match = re.match(
            r'^assign\s+(.+?)\s+to\s+(@?[A-Za-z][A-Za-z\s.-]{1,40})$',
            without_deadline,
            re.IGNORECASE,
        )
        if assign_match:
            raw_task = re.sub(r'^the\s+', '', assign_match.group(1).strip(), flags=re.IGNORECASE)
            normalized = normalize_extracted_item(
                title=raw_task,
                owner_name=assign_match.group(2).strip(),
                raw_deadline=raw_deadline,
                meeting_date=meeting_date,
                source_text=segment,
                extraction_method='rule_based',
                members=members,
                roles=roles,
            )
            if normalized:
                items.append(normalized)
                continue

        # 4. "<Name or Role> will/needs to/should/must <action>"
        matched, task_text, o_name, o_role = _parse_body_for_assignee(
            without_deadline, members, role_names
        )
        if matched:
            normalized = normalize_extracted_item(
                title=task_text,
                owner_name=o_name,
                owner_role=o_role,
                raw_deadline=raw_deadline,
                meeting_date=meeting_date,
                source_text=segment,
                extraction_method='rule_based',
                members=members,
                roles=roles,
            )
            if normalized:
                items.append(normalized)
                continue

        # 5. Imperative verb or explicit checkbox
        first_word = re.sub(r'[^a-z]', '', without_deadline.split()[0].lower())
        if is_explicit_marker or first_word in ACTION_VERBS:
            normalized = normalize_extracted_item(
                title=without_deadline,
                raw_deadline=raw_deadline,
                meeting_date=meeting_date,
                source_text=segment,
                extraction_method='rule_based',
                members=members,
                roles=roles,
            )
            if normalized:
                items.append(normalized)
                continue

        skipped_count += 1

    suggestion = None
    if len(items) == 0:
        suggestion = (
            'No structured action items matched the rule-based parser. '
            'You can format notes using the structured template or click "Analyze with AI" for unstructured discussion notes.'
        )
    elif any(item['owner_id'] is None and item['deadline'] is None for item in items):
        suggestion = (
            'Some extracted tasks are missing owners or deadlines. '
            'Review them below, or try "Analyze with AI" if the notes contain complex prose.'
        )

    return {
        'items': items,
        'skipped_count': skipped_count,
        'extraction_method': 'rule_based',
        'suggestion': suggestion,
    }

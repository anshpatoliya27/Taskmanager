import datetime
import re

MONTH_MAP = {
    'jan': 1, 'january': 1,
    'feb': 2, 'february': 2,
    'mar': 3, 'march': 3,
    'apr': 4, 'april': 4,
    'may': 5,
    'jun': 6, 'june': 6,
    'jul': 7, 'july': 7,
    'aug': 8, 'august': 8,
    'sep': 9, 'sept': 9, 'september': 9,
    'oct': 10, 'october': 10,
    'nov': 11, 'november': 11,
    'dec': 12, 'december': 12,
}

# Python weekday(): Monday=0 ... Sunday=6
WEEKDAY_MAP = {
    'monday': 0, 'mon': 0,
    'tuesday': 1, 'tue': 1, 'tues': 1,
    'wednesday': 2, 'wed': 2,
    'thursday': 3, 'thu': 3, 'thur': 3, 'thurs': 3,
    'friday': 4, 'fri': 4,
    'saturday': 5, 'sat': 5,
    'sunday': 6, 'sun': 6,
}

VAGUE_DEADLINE_RE = re.compile(
    r'^(asap|soon|tbd|later|sometime|next quarter|q[1-4]|when ready|not set|none|n/a)$',
    re.IGNORECASE,
)


def parse_iso_date(value):
    if isinstance(value, datetime.date):
        return value
    if not value or not isinstance(value, str):
        return None
    m = re.match(r'^(\d{4})-(\d{2})-(\d{2})$', value.strip())
    if not m:
        return None
    try:
        return datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    except ValueError:
        return None


def _build_valid_date(year, month, day):
    try:
        return datetime.date(year, month, day).isoformat()
    except ValueError:
        return None


def resolve_deadline_date(raw_text, reference_date=None):
    if not raw_text or not isinstance(raw_text, str):
        return None

    ref = parse_iso_date(reference_date) or datetime.date.today()
    cleaned = re.sub(r'[.,;!?]+$', '', raw_text.strip())
    cleaned = re.sub(r'\b(\d{1,2})(st|nd|rd|th)\b', r'\1', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'\s+', ' ', cleaned).strip()
    lower = cleaned.lower()

    if not lower or VAGUE_DEADLINE_RE.match(lower):
        return None

    # 1. YYYY-MM-DD or YYYY/MM/DD
    m = re.match(r'^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$', cleaned)
    if m:
        return _build_valid_date(int(m.group(1)), int(m.group(2)), int(m.group(3)))

    # 2. DD/MM/YYYY or MM/DD/YYYY
    m = re.match(r'^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$', cleaned)
    if m:
        first, second, year = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if first > 12:
            return _build_valid_date(year, second, first)
        return _build_valid_date(year, first, second)

    # 3. "December 22[, 2026]"
    m = re.match(r'^([a-z]+)\s+(\d{1,2})(?:,?\s*(\d{4}))?$', cleaned, re.IGNORECASE)
    if m and m.group(1).lower() in MONTH_MAP:
        month = MONTH_MAP[m.group(1).lower()]
        day = int(m.group(2))
        year = int(m.group(3)) if m.group(3) else ref.year
        resolved = _build_valid_date(year, month, day)
        if not m.group(3) and resolved:
            cand = parse_iso_date(resolved)
            if cand and (cand - ref).days < -30:
                resolved = _build_valid_date(ref.year + 1, month, day)
        return resolved

    # 4. "25 December[ 2026]"
    m = re.match(r'^(\d{1,2})\s+([a-z]+)(?:,?\s*(\d{4}))?$', cleaned, re.IGNORECASE)
    if m and m.group(2).lower() in MONTH_MAP:
        day = int(m.group(1))
        month = MONTH_MAP[m.group(2).lower()]
        year = int(m.group(3)) if m.group(3) else ref.year
        resolved = _build_valid_date(year, month, day)
        if not m.group(3) and resolved:
            cand = parse_iso_date(resolved)
            if cand and (cand - ref).days < -30:
                resolved = _build_valid_date(ref.year + 1, month, day)
        return resolved

    # 5. Relative phrases
    if lower in ('today', 'eod', 'end of day'):
        return ref.isoformat()
    if lower in ('tomorrow', 'tmrw'):
        return (ref + datetime.timedelta(days=1)).isoformat()
    if lower == 'day after tomorrow':
        return (ref + datetime.timedelta(days=2)).isoformat()
    if lower == 'next week':
        return (ref + datetime.timedelta(days=7)).isoformat()
    if lower in ('end of week', 'eow', 'end of this week'):
        ref_wd = ref.weekday()  # Mon=0 .. Sun=6, Fri=4
        days_to_friday = (4 - ref_wd) if ref_wd <= 4 else (4 - ref_wd + 7)
        if days_to_friday == 0:
            days_to_friday = 7
        return (ref + datetime.timedelta(days=days_to_friday)).isoformat()

    m = re.match(r'^in\s+(\d+)\s+(day|days|week|weeks)$', lower)
    if m:
        amt = int(m.group(1))
        mult = 7 if m.group(2).startswith('week') else 1
        return (ref + datetime.timedelta(days=amt * mult)).isoformat()

    m = re.match(
        r'^(?:(this|next|on)\s+)?(monday|mon|tuesday|tue|tues|wednesday|wed|thursday|thu|thur|thurs|friday|fri|saturday|sat|sunday|sun)$',
        lower,
    )
    if m:
        modifier = (m.group(1) or '').lower()
        target_wd = WEEKDAY_MAP[m.group(2).lower()]
        ref_wd = ref.weekday()
        delta = (target_wd - ref_wd) % 7
        if delta == 0:
            delta = 7
        if modifier == 'next' and 0 <= ref_wd <= 4 and target_wd > ref_wd:
            delta += 7
        return (ref + datetime.timedelta(days=delta)).isoformat()

    return None

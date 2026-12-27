"""Public job boards. Only fixed URLs leave the server, never student input."""
import json
from http.client import HTTPException
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from urllib.request import HTTPRedirectHandler, build_opener
from bs4 import BeautifulSoup
from backend import web

LEVER = {'wayground':'Wayground', 'drivetrain':'Drivetrain', 'weekdayworks':'Weekday',
         'fampay':'FamPay', 'merklescience':'Merkle Science'}
GREENHOUSE = {'towerresearchcapital':'Tower Research Capital', 'rubrik':'Rubrik',
              'mongodb':'MongoDB', 'cloudflare':'Cloudflare', 'hackerrank':'HackerRank',
              'groww':'Groww'}
BOARDS = {**LEVER, **GREENHOUSE}
CITIES = ('bangalore|bengaluru', 'hyderabad', 'gurgaon|gurugram', 'pune', 'chennai',
          'noida', 'delhi', 'mumbai', 'kolkata', 'ahmedabad', 'kochi', 'jaipur')
FIELDS = {
    'cse':r'software|developer|programmer|full[ -]?stack|front[ -]?end|back[ -]?end|data (?:science|engineer|analyst)|machine learning|ai|ml|devops|cybersecurity|sde|swe|computer science',
    'ece':r'electronics|embedded|vlsi|chip|firmware|fpga|hardware|semiconductor|rtl',
    'eee':r'electrical|power systems|electronics',
    'mech':r'mechanical|manufacturing|robotics',
}
INTERN = r'\b(?:interns?|internships?)\b'
_cache = {}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read_board(board):
    if board in LEVER:
        url = f'https://api.lever.co/v0/postings/{LEVER[board] if board=="wayground" else board}?mode=json'
    else:
        url = f'https://boards-api.greenhouse.io/v1/boards/{board}/jobs'
    with build_opener(NoRedirect).open(url, timeout=10) as response:
        raw = response.read(4_000_001)
    if len(raw)>4_000_000:
        raise ValueError('Oversized feed')
    data = json.loads(raw)
    rows = data if board in LEVER else data['jobs']
    if not isinstance(rows,list):
        raise ValueError('Invalid feed')
    return rows


def cached(board):
    expires, result = _cache.get(board,(0,None))
    if expires > time.monotonic():
        return result
    try:
        result = (read_board(board), datetime.now(timezone.utc).isoformat(timespec='minutes'))
    except (OSError, HTTPException, ValueError, KeyError, TypeError):
        result = None
    _cache[board] = (time.monotonic()+(600 if result else 30),result)
    return result


def snippet(text, pattern):
    for line in re.split(r'[\n•]|(?<=\.) ',text):
        if re.search(pattern,line,re.I):
            return web.tidy(line)[:220]
    return ''


def listing(board, row, question, branch, checked):
    lever = board in LEVER
    title = web.tidy(row['text' if lever else 'title'])
    location = row['categories']['location'] if lever else row['location']['name']
    if not re.search(INTERN,title,re.I) or re.search('intern program manager',title,re.I):
        return
    if branch and not re.search(r'\b(?:'+FIELDS[branch]+r')\b',title,re.I):
        return
    city = next((c for c in CITIES if re.search(r'\b('+c+r')\b',question,re.I)),None)
    region = city or 'india|'+'|'.join(CITIES)
    if not re.search(r'\b('+region+r')\b',location,re.I) and (city or row.get('country')!='IN'):
        return
    if re.search(r'\bremote\b',question,re.I) and 'remote' not in (location+' '+str(row.get('workplaceType'))).lower():
        return
    raw = row['hostedUrl' if lever else 'absolute_url']
    if not raw.startswith('https://'):
        return
    url = web.clean(raw)
    if lever and web.site(url)!='jobs.lever.co':
        return
    end = row.get('validThrough') or row.get('applicationDeadline')
    if end and str(end)[:10] < checked[:10]:
        return
    description = row.get('descriptionPlain','')+'\n'+row.get('additionalPlain','')
    for section in row.get('lists',[]):
        description += '\n'+BeautifulSoup(section['content'],'html.parser').get_text('\n')
    eligibility = snippet(description,r'\b(?:currently pursuing|enrolled in|degree in|graduat(?:ing|ion)|bachelor|b\.?tech|final.year|batch of)\b')
    duration = snippet(description,r'\b\d+[- ]months?\b')
    skills = snippet(description,r'\b(?:python|java|javascript|typescript|react|sql|golang|verilog|linux|data structures)\b')
    stipend = snippet(description,r'₹|\binr\b|\bstipend\b')
    deadline = end or snippet(description,r'apply by|application deadline|last date to apply')
    if deadline and re.search(r'\b20\d\d-\d\d-\d\d\b',deadline):
        if re.search(r'\b20\d\d-\d\d-\d\d\b',deadline)[0]<checked[:10]:
            return
    job = dict(company=BOARDS[board],role=title,location=location,eligibility=eligibility,
               duration=duration,skills=skills,stipend=stipend,deadline=deadline,checked=checked,provider='Lever' if lever else 'Greenhouse')
    facts = ' '.join(filter(None,[BOARDS[board],title,location,eligibility,stipend,deadline,duration,skills]))
    return dict(title=BOARDS[board]+' · '+title,url=url,text='Public internship listing. '+facts,job=job)


def search(question, company, branch):
    boards = [company] if company else list(BOARDS)
    matches, failed = {}, 0
    with ThreadPoolExecutor(max_workers=8) as pool:
        for board,result in zip(boards,pool.map(cached,boards)):
            if result is None:
                failed += 1
                continue
            rows,checked = result
            for row in rows:
                try:
                    doc = listing(board,row,question,branch,checked)
                    if doc:
                        key = (board,doc['title'].lower(),doc['job']['location'].lower())
                        matches.setdefault(key,doc)
                except (KeyError,TypeError,AttributeError,ValueError):
                    continue
    return list(matches.values())[:80],len(boards),failed

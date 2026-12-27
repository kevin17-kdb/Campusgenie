"""On-demand placement searches. Never send free-form student queries to search."""
import re
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode, urlsplit, parse_qs, urljoin
from bs4 import BeautifulSoup
from backend import web, openings

COMPANIES = {
    'google': 'www.google.com', 'microsoft':'jobs.careers.microsoft.com',
    'amazon':'www.amazon.jobs', 'tcs':'www.tcs.com','infosys':'www.infosys.com',
    'wipro':'careers.wipro.com','accenture':'www.accenture.com','nvidia':'www.nvidia.com',
    'deloitte':'www.deloitte.com','ibm':'www.ibm.com','adobe':'careers.adobe.com',
}
GOOGLE = 'https://www.google.com/about/careers/applications/jobs/results/'
BRANCHES = {'cse':'computer science','ece':'electronics','eee':'electrical','mech':'mechanical','it':'information technology'}


def links(host, terms):
    search = 'https://html.duckduckgo.com/html/?'+urlencode({'q':f'site:{host} {terms}'})
    _,_,data = web.fetch(search)
    soup = BeautifulSoup(data,'html.parser')
    if not soup.select('.result__a') and not soup.select('.no-results'):
        raise ValueError('Search unavailable')
    urls = []
    for a in soup.select('a.result__a[href]'):
        href = a['href']
        raw = parse_qs(urlsplit(href).query).get('uddg',[href])[0]
        try:
            dest = web.clean(raw)
        except ValueError:
            continue
        if web.site(dest) == host.removeprefix('www.'):
            if host == 'www.google.com' and not dest.startswith(GOOGLE):
                continue
            urls.append(dest)
    return urls[:3]


def google_jobs():
    url = GOOGLE+'?'+urlencode({'q':'Software Engineer Intern','location':'India'})
    _,_,page = web.fetch(url)
    soup = BeautifulSoup(page,'html.parser')
    result = []
    for tag in soup.select('a[href*="jobs/results/"]'):
        dest = urljoin(url,tag['href'])
        if re.match(re.escape(GOOGLE)+r'\d+',dest):
            result.append(dest)
    return list(dict.fromkeys(result))[:3]


def discover(docs, question):
    words = set(re.findall(r'\w+', question.lower()))
    company = next((k for k in COMPANIES if k in words), '')
    branch = next((k for k in BRANCHES if k in words and k!='it'), '')
    if not branch and re.search('computer science|software|swe|sde',question,re.I):
        branch = 'cse'
    board = next((k for k,v in openings.BOARDS.items() if k in words or v.lower() in question.lower()),'')
    company = company or board
    campus = web.site(docs[0]['url'])
    jobs = [(links,(campus, f'{company} {branch} campus placement recruitment notice'))]
    if company in COMPANIES:
        jobs.append((links,(COMPANIES[company], f'{BRANCHES.get(branch,"")} graduate internship India')))
    if company=='google':
        jobs.append((google_jobs,()))
    urls = [d['url'] for d in docs if re.search('placement|career|recruit',d['title'],re.I)][:2]
    failed = 0
    with ThreadPoolExecutor(max_workers=4) as pool:
        boards = None
        if (re.search(openings.INTERN,question,re.I) and (not company or company in openings.BOARDS)
                and not re.search(r'\bon[ -]campus\b|campus only',question,re.I)):
            boards = pool.submit(openings.search,question,company,branch)
        tasks = [pool.submit(fn,*args) for fn,args in jobs]
        for task in tasks:
            try:
                urls.extend(task.result())
            except Exception:
                failed += 1
    try:
        result = web.collect(list(dict.fromkeys(urls))[:8])
        fresh = result['docs']
        failed += len(result['failed'])
    except ValueError:
        fresh = []
    if boards:
        return fresh, company, branch, campus, failed, boards.result()
    return fresh, company, branch, campus, failed

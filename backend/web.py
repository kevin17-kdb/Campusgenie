"""Bounded public HTTPS importer. Never follow a link with an unverified address."""
import http.client
import ipaddress
import re
import socket
import ssl
import time
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from urllib.parse import urlsplit, urljoin, urlunsplit, quote
from bs4 import BeautifulSoup
from pypdf import PdfReader

TOPICS = re.compile(r'admission|academic|exam|syllabus|placement|career|scholar|fee|library|contact|hostel|student|policy|regulation|notice|calendar|transport|health|event|department', re.I)


def clean(url):
    url = url.strip()
    if '://' not in url:
        url = 'https://' + url
    p = urlsplit(url)
    host = (p.hostname or '').encode('idna').decode()
    if (p.scheme != 'https' or p.username is not None or p.port not in (None, 443)
            or not re.fullmatch(r'[a-z0-9.-]+\.[a-z]{2,}', host) or len(url) > 1500
            or '\\' in url or any(ord(c) < 32 for c in url)):
        raise ValueError('Enter a public HTTPS college website or PDF.')
    return urlunsplit(('https', host, quote(p.path or '/', safe="/%:@,;=+-_()"),
                       quote(p.query, safe="=&%+/:,?"), ''))


def site(url):
    return urlsplit(url).hostname.removeprefix('www.')


def public_ip(host):
    addresses = [ipaddress.ip_address(r[4][0]) for r in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)]
    if not addresses or any(not a.is_global or a.is_multicast or a.is_reserved or
                            (a.version == 6 and (a.ipv4_mapped or a.sixtofour or a.teredo))
                            for a in addresses):
        raise ValueError('Only publicly reachable websites are allowed.')
    return str(min(addresses, key=lambda a: a.version))


def fetch(url):
    original = site(url)
    deadline = time.monotonic() + 12
    for _ in range(4):
        p = urlsplit(url)
        ip = public_ip(p.hostname)
        conn = http.client.HTTPSConnection(p.hostname, timeout=6, context=ssl.create_default_context())
        try:
            # Pin the validated IP, preserving TLS hostname checks and SNI.
            with socket.create_connection((ip, 443), timeout=5) as raw:
                conn.sock = ssl.create_default_context().wrap_socket(raw, server_hostname=p.hostname)
                conn.request('GET', p.path + ('?' + p.query if p.query else ''),
                             headers={'User-Agent': 'CampusGenie/1.0 (student-selected document)'})
                res = conn.getresponse()
                if res.status in (301, 302, 303, 307, 308):
                    url = clean(urljoin(url, res.getheader('Location', '')))
                    if site(url) != original:
                        raise ValueError('Use the final website address after redirects.')
                    continue
                mime = res.headers.get_content_type()
                if res.status != 200 or mime not in ('text/html','text/plain','application/pdf','application/xhtml+xml'):
                    raise ValueError('This page did not return public HTML, text or PDF content.')
                buf = bytearray()
                while block := res.read1(65536):
                    buf.extend(block)
                    if len(buf) > 4_000_000 or time.monotonic() > deadline:
                        raise ValueError('Page too large or slow. Try a smaller document.')
                return url, mime, bytes(buf)
        finally:
            conn.close()
    raise ValueError('Too many redirects.')


def tidy(s):
    return ' '.join(s.split())


def parse(url, mime, data):
    links = {}
    if mime == 'application/pdf':
        reader = PdfReader(BytesIO(data))
        title = (reader.metadata and reader.metadata.title) or urlsplit(url).path.split('/')[-1]
        lines = [p.extract_text() for p in reader.pages[:20]]
    else:
        soup = BeautifulSoup(data, 'html.parser')
        title = (soup.title or soup.h1 or soup).get_text(' ', strip=True)[:120]
        for tag in soup.select('script,style,svg,noscript,form,iframe,template'):
            tag.decompose()
        for a in soup.select('a[href]')[:1200]:
            href = a['href'].strip()
            if not href or href.startswith(('#','mailto:', 'tel:', 'javascript:')):
                continue
            try:
                dest = clean(urljoin(url, href))
            except ValueError:
                continue
            if site(dest) != site(url) or dest == url or re.search(r'\.(png|jpe?g|zip|gif|docx?|xlsx?|mp4|css)$',dest,re.I):
                continue
            links[dest] = tidy(a.get_text(' '))[:90] or urlsplit(dest).path
        for tag in soup.select('nav,header,footer'):
            tag.decompose()
        body = soup.find('main') or soup.find('article') or soup
        lines = list(body.stripped_strings)
    text = '\n'.join(dict.fromkeys(tidy(s) for s in lines if tidy(s)))[:24000]
    choices = sorted(links, key=lambda k: -len(TOPICS.findall(links[k]+' '+k)))
    return dict(title=tidy(title)[:120] or site(url), url=url, text=text), [
        dict(url=k,title=links[k][:100]) for k in choices[:60]]


def preview(url):
    doc, links = parse(*fetch(clean(url)))
    first = dict(title=doc['title'],url=doc['url'])
    return dict(name=site(doc['url']), choices=[first]+links)


def collect(urls):
    def read(url):
        try:
            doc, _ = parse(*fetch(clean(url)))
            if len(doc['text']) >= 60:
                return doc
        except Exception:
            pass
    with ThreadPoolExecutor(max_workers=4) as pool:
        docs = list(pool.map(read, urls))
    good = {d['url']:d for d in docs if d}
    if not good:
        raise ValueError('No readable content. Try a public text-based PDF or a page that works without JavaScript.')
    return dict(docs=list(good.values()), failed=[u for u,d in zip(urls,docs) if not d])

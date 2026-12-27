import json
import os
import sys
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.rag import ask
from backend.web import preview, collect

actions = {'/provider':lambda:dict(configured=bool(os.getenv('GROQ_API_KEY','').strip())),'/ask':ask, '/preview':preview, '/collect':collect}


class API(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            size = int(self.headers.get('Content-Length', 0))
            if self.path not in actions or not 0 < size <= 4_000_000:
                raise ValueError('Invalid request.')
            payload = json.loads(self.rfile.read(size))
            result = actions[self.path](**payload)
            status = 200
        except ValueError as err:
            result, status = dict(error=str(err)[:180]), 422
        except Exception as err:
            print(type(err).__name__, file=sys.stderr)
            result, status = dict(error='Unable to read this source. Check its HTTPS address and try again.'), 502
        data = json.dumps(result).encode()
        self.send_response(status)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == '__main__':
    ThreadingHTTPServer((os.getenv('BIND','127.0.0.1'),8100),API).serve_forever()

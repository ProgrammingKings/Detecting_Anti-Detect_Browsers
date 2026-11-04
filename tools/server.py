#!/usr/bin/env python3
import os
import json
import hashlib
import http.server
import socketserver
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DETECTOR_DIR = os.path.join(ROOT, 'detectors')
WEB_DIR = os.path.join(ROOT, 'web')

MODULES = [
    {'key': 'ads_power', 'file': 'ads_power.js', 'fn': 'detect_ads_power'},
    {'key': 'dolphin_anty', 'file': 'dolphin_anty.js', 'fn': 'detect_dolphin_anty'},
    {'key': 'gologin', 'file': 'gologin.js', 'fn': 'detect_gologin'},
    {'key': 'multilogin', 'file': 'multilogin.js', 'fn': 'detect_multilogin'},
    {'key': 'octo', 'file': 'octo.js', 'fn': 'detect_octo'},
    {'key': 'headless', 'file': 'headless.js', 'fn': 'detect_headless'},
]

PAGES = {
    '/': 'index.html',
    '/index.html': 'index.html',
    '/runner.js': 'runner.js',
    '/style.css': 'style.css'
}

def inspect(detector_dir=DETECTOR_DIR):
    files = []
    errors = []
    warnings = []
    for m in MODULES:
        path = os.path.join(detector_dir, m['file'])
        try:
            with open(path, 'r', encoding='utf-8') as f:
                src = f.read()
            lines = len(src.replace('\r\n', '\n').split('\n')) - (1 if src.endswith('\n') else 0)
            sha256 = hashlib.sha256(src.encode('utf-8')).hexdigest()
            placeholder = 'STARTER_PLACEHOLDER' in src
            files.append({
                'key': m['key'],
                'file': m['file'],
                'fn': m['fn'],
                'lines': lines,
                'placeholder': placeholder,
                'sha256': sha256
            })
        except Exception as e:
            errors.append(f"{m['file']}: {str(e)}")
    detector_set_id = hashlib.sha256(json.dumps([[f['file'], f['sha256']] for f in files], separators=(',', ':')).encode('utf-8')).hexdigest()
    return {
        'ok': len(errors) == 0,
        'errors': errors,
        'warnings': warnings,
        'files': files,
        'detector_set_id': detector_set_id,
        'scope': 'Local syntax and contract checks only; not the official ESLint or a compliance certificate.'
    }

class LabHandler(http.server.BaseHTTPRequestHandler):
    def send_data(self, status, content_type, body):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Access-Control-Allow-Origin', '*')
        if isinstance(body, str):
            body_bytes = body.encode('utf-8')
        else:
            body_bytes = body
        self.send_header('Content-Length', str(len(body_bytes)))
        self.end_headers()
        self.wfile.write(body_bytes)

    def do_GET(self):
        try:
            path = urlparse(self.path).path
            if path == '/health':
                return self.send_data(200, 'application/json', '{"ok":true}')
            if path == '/meta.json':
                return self.send_data(200, 'application/json', json.dumps(inspect()))
            for m in MODULES:
                if path == f"/detectors/{m['file']}":
                    file_path = os.path.join(DETECTOR_DIR, m['file'])
                    with open(file_path, 'rb') as f:
                        return self.send_data(200, 'text/javascript; charset=utf-8', f.read())
            if path in PAGES:
                page_file = os.path.join(WEB_DIR, PAGES[path])
                ct = 'text/javascript; charset=utf-8' if path.endswith('.js') else \
                     'text/css; charset=utf-8' if path.endswith('.css') else \
                     'text/html; charset=utf-8'
                with open(page_file, 'rb') as f:
                    return self.send_data(200, ct, f.read())
            return self.send_data(404, 'text/plain', 'Not found')
        except Exception as e:
            return self.send_data(500, 'text/plain', f'Unable to serve lab file: {e}')

    def log_message(self, format, *args):
        pass

class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True

def run():
    host = os.environ.get('LAB_HOST', '0.0.0.0')
    port = int(os.environ.get('LAB_PORT', 80))
    try:
        server = ThreadedHTTPServer((host, port), LabHandler)
    except Exception:
        port = 8765
        server = ThreadedHTTPServer((host, port), LabHandler)

    print(f"Browser research lab running: http://localhost:{port}/ (or http://127.0.0.1:{port}/)")
    print(f"Listening on {host}:{port}...")
    server.serve_forever()

if __name__ == '__main__':
    run()

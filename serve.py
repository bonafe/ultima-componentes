#!/usr/bin/env python3
"""Development server reachable from the local network (standard library only).

Serves a folder, answers HTTP Range requests (iOS Safari needs them for video) and publishes
/__lan.json with the machine's LAN address, so the page can show a QR code for phones.
Hidden files (.env, .git, ...) are never served. Based on the server of the `cafe` project.

    python3 serve.py [port] [--root FOLDER]
"""
import argparse
import json
import os
import re
import socket
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit


def lan_address():
    """IPv4 of the default route. Connecting a UDP socket sends no packet."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(('192.0.2.1', 9))  # documentation-only address (RFC 5737)
            address = s.getsockname()[0]
        except OSError:
            return None
    return None if address.startswith('127.') else address


class Handler(SimpleHTTPRequestHandler):
    remaining = None

    def send_head(self):
        self.remaining = None
        path = unquote(urlsplit(self.path).path)
        if path == '/__lan.json':
            return self.send_lan()
        if any(part.startswith('.') for part in path.replace('\\', '/').split('/')):
            self.send_error(404)
            return None

        match = re.match(r'bytes=(\d*)-(\d*)$', self.headers.get('Range', ''))
        file = self.translate_path(self.path)
        if not match or not any(match.groups()) or not os.path.isfile(file):
            return super().send_head()

        size = os.path.getsize(file)
        start, end = match.groups()
        if start == '':  # suffix range: last N bytes
            first, last = max(size - int(end), 0), size - 1
        else:
            first, last = int(start), int(end) if end else size - 1
        last = min(last, size - 1)
        if first > last:
            self.send_error(416)
            return None

        f = open(file, 'rb')
        f.seek(first)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(file))
        self.send_header('Content-Range', f'bytes {first}-{last}/{size}')
        self.send_header('Content-Length', str(last - first + 1))
        self.end_headers()
        self.remaining = last - first + 1
        return f

    def send_lan(self):
        address = lan_address()
        port = self.server.server_address[1]
        body = json.dumps({'origin': f'http://{address}:{port}' if address else None}).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)
        return None

    def copyfile(self, source, outputfile):
        if self.remaining is None:
            return super().copyfile(source, outputfile)
        while self.remaining > 0:
            chunk = source.read(min(65536, self.remaining))
            if not chunk:
                break
            try:
                outputfile.write(chunk)
            except (BrokenPipeError, ConnectionResetError):
                break
            self.remaining -= len(chunk)

    def end_headers(self):
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('port', nargs='?', type=int, default=8080)
    parser.add_argument('--root', default='.', help='folder to serve (default: current folder)')
    args = parser.parse_args()
    handler = partial(Handler, directory=os.path.abspath(args.root))
    with ThreadingHTTPServer(('0.0.0.0', args.port), handler) as server:
        print(f'http://localhost:{args.port}/  (also visible on the local network)', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

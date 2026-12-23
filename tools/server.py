#!/usr/bin/env python3
"""Vývojový server pro rozcestník i obě hry: http://127.0.0.1:8124/

Jediný důvod, proč není `python3 -m http.server`: ten neposílá nic proti
cache, takže prohlížeč drží staré moduly i po jejich změně. Hra se pak tváří,
že úprava nezabrala — a u ladění obtížnosti je to past, protože se hraje něco
jiného, než co je v souborech.
"""
import http.server
import os

PORT = 8124


class BezCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    http.server.test(HandlerClass=BezCache, port=PORT, bind='127.0.0.1')

import http.server
import os
import socketserver
import threading
import webbrowser

PORT = 8765
URL = "http://127.0.0.1:%d/" % PORT

os.chdir(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


class Server(socketserver.TCPServer):
    allow_reuse_address = True


try:
    httpd = Server(("127.0.0.1", PORT), NoCacheHandler)
except OSError as exc:
    print("El puerto %d esta ocupado: %s" % (PORT, exc))
    print("Cierra la ventana del servidor que ya esta corriendo y reintenta.")
    try:
        input("Enter para salir...")
    except EOFError:
        pass
    raise SystemExit(1)

print("Sirviendo en %s" % URL, flush=True)
print("Cierra esta ventana para liberar el puerto %d." % PORT, flush=True)

threading.Timer(0.4, lambda: webbrowser.open(URL)).start()

try:
    httpd.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    httpd.server_close()
    print("Servidor detenido. Puerto %d liberado." % PORT, flush=True)

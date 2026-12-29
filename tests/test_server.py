from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
import json
import threading
import unittest
from unittest.mock import patch

from app import server


class ServerTest(unittest.TestCase):
    def test_second_editor_cannot_bind_same_port(self):
        with server.EditorServer(("127.0.0.1", 0), server.EditorHandler) as first:
            with self.assertRaises(OSError):
                with server.EditorServer(first.server_address, server.EditorHandler):
                    pass

    @patch("app.server.webbrowser.open")
    @patch("app.server.HTTPConnection")
    def test_reopen_requires_editor_control_header(self, connection, launch):
        response = connection.return_value.getresponse.return_value
        response.status = 200
        response.getheader.return_value = None
        with self.assertRaisesRegex(SystemExit, str(server.PORT)):
            server.open_existing_editor()
        launch.assert_not_called()

        response.getheader.return_value = "editor-token"
        server.open_existing_editor()
        response.getheader.assert_called_with("X-FrameCut-Instance")
        launch.assert_called_once_with(server.SITE)


class QuietHandler(server.Handler):
    def log_message(self, *args):
        pass


class ExportRequestTest(unittest.TestCase):
    def request(self, method, path, body=None, **headers):
        client = HTTPConnection("127.0.0.1", self.http.server_port, timeout=60)
        self.addCleanup(client.close)
        client.request(method, path, body, {"Host": server.HOST, **headers})
        response = client.getresponse()
        return response.headers, response.read()

    def setUp(self):
        self.http = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
        threading.Thread(target=self.http.serve_forever, daemon=True).start()
        self.addCleanup(self.http.server_close)
        self.addCleanup(self.http.shutdown)

    def export(self, **options):
        edit = dict(ranges=[[2, 2.5]], crop=[0, 0, 1, 1], **options)
        body = (server.ASSETS / "coast.mp4").read_bytes()
        _, lines = self.request("POST", "/export", body, **{"X-FrameCut": json.dumps(edit)})
        return json.loads(lines.splitlines()[-1])

    def test_download_matches_the_format(self):
        for options, kind, magic in [({}, "video/mp4", b"ftyp"), (dict(format="wav"), "audio/wav", b"RIFF")]:
            with self.subTest(kind):
                headers, data = self.request("GET", self.export(**options)["url"])
                self.assertEqual(headers["Content-Type"], kind)
                self.assertIn(magic, data[:8])

    def test_export_error_reaches_the_page(self):
        with patch("app.server.export_args", side_effect=server.ExportError("原因")), patch("builtins.print"):
            self.assertEqual(self.export(format="mp3"), {"error": "原因"})
        with patch("builtins.print"):
            self.assertIn("匯出失敗", self.export(format="exe")["error"])

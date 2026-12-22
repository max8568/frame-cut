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

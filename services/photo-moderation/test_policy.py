import http.client
import json
import threading
import unittest

from policy import verdict
from server import BoundedServer, make_handler


class PolicyTests(unittest.TestCase):
    def test_explicit_exposure_and_uncertainty(self):
        for label in ["FEMALE_BREAST_EXPOSED", "MALE_GENITALIA_EXPOSED", "ANUS_EXPOSED"]:
            self.assertEqual(verdict([{"class": label, "score": .8}]), "rejected")
            self.assertEqual(verdict([{"class": label, "score": .5}]), "review")

    def test_ordinary_skin_and_faces_do_not_trigger_rejection(self):
        self.assertEqual(verdict([
            {"class": "FACE_FEMALE", "score": .99},
            {"class": "MALE_BREAST_EXPOSED", "score": .99},
            {"class": "BELLY_EXPOSED", "score": .99},
        ]), "approved")
        self.assertEqual(verdict([]), "approved")

    def test_bad_model_responses_are_not_approved(self):
        for data in [None, [{}], [{"class": "ANUS_EXPOSED", "score": float("nan")}],
                     [{"class": "UNKNOWN", "score": .99}], [{"class": [], "score": .99}]]:
            self.assertEqual(verdict(data), "review")

    def test_private_http_requires_token_and_bounds_body(self):
        class Detector:
            def detect(self, _pixels):
                return []
        token = "x" * 40
        server = BoundedServer(("127.0.0.1", 0), make_handler(Detector(), token))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            connection = http.client.HTTPConnection("127.0.0.1", server.server_port)
            connection.request("POST", "/v1/moderate", "{}")
            response = connection.getresponse()
            self.assertEqual(response.status, 401)
            response.read()
            connection.close()
            connection = http.client.HTTPConnection("127.0.0.1", server.server_port)
            connection.request("POST", "/v1/moderate", "{}", {
                "Authorization": "Bearer " + token, "Content-Length": "4000000",
            })
            self.assertEqual(connection.getresponse().status, 413)
            connection.close()
            for payload in [[], None, {"policy": "wrong", "photos": []}]:
                connection = http.client.HTTPConnection("127.0.0.1", server.server_port)
                connection.request("POST", "/v1/moderate", json.dumps(payload), {
                    "Authorization": "Bearer " + token,
                })
                response = connection.getresponse()
                self.assertEqual(response.status, 400)
                response.read()
                connection.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join()


if __name__ == "__main__":
    unittest.main()

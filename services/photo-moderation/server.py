"""Private, bounded HTTP service. Images are decoded/inferred in memory only."""
import base64
import binascii
import hashlib
import hmac
import io
import json
import os
import re
import threading
import warnings
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from policy import POLICY, verdict

BODY_LIMIT = 3_200_000
PIXEL_LIMIT = 12_000_000
IMAGE = re.compile(r"data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)")


def inspect_image(item, detector):
    from PIL import Image, ImageOps
    import cv2
    import numpy as np

    if not isinstance(item, dict) or not re.fullmatch(r"[a-f0-9]{64}", item.get("id", "")):
        raise ValueError("Invalid image ID")
    match = IMAGE.fullmatch(item.get("image", ""))
    if not match:
        raise ValueError("Invalid image payload")
    try:
        data = base64.b64decode(match[2], validate=True)
    except (ValueError, binascii.Error):
        raise ValueError("Invalid image encoding") from None
    if len(data) > 2_000_000 or hashlib.sha256(data).hexdigest() != item["id"]:
        raise ValueError("Invalid image content")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            Image.MAX_IMAGE_PIXELS = PIXEL_LIMIT
            with Image.open(io.BytesIO(data)) as image:
                if image.format not in {"JPEG", "PNG", "WEBP"}:
                    return "review"
                if image.width * image.height > PIXEL_LIMIT or min(image.size) < 16:
                    return "review"
                if getattr(image, "n_frames", 1) != 1:
                    return "review"
                # Force full decoding before inference; reject truncated/hostile files.
                image.load()
                pixels = np.asarray(ImageOps.exif_transpose(image).convert("RGB"))
                pixels = cv2.cvtColor(pixels, cv2.COLOR_RGB2BGR)
        return verdict(detector.detect(pixels))
    except Exception:
        # Never approve decode/model failures, or return image/provider internals.
        return "review"


def make_handler(detector, token):
    inference_lock = threading.Lock()

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args):
            pass  # Never log request paths, images, headers or model detections.

        def setup(self):
            super().setup()
            self.connection.settimeout(10)

        def reply(self, status, body):
            payload = json.dumps(body).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(payload)

        def authorized(self):
            return hmac.compare_digest(self.headers.get("Authorization", ""), "Bearer " + token)

        def do_GET(self):
            if not self.authorized():
                return self.reply(401, {"error": "Unauthorized"})
            if self.path != "/health":
                return self.reply(404, {"error": "Not found"})
            self.reply(200, {"ready": True, "policy": POLICY})

        def do_POST(self):
            if not self.authorized():
                return self.reply(401, {"error": "Unauthorized"})
            if self.path != "/v1/moderate":
                return self.reply(404, {"error": "Not found"})
            lengths = self.headers.get_all("Content-Length", [])
            if self.headers.get("Transfer-Encoding") or len(lengths) != 1 or not lengths[0].isdigit():
                return self.reply(400, {"error": "Invalid request framing"})
            length = int(lengths[0])
            if not 1 <= length <= BODY_LIMIT:
                return self.reply(413, {"error": "Request too large"})
            try:
                raw = self.rfile.read(length)
                if len(raw) != length:
                    raise ValueError("Incomplete request")
                body = json.loads(raw)
                if not isinstance(body, dict):
                    raise ValueError("Invalid request")
                photos = body.get("photos")
                if body.get("policy") != POLICY or not isinstance(photos, list) or not 1 <= len(photos) <= 6:
                    raise ValueError("Invalid request")
                if not inference_lock.acquire(timeout=2):
                    return self.reply(503, {"error": "Busy"})
                try:
                    results = [{"id": item["id"], "verdict": inspect_image(item, detector)} for item in photos]
                finally:
                    inference_lock.release()
                self.reply(200, {"policy": POLICY, "results": results})
            except (ValueError, TypeError, KeyError):
                self.reply(400, {"error": "Invalid request"})
            except Exception:
                self.reply(503, {"error": "Unavailable"})
    return Handler


class BoundedServer(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 4

    def __init__(self, *args, **kwargs):
        self.slots = threading.BoundedSemaphore(4)
        super().__init__(*args, **kwargs)

    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self.slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()

    def handle_error(self, *_args):
        pass


def main():
    token = os.environ.get("PHOTO_MODERATION_TOKEN", "")
    if len(token) < 32:
        raise SystemExit("PHOTO_MODERATION_TOKEN must have at least 32 characters")
    from nudenet import NudeDetector
    import nudenet
    import onnxruntime
    onnxruntime.disable_telemetry_events()
    from pathlib import Path
    model_file = Path(nudenet.__file__).parent / "320n.onnx"
    if hashlib.sha256(model_file.read_bytes()).hexdigest() != "c15d8273adad2d0a92f014cc69ab2d6c311a06777a55545f2c4eb46f51911f0f":
        raise SystemExit("Unexpected moderation model checksum")
    detector = NudeDetector()
    # The model is bundled with the pinned package: no runtime model download.
    server = BoundedServer(
        (os.environ.get("PHOTO_MODERATION_BIND", "127.0.0.1"), int(os.environ.get("PORT", "8181"))),
        make_handler(detector, token),
    )
    print("Private photo moderation ready", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()

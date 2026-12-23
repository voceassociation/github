"""Loopback-only VOCE merchant reference for the pinned AMP sample agent.
No payment processing, credentials, customer data or actual service fulfillment.
"""
import json
import secrets
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

CATALOG = (
    {"id": "voce-compute-demo", "name": "VOCE Compute synthetic demo", "price": 100, "currency": "USD", "imageUrl": ""},
    {"id": "voce-predictive-demo", "name": "VOCE Predictive synthetic demo", "price": 200, "currency": "USD", "imageUrl": ""},
    {"id": "voce-api-demo", "name": "VOCE API synthetic demo", "price": 50, "currency": "USD", "imageUrl": ""},
)
MERCHANT_ID = "voce-synthetic-not-enrolled"

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def reply(self, status, obj):
        payload = json.dumps(obj, separators=(",", ":")).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    def reject(self, code, status=400):
        self.reply(status, {"success": False, "errorCode": code, "errorMessage": code})

    def do_POST(self):
        # A successful AMP checkout is not permission to pay or grant entitlement.
        if self.path == "/startPayment":
            return self.reject("ARGOS_HOLD", 403)
        if self.path not in ("/searchProducts", "/startCheckout"):
            return self.reject("NOT_FOUND", 404)
        try:
            if self.headers.get("Transfer-Encoding"):
                raise ValueError()
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 4096:
                raise ValueError()
            obj = json.loads(self.rfile.read(length))
            if not isinstance(obj, dict):
                raise ValueError()
        except (ValueError, UnicodeError):
            return self.reject("INVALID_PARAM")
        if self.path == "/searchProducts":
            q = obj.get("query")
            if set(obj) != {"query"} or not isinstance(q, str) or not 0 < len(q.strip()) <= 128:
                return self.reject("INVALID_PARAM")
            results = [p for p in CATALOG if q == "*" or q.casefold() in p["name"].casefold()]
            return self.reply(200, {"success": True, "data": results})
        items = obj.get("items")
        if set(obj) != {"items"} or not isinstance(items, list) or len(items) != 1:
            return self.reject("INVALID_PARAM")
        item = items[0]
        if not isinstance(item, dict) or set(item) != {"productId", "quantity"} or type(item["quantity"]) is not int or item["quantity"] != 1:
            return self.reject("INVALID_PARAM")
        match = next((p for p in CATALOG if p["id"] == item["productId"]), None)
        if not match:
            return self.reject("PRODUCT_NOT_FOUND", 404)
        return self.reply(200, {"success": True, "data": {
            "checkoutId": "demo-" + secrets.token_hex(16), "items": items,
            "totalAmount": {"cent": match["price"], "currency": "USD"},
            "currency": "USD", "merchantId": MERCHANT_ID,
        }})

def make_server():
    # Fixed loopback, OS-assigned port. Not a deployment entry point.
    return ThreadingHTTPServer(("127.0.0.1", 0), Handler)

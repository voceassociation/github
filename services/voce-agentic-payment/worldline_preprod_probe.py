"""Read-only merchant capability probe. No payment, session, charge or refund.
Run only on an approved secret-bearing workstation, never public PR CI.
"""
import json
import os
from pathlib import Path
import tempfile

ENDPOINT = "payment.direct.ecom.preprod.worldline-solutions.com"
REQUIRED = ("WORLDLINE_TEST_MERCHANT_ID", "WORLDLINE_TEST_API_KEY", "WORLDLINE_TEST_API_SECRET")

def probe():
    if os.environ.get("VOCE_WORLDLINE_NO_CHARGE_VERIFIED") != "1":
        raise RuntimeError("Confirm contracted sandbox product lookup has no additional charge")
    if any(not os.environ.get(key) for key in REQUIRED):
        raise RuntimeError("Missing authorized Worldline test credentials")
    from onlinepayments.sdk.factory import Factory
    from onlinepayments.sdk.merchant.products.get_payment_products_params import GetPaymentProductsParams
    with tempfile.TemporaryDirectory() as directory:
        config = Path(directory) / "sdk.prp"
        config.write_text(
            "[OnlinePaymentsSDK]\n"
            "onlinepayments.api.integrator=VOCE\n"
            f"onlinepayments.api.endpoint.host={ENDPOINT}\n"
            "onlinepayments.api.endpoint.scheme=https\n"
            "onlinepayments.api.connectTimeout=5\n"
            "onlinepayments.api.socketTimeout=10\n"
            "onlinepayments.api.maxConnections=1\n"
            "onlinepayments.api.authorizationType=v1HMAC\n"
        )
        client = Factory.create_client_from_file(str(config), os.environ[REQUIRED[1]], os.environ[REQUIRED[2]])
        params = GetPaymentProductsParams()
        params.country_code = "FR"
        params.currency_code = "EUR"
        response = client.merchant(os.environ[REQUIRED[0]]).products().get_payment_products(params)
        products = response.payment_products
        ids = {product.id for product in products}
        return {
            "environment": "worldline-preprod",
            "worldline_read_connected": True,
            "alipay_plus_5405_available": 5405 in ids,
            "apple_pay_302_available": 302 in ids,
            "upi": "requires separate contracted NIPL/PSP mapping",
            "payment_requests": 0,
            "production": "HOLD",
        }

if __name__ == "__main__":
    try:
        print(json.dumps(probe()))
    except Exception as exc:
        # Never print provider exceptions, URLs, identifiers, headers or credentials.
        print(json.dumps({"status":"BLOCKED_OR_FAILED", "error_type": type(exc).__name__}))
        raise SystemExit(1)

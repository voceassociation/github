"""Execute the actual pinned upstream AMP SearchCatalogAction and CreateCheckoutAction."""
import os
import sys
import threading
import unittest
from unittest.mock import patch
from pathlib import Path
import httpx
from amp_merchant import make_server, MERCHANT_ID

upstream = Path(os.environ["AMP_UPSTREAM_DIR"]).resolve()
sys.path[:0] = [str(upstream / p) for p in ("src/python", "samples/python/shopping_agent", "samples/python/shopping_agent/actions")]
from orchestrator import AgentState
from search_catalog import SearchCatalogAction
from create_checkout import CreateCheckoutAction

class Bus:
    def emit(self, **_kwargs):
        pass

class Interop(unittest.TestCase):
    def setUp(self):
        self.server = make_server()
        self.worker = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.worker.start()
        self.url = "http://127.0.0.1:" + str(self.server.server_port)
        self.bus = Bus()
        # Preserve the upstream HTTP client, but prevent proxy or external access in this loopback test.
        original_post = httpx.post
        def local_post(url, **kwargs):
            if not str(url).startswith(self.url + '/'):
                raise AssertionError('non-loopback URL')
            return original_post(url, **{**kwargs, 'trust_env': False, 'follow_redirects': False})
        self.http_patch = patch.object(httpx, 'post', side_effect=local_post)
        self.http_patch.start()
        self.addCleanup(self.http_patch.stop)

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.worker.join(timeout=2)

    def test_upstream_agent_catalog_checkout(self):
        for query, sku, amount in (("Compute", "voce-compute-demo", 1.0), ("Predictive", "voce-predictive-demo", 2.0), ("API", "voce-api-demo", 0.5)):
            with self.subTest(query=query):
                state = AgentState(scenario="IMMEDIATE", token_id="synthetic", shopping_query=query, budget_max=3.0)
                search = SearchCatalogAction(self.url, self.bus)
                self.assertTrue(search.can_run(state))
                for k, v in search.execute(state).updates.items():
                    setattr(state, k, v)
                self.assertEqual(state.selected_product["id"], sku)
                checkout = CreateCheckoutAction(self.url, self.bus)
                self.assertTrue(checkout.can_run(state))
                result = checkout.execute(state).updates
                self.assertEqual(result["checkout_amount"], amount)
                self.assertEqual(result["checkout_currency"], "USD")
                self.assertEqual(result["checkout_merchant_id"], MERCHANT_ID)
                self.assertTrue(result["checkout_id"].startswith("demo-"))
                self.assertFalse(state.paid)

    def test_upstream_budget(self):
        state = AgentState(scenario="IMMEDIATE", token_id="synthetic", shopping_query="Compute", budget_max=0.25)
        with self.assertRaises(RuntimeError):
            SearchCatalogAction(self.url, self.bus).execute(state)

    def test_payment_is_locked(self):
        r = httpx.post(self.url + "/startPayment", json={"checkoutId":"demo-x", "paymentToken":"synthetic"})
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.json()["errorCode"], "ARGOS_HOLD")

    def test_client_cannot_inject_price(self):
        r = httpx.post(self.url + "/startCheckout", json={"items":[{"productId":"voce-compute-demo","quantity":1,"price":0}]})
        self.assertEqual(r.status_code, 400)

    def test_invalid_quantity(self):
        for quantity in (0, -1, True, 2, "1"):
            r = httpx.post(self.url + "/startCheckout", json={"items":[{"productId":"voce-compute-demo","quantity":quantity}]})
            self.assertEqual(r.status_code, 400)

if __name__ == "__main__":
    unittest.main(verbosity=2)

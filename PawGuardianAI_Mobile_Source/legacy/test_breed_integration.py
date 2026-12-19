"""Endpoint logic only; mocked model results do not establish AI accuracy."""
import json
import urllib.error
from unittest.mock import patch
import test_app
from test_app import image
import breed_classifier

# Inherit setup/HTTP helpers, not the original tests (run test_app separately).
import unittest

class TestBreed(unittest.TestCase):
    setUp = test_app.Test.setUp
    tearDown = test_app.Test.tearDown
    req = test_app.Test.req
    api = test_app.Test.api

    def test_predict_endpoint(self):
        payload = {"candidates": [{"breed": "Fixture breed", "species": "Cat", "score": 0.8}],
                   "uncertain": False, "notice": "Synthetic mock", "model": "Mock"}
        with patch.object(breed_classifier, "predict", return_value=payload) as fake:
            res = self.api("breed", {"image": image("orange", "white")})
        self.assertEqual(res, payload)
        self.assertTrue(fake.called)
        self.assertEqual(self.api("animals"), [])

    def test_bad_base64(self):
        with self.assertRaises(urllib.error.HTTPError) as result:
            self.api("breed", {"image": "not valid @!"})
        self.assertEqual(result.exception.code, 400)

    def test_unavailable(self):
        with patch.object(breed_classifier, "predict", side_effect=breed_classifier.ModelUnavailable("Model unavailable")):
            with self.assertRaises(urllib.error.HTTPError) as result:
                self.api("breed", {"image": image("orange", "white")})
        self.assertEqual(result.exception.code, 503)

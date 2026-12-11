import unittest
from calculator import add


class TestCalculator(unittest.TestCase):
    def test_zero(self):
        self.assertEqual(add(0, 0), 0)

    def test_positive_and_zero(self):
        self.assertEqual(add(5, 0), 5)

    def test_negative_and_zero(self):
        self.assertEqual(add(-5, 0), -5)

    def test_adds_two_nonzero_values(self):
        self.assertEqual(add(5, 2), 7)

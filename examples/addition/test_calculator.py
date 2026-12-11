import unittest
from calculator import add


class TestCalculator(unittest.TestCase):
    def test_zero(self):
        self.assertEqual(add(0, 0), 0)

    def test_positive_and_zero(self):
        self.assertEqual(add(5, 0), 5)

    def test_negative_and_zero(self):
        self.assertEqual(add(-5, 0), -5)

    def test_addition_preserves_operand_signs(self):
        self.assertEqual(add(5, 2), 7)
        self.assertEqual(add(0, 5), 5)
        self.assertEqual(add(-5, 2), -3)
        self.assertEqual(add(5, -2), 3)

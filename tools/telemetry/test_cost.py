import pytest

from tools.telemetry.cost import estimate_cost


def test_zero_tokens():
    assert estimate_cost(0, 0, 2.0, 10.0) == 0


def test_input_only():
    assert estimate_cost(
        1000, 0, 2.0, 10.0
    ) == pytest.approx(0.002)


def test_output_only():
    assert estimate_cost(0, 1000, 2.0, 10.0) == pytest.approx(0.01)


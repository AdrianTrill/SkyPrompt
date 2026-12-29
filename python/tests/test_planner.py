"""The C++ planner against SciPy's exact solver."""

import numpy as np
import pytest
from scipy.optimize import linear_sum_assignment
from scipy.spatial.distance import cdist
from skyprompt.core import Points, assign, check_flight, launch_pad

random = np.random.default_rng(1)


def cloud(count: int, *size: float) -> Points:
    return (random.random((count, 3)) * size).astype(np.float32)


def sphere(count: int, radius: float) -> Points:
    points = random.normal(size=(count, 3))
    return (points / np.linalg.norm(points, axis=1)[:, None] * radius).astype(np.float32)


CASES = {
    "one drone": (cloud(1, 9, 9, 9), cloud(1, 9, 9, 9)),
    "two drones": (cloud(2, 9, 9, 9), cloud(2, 9, 9, 9)),
    "clouds": (cloud(1000, 100, 60, 30), cloud(1000, 100, 60, 30)),
    "pad to sphere": (launch_pad(1200), sphere(1200, 45)),
    "pad to flat picture": (launch_pad(900), cloud(900, 150, 80, 0)),
    "many exact ties": (np.round(cloud(800, 9, 9, 9)), np.round(cloud(800, 9, 9, 9))),
    "far apart": (cloud(500, 50, 50, 50), cloud(500, 50, 50, 50) + np.float32(5000)),
}


@pytest.mark.parametrize("name", CASES)
def test_same_total_as_scipy(name: str) -> None:
    start, goals = CASES[name]
    cost = cdist(start.astype(np.float64), goals.astype(np.float64), "sqeuclidean")
    exact = float(cost[linear_sum_assignment(cost)].sum())
    goal_of, total, proven = assign(start, goals)
    assert sorted(goal_of) == list(range(len(start)))
    assert total == pytest.approx(exact, rel=1e-9)
    assert total == pytest.approx(float(cost[np.arange(len(start)), goal_of].sum()), rel=1e-12)
    assert proven == pytest.approx(exact, rel=1e-9)


def test_planned_flights_are_safe_and_random_ones_are_not() -> None:
    start, goals = launch_pad(1000), launch_pad(1000)[:, [0, 2, 1]] + np.float32([0, 90, 0])
    shuffled = np.ascontiguousarray(random.permutation(goals))
    closest, near_crashes = check_flight(start, np.ascontiguousarray(shuffled[assign(start, shuffled)[0]]))
    assert closest > 1.55
    assert near_crashes == 0
    assert check_flight(start, shuffled)[1] > 100


def test_wrong_input_is_refused() -> None:
    with pytest.raises(ValueError, match="as many goals"):
        assign(cloud(3, 1, 1, 1), cloud(4, 1, 1, 1))
    with pytest.raises(ValueError, match="float32"):
        check_flight(np.zeros((3, 2), np.float32), np.zeros((3, 2), np.float32))

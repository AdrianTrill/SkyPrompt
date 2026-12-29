"""The C++ core, the same code that runs in the browser. Build it first:

cmake -S core -B build/native && cmake --build build/native
"""

import ctypes
from ctypes import POINTER, c_double, c_float, c_int, c_uint8
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from numpy.typing import NDArray

from skyprompt.shape import Shape, encode_shape

ROOT = Path(__file__).resolve().parents[2]
Points = NDArray[np.float32]


def _load() -> ctypes.CDLL:
    for name in ("libskyprompt.dylib", "libskyprompt.so"):
        path = ROOT / "build" / "native" / name
        if path.exists():
            library = ctypes.CDLL(str(path))
            break
    else:
        raise FileNotFoundError(f"The C++ core is missing. {__doc__}")
    floats = POINTER(c_float)
    library.sky_assign.argtypes = [floats, floats, c_int, POINTER(c_int)]
    library.sky_assign.restype = c_double
    library.sky_proven_minimum.restype = c_double
    library.sky_check_flight.argtypes = [floats, floats, c_int, floats]
    library.sky_launch_pad.restype = floats
    library.sky_form_parts.argtypes = [floats, c_int, c_int]
    for name in ("sky_spots", "sky_beginning", "sky_colors", "sky_lights"):
        getattr(library, name).restype = floats
    for name in ("sky_part_of", "sky_motion_of"):
        getattr(library, name).restype = POINTER(c_uint8)
    library.sky_closest_in_shape.restype = c_float
    library.sky_pace.restype = c_double
    return library


_library = _load()


def _pointer(points: Points) -> "ctypes._Pointer[c_float]":
    if (
        points.dtype != np.float32
        or points.ndim != 2
        or points.shape[1] != 3
        or not points.flags.c_contiguous
    ):
        raise ValueError("Points must be a contiguous float32 array with x, y and z in each row")
    return points.ctypes.data_as(POINTER(c_float))


def assign(start: Points, goals: Points) -> tuple[NDArray[np.int32], float, float]:
    """The goal of each drone, the total squared distance, and a proven minimum for that total."""
    if start.shape != goals.shape:
        raise ValueError("There must be as many goals as drones")
    goal_of = np.empty(len(start), np.int32)
    total = _library.sky_assign(
        _pointer(start), _pointer(goals), len(start), goal_of.ctypes.data_as(POINTER(c_int))
    )
    return goal_of, float(total), float(_library.sky_proven_minimum())


def check_flight(start: Points, goals: Points) -> tuple[float, int]:
    """The closest any two drones get on the way in metres, and how many pairs get closer than 1.5 m."""
    closest = c_float()
    pairs = _library.sky_check_flight(_pointer(start), _pointer(goals), len(start), ctypes.byref(closest))
    return closest.value, int(pairs)


def launch_pad(drones: int) -> Points:
    return np.ctypeslib.as_array(_library.sky_launch_pad(drones), (drones, 3)).copy()


@dataclass(frozen=True)
class Formation:
    """Where the drones of a shape belong, in metres."""

    spots: Points
    beginning: Points  # where the movement begins, which is where a flight ends
    colors: Points  # sRGB, 0 to 1
    lights: NDArray[np.float32]  # brightness, lower for drones that the audience shouldn't see
    part_of: NDArray[np.uint8]  # which entry of the shape's list each drone belongs to
    closest: float  # between any two drones while the shape moves
    seconds_per_cycle: float  # of the movement at real speed, 0 if nothing moves


def form(shape: Shape, drones: int = 2000) -> Formation | None:
    """Spreads the drones over a shape. Returns None if they don't fit."""
    numbers = encode_shape(shape)
    if _library.sky_form_parts(numbers.ctypes.data_as(POINTER(c_float)), len(numbers), drones) != drones:
        return None

    def points(name: str) -> Points:
        return np.ctypeslib.as_array(getattr(_library, name)(), (drones, 3)).copy()

    pace = float(_library.sky_pace())
    return Formation(
        spots=points("sky_spots"),
        beginning=points("sky_beginning"),
        colors=points("sky_colors"),
        lights=np.ctypeslib.as_array(_library.sky_lights(), (drones,)).copy(),
        part_of=np.ctypeslib.as_array(_library.sky_part_of(), (drones,)).copy(),
        closest=float(_library.sky_closest_in_shape()),
        seconds_per_cycle=1 / pace if pace > 0 else 0.0,
    )

"""Describes a shape in text, for models that can't look at pictures.

It uses the real drone positions from the C++ core: a drawing of what the audience sees, one letter
per part, and facts that are hard to see in a drawing.
"""

from string import ascii_uppercase

import numpy as np

from skyprompt.core import Formation, Points
from skyprompt.shape import Shape

LETTERS = (
    ascii_uppercase + "abcdefghijklmnopqrstuvwxyz0123456789+#"
)  # one for every entry of the largest shape
WIDTH = 66  # characters
SEEN = 0.12  # drones darker than this are behind something
TOUCHING = 3  # parts look connected if their drones are this close, compared with neighbouring drones


def as_seen(spots: Points) -> Points:
    """x and y of every drone on the plane at the back of the shape, as the audience sees it. The core moves
    drones towards the audience to give a drawing its depth, so it looks right from there, and only from
    there. web/src/view.ts does the same."""
    eye, away = 5, 3  # metres above the water, and the distance compared with the height of the shape
    distance = away * max(float(spots[:, 1].max()), eye)
    near = distance / (distance - (spots[:, 2] - spots[:, 2].min()))
    return np.column_stack([spots[:, 0] * near, eye + (spots[:, 1] - eye) * near]).astype(np.float32)


def _names(shape: Shape) -> list[str]:
    return [part.name or f"{part.kind} {i + 1}" for i, part in enumerate(shape.parts)]


def drawing(shape: Shape, formation: Formation) -> str:
    """The audience's view. A character is about twice as high as it is wide."""
    spots, seen = as_seen(formation.spots), formation.lights > SEEN
    low, high = spots.min(axis=0), spots.max(axis=0)
    size = max(float(high[0] - low[0]), float(high[1] - low[1]) / 0.9)
    cell = size / WIDTH
    columns = max(1, int((high[0] - low[0]) / cell) + 1)
    rows = max(1, int((high[1] - low[1]) / (2 * cell)) + 1)
    votes = np.zeros((rows, columns, len(shape.parts)))
    x = ((spots[:, 0] - low[0]) / cell).astype(int)
    y = ((high[1] - spots[:, 1]) / (2 * cell)).astype(int)
    np.add.at(votes, (y[seen], x[seen], formation.part_of[seen]), formation.lights[seen])
    # Close the gaps between drones: an empty place takes over what lies on most sides of it.
    around = np.zeros_like(votes)
    around[:, 1:] += votes[:, :-1] > 0
    around[:, :-1] += votes[:, 1:] > 0
    around[1:] += votes[:-1] > 0
    around[:-1] += votes[1:] > 0
    empty = votes.max(axis=2) == 0
    votes[empty] = np.where(around[empty].max(axis=1, keepdims=True) >= 2, around[empty], 0)
    letters = np.where(votes.max(axis=2) > 0, votes.argmax(axis=2), -1)
    return "\n".join("".join(LETTERS[i] if i >= 0 else " " for i in row).rstrip() for row in letters)


def islands(shape: Shape, formation: Formation) -> list[list[int]]:
    """Groups of parts that the audience sees connected, the largest first. More than one means that
    something floats. Depth doesn't count: a wing a little in front of the body looks connected."""
    count = len(shape.parts)
    flat = as_seen(formation.spots)
    apart = np.linalg.norm(flat[:, None] - flat[None], axis=2)
    np.fill_diagonal(apart, np.inf)
    members = [np.flatnonzero(formation.part_of == i) for i in range(count)]
    between = np.array([[apart[np.ix_(a, b)].min(initial=np.inf) for b in members] for a in members])
    spacing = [float(np.median(apart[np.ix_(m, m)].min(axis=1))) if len(m) > 1 else 0.0 for m in members]
    touching = between < TOUCHING * np.maximum.outer(spacing, spacing)
    groups: list[list[int]] = []
    left = {i for i in range(count) if len(members[i]) > 0}  # hidden parts are reported anyway
    while left:
        group, new = [], [min(left)]
        while new:
            part = new.pop()
            left.discard(part)
            group.append(part)
            new += [other for other in left if touching[part, other] and other not in new]
        groups.append(sorted(group))
    return sorted(groups, key=lambda g: -sum(shape.parts[i].share for i in g))


def facts(shape: Shape, formation: Formation) -> list[str]:
    names, spots = _names(shape), as_seen(formation.spots)
    low, high = spots.min(axis=0), spots.max(axis=0)
    width, height = (float(v) for v in high - low)
    _, tall, depth = (float(v) for v in np.ptp(formation.spots, axis=0))
    whole = max(width, height)
    if tall < 0.02 * whole:
        lines = ["The whole shape is flat like a line for the audience, because it lies in x and z."]
    else:
        ratio = f"{width / height:.1f} times as wide as high"
        lines = [f"The whole shape is {ratio}, and {depth / whole:.0%} as deep."]
    for i, name in enumerate(names):
        mine = formation.part_of == i
        drones = int(mine.sum())
        if drones == 0:
            lines.append(
                f"{LETTERS[i]} {name}: no lights at all, because it is inside or too close to other parts."
            )
            continue
        points, visible = spots[mine], formation.lights[mine] > SEEN
        extent = points.max(axis=0) - points.min(axis=0)
        text = f"{LETTERS[i]} {name}: {drones} lights, "
        text += f"{extent[0] / whole:.0%} wide, {extent[1] / whole:.0%} high"
        if visible.mean() < 0.35:
            text += f", but other parts hide all but {int(visible.sum())} of them"
        if max(extent[0], extent[1]) / whole < 0.08:
            text += ", very small"
        lines.append(text + ".")
    for group in islands(shape, formation)[1:]:
        lines.append(f"Not connected to the rest: {', '.join(names[i] for i in group)}.")
    return lines

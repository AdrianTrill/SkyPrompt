#pragma once
#include <span>
#include <vector>

#include "formation.h"
#include "surface.h"

namespace sky {

// A part of a shape, as far as its relief is concerned.
struct Drawing {
  const Surface* surface = nullptr;
  int motion = 0;  // index into the motions of the formation
  float z = 0;     // of its middle
};

// Things are drawn flat, but a show can be seen from all sides. So everything that is drawn bulges towards the audience, like a
// balloon cut in half. It is built up from the back to the front, and every part rests on the ones behind it: an eye lies on the
// cheek, and an arm that waves passes in front of the whole chest. Every drone moves along the line on which the audience sees it,
// so the picture stays the same.
//
// Changes the spots, the pivots and the smallest distance, and returns where the surface faces at every drone, or 0 for what has a body of
// its own.
// `drawing_of` says which part a drone belongs to, `step` is the usual distance between two drones, and `work` counts like
// everywhere in formation.cpp.
std::vector<Vec3> raise(Formation& formation, std::span<const Drawing> drawings, std::span<const int> drawing_of, float step, int& work);

}  // namespace sky

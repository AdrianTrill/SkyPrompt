#pragma once
#include <span>
#include <vector>

#include "vec.h"

namespace sky {

struct Assignment {
  std::vector<int> goal_of;   // goal_of[drone] is the spot it flies to
  double total = 0;           // sum of squared flight distances, m²
  double proven_minimum = 0;  // no assignment can have a smaller total than this
};

// The assignment with the smallest total squared distance. Exact, not an approximation.
Assignment assign(std::span<const Vec3> from, std::span<const Vec3> to);

}  // namespace sky

#pragma once
#include <span>
#include <vector>

#include "vec.h"

namespace sky {

// Drones launch and form shapes at least kSpacing apart. By the CAPT theorem (Turpin, Michael and
// Kumar 2014) they then stay kSpacing / sqrt(2) = 1.55 m apart in flight, above kTooClose.
constexpr float kSpacing = 2.2f;   // metres
constexpr float kTooClose = 1.5f;  // metres, the closest a HighGreat EMO show drone may fly to another

struct Approach {
  float closest = 0;    // metres, the smallest distance between any two drones at any moment
  int close_pairs = 0;  // pairs that come closer than kTooClose
};

// All pairs, over a whole flight in which every drone flies straight at the same relative pace.
// Uses the exact moment each pair is closest, not samples in time.
Approach closest_in_flight(std::span<const Vec3> from, std::span<const Vec3> to);

// Two drones that come closer than kTooClose, and when that begins, as a share of the flight.
struct NearCrash {
  float at = 0;
  int a = 0, b = 0;
};
// All of them, the first one first.
std::vector<NearCrash> near_crashes(std::span<const Vec3> from, std::span<const Vec3> to);

struct ClosestPair {
  float distance = 0;
  int a = -1, b = -1;
};

// The two drones that are closest to each other right now.
ClosestPair closest_pair(std::span<const Vec3> positions);

}  // namespace sky

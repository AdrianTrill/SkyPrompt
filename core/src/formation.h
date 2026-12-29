#pragma once
#include <cstdint>
#include <optional>
#include <span>
#include <vector>

#include "shape.h"
#include "surface.h"

namespace sky {

// Where every drone of a shape belongs, in metres, and how it moves there. The origin is on the
// water, below the middle of the shape.
struct Formation {
  std::vector<Vec3> spots, colors;           // colors are sRGB, 0 to 1
  std::vector<float> lights;                 // brightness, lower for drones that the audience shouldn't see
  std::vector<uint8_t> part_of;              // which entry of the shape's list a drone belongs to
  std::vector<uint8_t> motion_of;            // index into motions
  std::vector<Motion> motions;               // motions[0] stands still
  float closest = 0;                         // metres, between any two drones at any time
  double pace = 0;                           // cycles per second that real drones can fly, 0 if nothing moves
  double pace_change = 0;                    // cycles per second², for starting and stopping the movement

  int size() const { return int(spots.size()); }
  Vec3 at(int drone, double phase) const { return motions[motion_of[drone]].moved(spots[drone], phase); }
};

// Spreads the drones evenly over the shape, at least kSpacing apart during its whole movement.
// Returns nothing if the shape has no room for them, or takes too much work.
std::optional<Formation> form(std::span<const Part> parts, int drones);
std::optional<Formation> form(const Picture& picture, int drones);

// The smallest distance between any two drones over a whole cycle of the movement. A proven lower
// bound: between two checked moments it allows for the curve of every path. It is 0 if a wild
// movement would take too long to check.
float closest_in_cycle(const Formation& formation);

}  // namespace sky

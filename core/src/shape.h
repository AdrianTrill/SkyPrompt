#pragma once
#include <optional>
#include <vector>

#include "vec.h"

namespace sky {

// A shape is a short list of parts. It is only numbers, never code, so a shape from a stranger's
// link can't run anything. y points up, x to the right and z towards the audience.

enum class Kind { ball, box, tube, cone, ring, panel };
enum class Move { still, spin, swing, slide, pulse };

struct Motion {
  Move move = Move::still;
  Vec3 axis{0, 1, 0};  // spin and swing turn around it, slide goes along it
  Vec3 pivot;          // spin and swing turn around it, pulse grows away from it
  float amount = 0;    // spin: 1 or -1 turns, swing: turns to each side, slide: distance to each
                       // side, pulse: growth, e.g. 0.1 for 10%
  int repeats = 0;     // per cycle. A whole number, so checking one cycle covers all time
  float start = 0;     // how far into its movement the part begins, 0 to 1

  bool operator==(const Motion&) const = default;
  Vec3 moved(Vec3 rest, double phase) const;  // phase 0 to 1 is one full cycle
};

struct Part {
  Kind kind = Kind::ball;
  float share = 1;  // of the drones, compared with the other parts
  Vec3 color{1, 1, 1};
  Motion motion;
  Vec3 at, size, turn;                             // ball, box: centre, full size, degrees around x, y, z
  Vec3 from, to;                                   // tube, cone
  float radius = 0, end_radius = 0;                // tube, cone, and the ring's radius
  Vec3 axis{0, 0, 1};                              // ring
  float thickness = 0, arc_from = 0, arc_to = 360;  // ring
  std::vector<Vec3> corners;                       // panel
};

// Every part arrives as kPartFloats numbers. The order is defined in shape.cpp.
constexpr int kMaxParts = 64, kMaxCorners = 16, kPartFloats = 64;

// Checks every number against strict limits and returns nothing if one is outside.
std::optional<std::vector<Part>> read_parts(const float* numbers, int count);

}  // namespace sky

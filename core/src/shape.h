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
  int entry = 0;    // where it stands in the shape's list. Mirrored parts and copies share theirs
  float share = 1;  // of the drones, compared with the other parts
  Vec3 color{1, 1, 1};
  Motion motion;
  Frame frame;                              // ball, box: its axes. ring: y is its axis, x points to angle 0
  Vec3 at, size;                            // ball, box, ring: centre. ball, box: full size
  std::vector<Vec3> line;                   // tube, cone: the middle line, a smooth curve through 2 or more points
  float radius = 0, end_radius = 0;         // tube, cone: at both ends. ring: radius
  float thickness = 0, from = 0, turns = 1;  // ring: where its arc begins and how long it is, in full turns
  std::vector<Vec3> corners;                // panel: its outline
};

// Every entry of the list arrives as kPartFloats numbers, in the order that shape.cpp reads them.
constexpr int kMaxEntries = 64, kMaxParts = 128, kMaxCorners = 32, kMaxLine = 12, kPartFloats = 128;

// Checks every number against strict limits, and returns nothing if one is outside. Then adds the
// mirrored parts and the copies.
std::optional<std::vector<Part>> read_parts(const float* numbers, int entries);

}  // namespace sky

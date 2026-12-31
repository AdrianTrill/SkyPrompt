#include "shape.h"

#include <algorithm>
#include <cmath>

namespace sky {

Vec3 Motion::moved(Vec3 rest, double phase) const {
  const double turns = repeats * phase + start;
  switch (move) {
    case Move::still: return rest;
    case Move::spin: return pivot + rotate(rest - pivot, axis, sin_cos(amount * turns));
    case Move::swing: return pivot + rotate(rest - pivot, axis, sin_cos(amount * sin_cos(turns).sin));
    case Move::slide: return rest + axis * (amount * sin_cos(turns).sin);
    case Move::pulse: return rest + (rest - pivot) * (amount * (1 - sin_cos(turns).cos) / 2);
  }
  return rest;
}

namespace {

constexpr float kFarthest = 100, kLargest = 200;  // in the shape's own units

class Reader {
 public:
  explicit Reader(const float* numbers) : next_(numbers) {}
  bool ok() const { return ok_; }
  float number(float low, float high) {
    const float value = *next_++;
    if (!(value >= low && value <= high)) ok_ = false;  // also catches NaN
    return value;
  }
  int whole(int low, int high) {
    const float value = number(float(low), float(high));
    if (ok_ && value != std::floor(value)) ok_ = false;
    return ok_ ? int(value) : low;
  }
  Vec3 vector(float low, float high) {
    const float x = number(low, high), y = number(low, high), z = number(low, high);
    return {x, y, z};
  }
  Vec3 point() { return vector(-kFarthest, kFarthest); }
  Vec3 direction() {
    const Vec3 v = point();
    if (!(length(v) > 1e-4f)) ok_ = false;
    return normalize(v);
  }

 private:
  const float* next_;
  bool ok_ = true;
};

}  // namespace

namespace {

constexpr float kDarkest = 0.42f;

// Lights can't be black, so dark colors become dim ones. Only pure black is a light that is switched off, like the pupil of an eye.
Vec3 visible(Vec3 color) {
  const float strongest = std::max({color.x, color.y, color.z});
  if (strongest >= kDarkest || strongest == 0) return color;
  return strongest > 0.08f ? color * (kDarkest / strongest) : Vec3{0.36f, 0.38f, kDarkest};
}

Frame turned(Vec3 degrees) {
  Frame f;
  const auto turn = [&](Vec3 axis, float angle) {
    const SinCos a = sin_cos(angle / 360);
    f = {rotate(f.x, axis, a), rotate(f.y, axis, a), rotate(f.z, axis, a)};
  };
  turn({1, 0, 0}, degrees.x), turn({0, 1, 0}, degrees.y), turn({0, 0, 1}, degrees.z);
  return f;
}

// Angles on a ring start on the right and go up, as seen from the side its axis points to.
Frame ring_frame(Vec3 axis) {
  const Vec3 right = normalize(Vec3{1, 0, 0} - axis * axis.x, normalize(Vec3{0, 0, -1} + axis * axis.z));
  return {right, axis, cross(right, axis)};
}

// Moves everything about a part that has a place or a direction.
template <class Point, class Direction>
void move(Part& part, Point point, Direction direction) {
  part.at = point(part.at), part.motion.pivot = point(part.motion.pivot);
  part.frame = {direction(part.frame.x), direction(part.frame.y), direction(part.frame.z)};
  for (Vec3& p : part.line) p = point(p);
  for (Vec3& p : part.corners) p = point(p);
}

Part mirrored(Part part, int plane) {
  const auto flip = [&](Vec3 v) {
    if (plane == 1) v.x = -v.x;
    if (plane == 2) v.y = -v.y;
    if (plane == 3) v.z = -v.z;
    return v;
  };
  move(part, flip, flip);
  Motion& motion = part.motion;
  const Vec3 axis = flip(motion.axis);
  // A mirrored wing swings the other way. Mirrored wheels still roll in the same direction.
  if (motion.move == Move::swing || (motion.move == Move::spin && dot(axis, motion.axis) < 0)) motion.axis = axis * -1;
  else motion.axis = axis;
  return part;
}

// A smooth closed curve through the corners. This kind (centripetal Catmull-Rom) has no loops or
// overshoots, however uneven the corners are spaced.
std::vector<Vec3> rounded(const std::vector<Vec3>& corners) {
  constexpr int kSteps = 5;
  const size_t count = corners.size();
  std::vector<Vec3> curve;
  for (size_t i = 0; i < count; i++) {
    const Vec3 p[4] = {corners[(i + count - 1) % count], corners[i], corners[(i + 1) % count], corners[(i + 2) % count]};
    float t[4] = {0};
    for (int k = 1; k < 4; k++) t[k] = t[k - 1] + std::max(std::sqrt(length(p[k] - p[k - 1])), 1e-3f);
    const auto between = [&](Vec3 a, Vec3 b, int from, int to, float at) {
      return (a * (t[to] - at) + b * (at - t[from])) * (1 / (t[to] - t[from]));
    };
    for (int step = 0; step < kSteps; step++) {
      const float at = t[1] + (t[2] - t[1]) * float(step) / kSteps;
      const Vec3 a = between(p[0], p[1], 0, 1, at), b = between(p[1], p[2], 1, 2, at), c = between(p[2], p[3], 2, 3, at);
      curve.push_back(between(between(a, b, 0, 2, at), between(b, c, 1, 3, at), 1, 2, at));
    }
  }
  return curve;
}

struct Copies {
  int count = 1;
  Vec3 axis, centre, step;
  float turns = 0;  // from one copy to the next
};

Part copied(Part part, const Copies& copies, int k) {
  const SinCos angle = sin_cos(double(copies.turns) * k);
  const Vec3 step = copies.step * float(k);
  const Motion before = part.motion;
  const auto direction = [&](Vec3 v) { return rotate(v, copies.axis, angle); };
  const auto point = [&](Vec3 p) { return copies.centre + direction(p - copies.centre) + step; };
  move(part, point, direction);
  part.motion.axis = direction(part.motion.axis);
  // Spokes all turn with their wheel. Rounding must not make that several different movements.
  if (length(part.motion.axis - before.axis) < 1e-4f) part.motion.axis = before.axis;
  if (length(part.motion.pivot - before.pivot) < 1e-4f) part.motion.pivot = before.pivot;
  return part;
}

}  // namespace

std::optional<std::vector<Part>> read_parts(const float* numbers, int entries) {
  if (entries < 1 || entries > kMaxEntries) return {};
  std::vector<Part> parts;
  for (int entry = 0; entry < entries; entry++) {
    Part part;
    Reader read(numbers + size_t(entry) * kPartFloats);
    part.entry = entry;
    part.kind = Kind(read.whole(0, int(Kind::panel)));
    part.share = read.number(0.01f, 100);
    part.color = visible(read.vector(0, 1));

    Motion& motion = part.motion;
    motion.move = Move(read.whole(0, int(Move::pulse)));
    motion.axis = read.direction();
    motion.pivot = read.point();
    motion.amount = read.number(-kFarthest, kFarthest);
    motion.repeats = read.whole(0, 8);
    motion.start = read.number(0, 1);
    if (motion.move == Move::still) motion = {};
    else if (motion.repeats < 1) return {};
    if (motion.move == Move::spin && motion.amount != 1 && motion.amount != -1) return {};
    if (motion.move == Move::swing && std::abs(motion.amount) > 0.5f) return {};
    if (motion.move == Move::pulse && (motion.amount < 0 || motion.amount > 1)) return {};

    const int mirror = read.whole(0, 3);
    Copies copies;
    copies.count = read.whole(1, 48);
    copies.axis = read.direction();
    copies.centre = read.point();
    const float fan = read.number(-360, 360) / 360;  // all copies together
    copies.step = read.point();
    if (copies.count > 1) copies.turns = fan / float(std::abs(fan) == 1 ? copies.count : copies.count - 1);

    const int points = read.whole(0, kMaxCorners);
    switch (part.kind) {
      case Kind::ball:
      case Kind::box:
        part.at = read.point();
        part.size = read.vector(1e-3f, kLargest);
        part.frame = turned(read.vector(-360, 360));
        break;
      case Kind::tube:
      case Kind::cone:
        part.radius = read.number(0, kLargest);
        part.end_radius = read.number(0, kLargest);
        if (points < 2 || points > kMaxLine) return {};
        for (int k = 0; k < points; k++) {
          part.line.push_back(read.point());
          if (k > 0 && !(length(part.line[k] - part.line[k - 1]) > 1e-3f)) return {};
        }
        break;
      case Kind::ring: {
        part.at = read.point();
        part.frame = ring_frame(read.direction());
        part.radius = read.number(1e-3f, kLargest);
        part.thickness = read.number(0, kLargest);
        const float from = read.number(-360, 360), to = read.number(-360, 720);
        // These were already checked, so allow for the rounding of what were longer numbers.
        if (to - from < 0.999f || to - from > 360.001f || part.thickness > part.radius) return {};
        part.from = from / 360, part.turns = std::min(1.f, (to - from) / 360);
        break;
      }
      case Kind::panel: {
        if (points < 3) return {};
        const bool smooth = read.whole(0, 1) == 1;
        for (int k = 0; k < points; k++) part.corners.push_back(read.point());
        if (smooth && read.ok()) part.corners = rounded(part.corners);
        break;
      }
    }
    if (!read.ok()) return {};

    const int all = copies.count * (mirror ? 2 : 1);
    if (int(parts.size()) + all > kMaxParts) return {};
    part.share /= float(all);
    const auto add = [&](Part one) {
      if (one.motion.move == Move::still) one.motion = {};  // still parts must all be alike
      parts.push_back(std::move(one));
    };
    for (int k = 0; k < copies.count; k++) {
      const Part one = copied(part, copies, k);
      add(one);
      if (mirror) add(mirrored(one, mirror));
    }
  }
  return parts;
}

}  // namespace sky

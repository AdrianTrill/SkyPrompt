#include "shape.h"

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

std::optional<std::vector<Part>> read_parts(const float* numbers, int count) {
  if (count < 1 || count > kMaxParts) return {};
  std::vector<Part> parts(count);
  for (int i = 0; i < count; i++) {
    Part& part = parts[i];
    Reader read(numbers + size_t(i) * kPartFloats);
    part.kind = Kind(read.whole(0, int(Kind::panel)));
    part.share = read.number(0.01f, 100);
    part.color = read.vector(0, 1);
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
    const int corners = read.whole(0, kMaxCorners);
    switch (part.kind) {
      case Kind::ball:
      case Kind::box:
        part.at = read.point();
        part.size = read.vector(1e-3f, kLargest);
        part.turn = read.vector(-360, 360);
        break;
      case Kind::tube:
      case Kind::cone:
        part.from = read.point();
        part.to = read.point();
        part.radius = read.number(0, kLargest);
        part.end_radius = read.number(0, kLargest);
        if (length(part.to - part.from) < 1e-3f) return {};
        break;
      case Kind::ring:
        part.at = read.point();
        part.axis = read.direction();
        part.radius = read.number(1e-3f, kLargest);
        part.thickness = read.number(0, kLargest);
        part.arc_from = read.number(-360, 360);
        part.arc_to = read.number(-360, 720);
        if (part.arc_to - part.arc_from < 1 || part.arc_to - part.arc_from > 360) return {};
        if (part.thickness > part.radius) return {};
        break;
      case Kind::panel:
        if (corners < 3) return {};
        for (int k = 0; k < corners; k++) part.corners.push_back(read.point());
        break;
    }
    if (!read.ok()) return {};
  }
  return parts;
}

}  // namespace sky

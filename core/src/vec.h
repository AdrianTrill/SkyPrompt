#pragma once
// Small vector maths. Only + - * / sqrt and floor are used anywhere in the core, never libm's
// sin or pow, so the Mac build and the browser build give exactly the same positions.
#include <cmath>

namespace sky {

struct Vec3 {
  float x = 0, y = 0, z = 0;
  bool operator==(const Vec3&) const = default;
};

inline Vec3 operator+(Vec3 a, Vec3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline Vec3 operator-(Vec3 a, Vec3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline Vec3 operator*(Vec3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
inline Vec3& operator+=(Vec3& a, Vec3 b) { return a = a + b; }
inline Vec3& operator-=(Vec3& a, Vec3 b) { return a = a - b; }
inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 cross(Vec3 a, Vec3 b) {
  return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}
inline float length(Vec3 a) { return std::sqrt(dot(a, a)); }
inline Vec3 normalize(Vec3 a, Vec3 fallback = {0, 1, 0}) {
  const float size = length(a);
  return size > 1e-9f ? a * (1 / size) : fallback;
}

struct SinCos {
  float sin, cos;
};

// Sine and cosine of an angle given in full turns.
inline SinCos sin_cos(double turns) {
  const double quarter = std::floor(turns * 4 + 0.5);
  const double x = (turns - quarter / 4) * 6.283185307179586, q = x * x;
  const double s = x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110)))));
  const double c = 1 - q / 2 * (1 - q / 12 * (1 - q / 30 * (1 - q / 56 * (1 - q / 90 * (1 - q / 132)))));
  switch (static_cast<int>(quarter - 4 * std::floor(quarter / 4))) {
    case 0: return {float(s), float(c)};
    case 1: return {float(c), float(-s)};
    case 2: return {float(-s), float(-c)};
    default: return {float(-c), float(s)};
  }
}

// Three perpendicular unit vectors.
struct Frame {
  Vec3 x{1, 0, 0}, y{0, 1, 0}, z{0, 0, 1};
  Vec3 out(Vec3 local) const { return x * local.x + y * local.y + z * local.z; }
  Vec3 in(Vec3 world) const { return {dot(world, x), dot(world, y), dot(world, z)}; }
};

inline Frame frame_around(Vec3 axis) {
  const Vec3 y = normalize(axis);
  const Vec3 x = normalize(cross(std::abs(y.z) < 0.9f ? Vec3{0, 0, 1} : Vec3{1, 0, 0}, y));
  return {x, y, cross(x, y)};
}

inline Vec3 rotate(Vec3 p, Vec3 unit_axis, SinCos a) {
  return p * a.cos + cross(unit_axis, p) * a.sin + unit_axis * (dot(unit_axis, p) * (1 - a.cos));
}

}  // namespace sky

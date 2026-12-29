#include "surface.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <limits>

namespace sky {
namespace {

constexpr float kPi = 3.14159265f;

Frame turned(Vec3 degrees) {
  Frame f;
  const auto turn = [&](Vec3 axis, float angle) {
    const SinCos a = sin_cos(angle / 360);
    f = {rotate(f.x, axis, a), rotate(f.y, axis, a), rotate(f.z, axis, a)};
  };
  turn({1, 0, 0}, degrees.x), turn({0, 1, 0}, degrees.y), turn({0, 0, 1}, degrees.z);
  return f;
}

Vec3 on_sphere(float u, float v) {
  const float y = 1 - 2 * v, r = std::sqrt(std::max(0.f, 1 - y * y));
  const SinCos a = sin_cos(u);
  return {r * a.cos, y, r * a.sin};
}

class Ball final : public Surface {
 public:
  explicit Ball(const Part& part) : at_(part.at), radii_(part.size * 0.5f), frame_(turned(part.turn)) {
    constexpr int kSteps = 24;
    float sum = 0;
    for (int i = 0; i < kSteps; i++)
      for (int j = 0; j < kSteps; j++) {
        const float s = stretch(on_sphere((i + 0.5f) / kSteps, (j + 0.5f) / kSteps));
        sum += s, most_ = std::max(most_, s);
      }
    area = 4 * kPi * sum / (kSteps * kSteps);
  }
  Sample sample(float u, float v) const override {
    const Vec3 q = on_sphere(u, v);
    return {outside(q), stretch(q) / most_};
  }
  Vec3 nearest(Vec3 p) const override { return outside(normalize(unit(p))); }
  Vec3 normal(Vec3 p) const override {
    const Vec3 q = unit(p);
    return frame_.out(normalize({q.x / radii_.x, q.y / radii_.y, q.z / radii_.z}));
  }
  float distance(Vec3 p) const override {
    const Vec3 q = unit(p);
    const float k = sky::length(q), slope = sky::length({q.x / radii_.x, q.y / radii_.y, q.z / radii_.z});
    if (slope < 1e-9f) return -std::min({radii_.x, radii_.y, radii_.z});
    return k * (k - 1) / slope;
  }

 private:
  Vec3 unit(Vec3 p) const {
    const Vec3 q = frame_.in(p - at_);
    return {q.x / radii_.x, q.y / radii_.y, q.z / radii_.z};
  }
  Vec3 outside(Vec3 q) const { return at_ + frame_.out({q.x * radii_.x, q.y * radii_.y, q.z * radii_.z}); }
  // How much area a small patch of the unit sphere covers once stretched.
  float stretch(Vec3 q) const {
    return radii_.x * radii_.y * radii_.z * sky::length({q.x / radii_.x, q.y / radii_.y, q.z / radii_.z});
  }
  Vec3 at_, radii_;
  Frame frame_;
  float most_ = 0;
};

class Box final : public Surface {
 public:
  explicit Box(const Part& part) : at_(part.at), half_(part.size * 0.5f), frame_(turned(part.turn)) {
    const Vec3 s = part.size;
    sides_ = {s.y * s.z, s.x * s.z, s.x * s.y};
    area = 2 * (sides_[0] + sides_[1] + sides_[2]);
  }
  Sample sample(float u, float v) const override {
    float along = u * area;
    for (int k = 0; k < 3; k++) {
      if (along >= 2 * sides_[k] && k < 2) {
        along -= 2 * sides_[k];
        continue;
      }
      const float side = along < sides_[k] ? 1.f : -1.f;
      const float a = 2 * std::min(1.f, (side > 0 ? along : along - sides_[k]) / sides_[k]) - 1, b = 2 * v - 1;
      const Vec3 q = k == 0 ? Vec3{side, a, b} : k == 1 ? Vec3{a, side, b} : Vec3{a, b, side};
      return {at_ + frame_.out({q.x * half_.x, q.y * half_.y, q.z * half_.z})};
    }
    return {at_, 0};
  }
  Vec3 nearest(Vec3 p) const override {
    Vec3 q = frame_.in(p - at_);
    const Vec3 in = inset(q);
    if (in.x > 0 && in.y > 0 && in.z > 0) {
      if (in.x <= in.y && in.x <= in.z) q.x = std::copysign(half_.x, q.x);
      else if (in.y <= in.z) q.y = std::copysign(half_.y, q.y);
      else q.z = std::copysign(half_.z, q.z);
    }
    return at_ + frame_.out({std::clamp(q.x, -half_.x, half_.x), std::clamp(q.y, -half_.y, half_.y),
                             std::clamp(q.z, -half_.z, half_.z)});
  }
  Vec3 normal(Vec3 p) const override {
    const Vec3 q = frame_.in(p - at_), in = inset(q);
    if (in.x <= in.y && in.x <= in.z) return frame_.out({std::copysign(1.f, q.x), 0, 0});
    if (in.y <= in.z) return frame_.out({0, std::copysign(1.f, q.y), 0});
    return frame_.out({0, 0, std::copysign(1.f, q.z)});
  }
  float distance(Vec3 p) const override {
    const Vec3 in = inset(frame_.in(p - at_));
    if (in.x > 0 && in.y > 0 && in.z > 0) return -std::min({in.x, in.y, in.z});
    return sky::length({std::max(-in.x, 0.f), std::max(-in.y, 0.f), std::max(-in.z, 0.f)});
  }

 private:
  Vec3 inset(Vec3 q) const { return {half_.x - std::abs(q.x), half_.y - std::abs(q.y), half_.z - std::abs(q.z)}; }
  Vec3 at_, half_;
  Frame frame_;
  std::array<float, 3> sides_;
};

// The side of a tube or cone, without end caps.
class Tube final : public Surface {
 public:
  Tube(const Part& part, float thin)
      : from_(part.from), r0_(part.radius), r1_(part.end_radius) {
    if (std::max(r0_, r1_) < thin) r0_ = r1_ = 0;
    const Vec3 along = part.to - part.from;
    height_ = sky::length(along);
    frame_ = frame_around(along);
    slant_ = std::sqrt(height_ * height_ + (r1_ - r0_) * (r1_ - r0_));
    line_ = r0_ + r1_ == 0;
    if (line_) length = height_, ends = 1;
    else area = kPi * (r0_ + r1_) * slant_, edge = 2 * kPi * (r0_ + r1_);
  }
  Sample sample(float u, float v) const override {
    float t = v;  // a tapering tube has less room at its thin end
    if (!line_ && std::abs(r1_ - r0_) > 1e-6f)
      t = (std::sqrt(r0_ * r0_ + v * (r1_ * r1_ - r0_ * r0_)) - r0_) / (r1_ - r0_);
    const SinCos a = sin_cos(u);
    const float r = r0_ + t * (r1_ - r0_);
    return {from_ + frame_.out({r * a.cos, t * height_, r * a.sin})};
  }
  Vec3 nearest(Vec3 p) const override {
    const Vec3 q = frame_.in(p - from_);
    const float r = std::sqrt(q.x * q.x + q.z * q.z), slope = r1_ - r0_;
    const float t = std::clamp((q.y * height_ + (r - r0_) * slope) / (slant_ * slant_), 0.f, 1.f);
    const float radius = r0_ + t * slope;
    const Vec3 out = r > 1e-9f ? Vec3{q.x / r, 0, q.z / r} : Vec3{1, 0, 0};
    return from_ + frame_.out({out.x * radius, t * height_, out.z * radius});
  }
  Vec3 normal(Vec3 p) const override {
    if (line_) return {};
    const Vec3 q = frame_.in(p - from_), out = normalize({q.x, 0, q.z}, {1, 0, 0});
    return frame_.out(normalize({out.x * height_, r0_ - r1_, out.z * height_}));
  }
  float distance(Vec3 p) const override {
    const Vec3 q = frame_.in(p - from_);
    const float r = std::sqrt(q.x * q.x + q.z * q.z), t = q.y / height_;
    const float inside = (r0_ + t * (r1_ - r0_) - r) * height_ / slant_;
    if (t > 0 && t < 1 && inside > 0) return -std::min({inside, q.y, height_ - q.y});
    return sky::length(p - nearest(p));
  }

 private:
  Vec3 from_;
  float r0_, r1_, height_, slant_;
  bool line_;
  Frame frame_;
};

class Ring final : public Surface {
 public:
  Ring(const Part& part, float thin) : at_(part.at), big_(part.radius), small_(part.thickness / 2), frame_(frame_around(part.axis)) {
    if (small_ < thin) small_ = 0;
    // Angles start on the right and go up, as seen from the side the axis points to.
    const Vec3 y = frame_.y, right = normalize(Vec3{1, 0, 0} - y * y.x, normalize(Vec3{0, 0, -1} + y * y.z));
    frame_ = {right, y, cross(right, y)};
    from_ = part.arc_from / 360, span_ = (part.arc_to - part.arc_from) / 360;
    first_ = direction(from_), last_ = direction(from_ + span_), middle_ = direction(from_ + span_ / 2);
    reach_ = span_ < 1 ? sin_cos(span_ / 2).cos : -2;
    if (small_ == 0) length = 2 * kPi * span_ * big_, ends = span_ < 1;
    else area = 2 * kPi * span_ * big_ * 2 * kPi * small_;
  }
  Sample sample(float u, float v) const override {
    const Vec3 out = direction(from_ + u * span_);
    const SinCos a = sin_cos(v);
    return {at_ + frame_.out(out * (big_ + small_ * a.cos) + Vec3{0, small_ * a.sin, 0}),
            (big_ + small_ * a.cos) / (big_ + small_)};
  }
  Vec3 nearest(Vec3 p) const override {
    const Vec3 q = frame_.in(p - at_), core = nearest_core(q);
    return at_ + frame_.out(small_ == 0 ? core : core + normalize(q - core) * small_);
  }
  Vec3 normal(Vec3 p) const override {
    if (small_ == 0) return {};
    const Vec3 q = frame_.in(p - at_);
    return frame_.out(normalize(q - nearest_core(q)));
  }
  float distance(Vec3 p) const override {
    const Vec3 q = frame_.in(p - at_);
    return sky::length(q - nearest_core(q)) - small_;
  }

 private:
  Vec3 direction(double turns) const {
    const SinCos a = sin_cos(turns);
    return {a.cos, 0, -a.sin};
  }
  Vec3 nearest_core(Vec3 q) const {
    Vec3 out = normalize({q.x, 0, q.z}, middle_);
    if (dot(out, middle_) < reach_) out = dot(out, first_) > dot(out, last_) ? first_ : last_;
    return out * big_;
  }
  Vec3 at_;
  float big_, small_;
  Frame frame_;
  double from_, span_;
  Vec3 first_, last_, middle_;
  float reach_;
};

class Panel final : public Surface {
 public:
  explicit Panel(const Part& part) : at_(part.corners[0]) {
    Vec3 n;
    const size_t count = part.corners.size();
    for (size_t i = 0; i < count; i++) n += cross(part.corners[i] - at_, part.corners[(i + 1) % count] - at_);
    n = normalize(n, {0, 0, 1});
    frame_ = frame_around(n);  // y is the normal; the panel lies in x and z
    low_ = {1e9f, 0, 1e9f}, high_ = {-1e9f, 0, -1e9f};
    for (Vec3 corner : part.corners) {
      Vec3 q = frame_.in(corner - at_);
      q.y = 0;
      corners_.push_back(q);
      low_ = {std::min(low_.x, q.x), 0, std::min(low_.z, q.z)};
      high_ = {std::max(high_.x, q.x), 0, std::max(high_.z, q.z)};
    }
    float twice = 0;
    for (size_t i = 0; i < count; i++) {
      const Vec3 a = corners_[i], b = corners_[(i + 1) % count];
      twice += a.x * b.z - b.x * a.z;
      edge += sky::length(b - a);
    }
    area = std::max(std::abs(twice) / 2, 1e-6f);
  }
  Sample sample(float u, float v) const override {
    const Vec3 q{low_.x + u * (high_.x - low_.x), 0, low_.z + v * (high_.z - low_.z)};
    return {at_ + frame_.out(q), contains(q) ? 1.f : 0.f};
  }
  Vec3 nearest(Vec3 p) const override {
    Vec3 q = frame_.in(p - at_);
    q.y = 0;
    return at_ + frame_.out(contains(q) ? q : nearest_edge(q));
  }
  Vec3 normal(Vec3) const override { return {}; }
  float distance(Vec3 p) const override { return sky::length(p - nearest(p)); }

 private:
  bool contains(Vec3 q) const {
    bool in = false;
    for (size_t i = 0, j = corners_.size() - 1; i < corners_.size(); j = i++) {
      const Vec3 a = corners_[i], b = corners_[j];
      if ((a.z > q.z) != (b.z > q.z) && q.x < (b.x - a.x) * (q.z - a.z) / (b.z - a.z) + a.x) in = !in;
    }
    return in;
  }
  Vec3 nearest_edge(Vec3 q) const {
    Vec3 best;
    float closest = std::numeric_limits<float>::infinity();
    for (size_t i = 0, j = corners_.size() - 1; i < corners_.size(); j = i++) {
      const Vec3 a = corners_[j], edge = corners_[i] - a;
      const Vec3 e = a + edge * std::clamp(dot(q - a, edge) / std::max(dot(edge, edge), 1e-12f), 0.f, 1.f);
      const float d = dot(q - e, q - e);
      if (d < closest) closest = d, best = e;
    }
    return best;
  }
  Vec3 at_, low_, high_;
  Frame frame_;
  std::vector<Vec3> corners_;
};

// For every cell the squared distance to the nearest zero cell, and which cell that is
// (Felzenszwalb and Huttenlocher 2012).
constexpr float kFarAway = 1e7f;  // more than any squared distance in an image
std::vector<int> nearest_zero(std::vector<float>& f, int width, int height) {
  std::vector<int> nearest(f.size());
  for (size_t i = 0; i < f.size(); i++) nearest[i] = int(i);
  const int longest = std::max(width, height);
  std::vector<float> value(longest), edge(longest + 1);
  std::vector<int> apex(longest), source(longest);
  const auto line = [&](size_t first, int n, size_t stride) {
    for (int i = 0; i < n; i++) value[i] = f[first + i * stride], source[i] = nearest[first + i * stride];
    const auto meet = [&](int i, int j) {
      return ((value[i] + float(i * i)) - (value[j] + float(j * j))) / float(2 * (i - j));
    };
    int k = 0;
    apex[0] = 0, edge[0] = -1e18f, edge[1] = 1e18f;
    for (int i = 1; i < n; i++) {
      float at = meet(i, apex[k]);
      while (at <= edge[k]) at = meet(i, apex[--k]);
      apex[++k] = i, edge[k] = at, edge[k + 1] = 1e18f;
    }
    k = 0;
    for (int i = 0; i < n; i++) {
      while (edge[k + 1] < float(i)) k++;
      f[first + i * stride] = value[apex[k]] + float((i - apex[k]) * (i - apex[k]));
      nearest[first + i * stride] = source[apex[k]];
    }
  };
  for (int x = 0; x < width; x++) line(x, height, width);
  for (int y = 0; y < height; y++) line(size_t(y) * width, width, 1);
  return nearest;
}

class Mask final : public Surface {
 public:
  // One empty pixel all round keeps the drones inside a picture that touches its border.
  explicit Mask(const Picture& picture)
      : width_(picture.width + 2), height_(picture.height + 2), signed_(size_t(width_) * height_) {
    std::vector<float> to_inside(signed_.size(), kFarAway), to_outside(signed_.size(), 0);
    int count = 0;
    for (int y = 0; y < picture.height; y++)
      for (int x = 0; x < picture.width; x++) {
        if (picture.rgba[4 * (size_t(y) * picture.width + x) + 3] <= 127) continue;
        const size_t i = size_t(y + 1) * width_ + x + 1;
        to_inside[i] = 0, to_outside[i] = kFarAway;
        count++;
      }
    area = float(count);
    if (count == 0) return;
    int borders = 0;
    for (int y = 0; y + 1 < height_; y++)
      for (int x = 0; x + 1 < width_; x++) {
        const size_t i = size_t(y) * width_ + x;
        borders += (to_inside[i] != to_inside[i + 1]) + (to_inside[i] != to_inside[i + width_]);
      }
    edge = kPi / 4 * float(borders);  // stairs of pixels are longer than the line they stand for
    inside_ = nearest_zero(to_inside, width_, height_);
    nearest_zero(to_outside, width_, height_);
    for (size_t i = 0; i < signed_.size(); i++)
      signed_[i] = std::sqrt(to_inside[i]) - std::sqrt(to_outside[i]);
  }
  Sample sample(float u, float v) const override {
    const Vec3 p{(u - 0.5f) * width_, (v - 0.5f) * height_, 0};
    return {p, distance(p) < 0 ? 1.f : 0.f};
  }
  Vec3 nearest(Vec3 p) const override {
    p.z = 0;
    const float d = distance(p);
    if (d <= 0) return p;
    const Vec3 slope = normalize({distance(p + Vec3{1, 0, 0}) - distance(p - Vec3{1, 0, 0}),
                                  distance(p + Vec3{0, 1, 0}) - distance(p - Vec3{0, 1, 0}), 0}, {0, 0, 0});
    const Vec3 edge = p - slope * d;
    if (distance(edge) <= 0.25f) return edge;
    // Where the slope is no help, e.g. right between two letters, take the nearest visible pixel.
    const int x = std::clamp(int(p.x + width_ * 0.5f), 0, width_ - 1), y = std::clamp(int(height_ * 0.5f - p.y), 0, height_ - 1);
    const int pixel = inside_[size_t(y) * width_ + x];
    return {pixel % width_ + 0.5f - width_ * 0.5f, height_ * 0.5f - 0.5f - pixel / width_, 0};
  }
  Vec3 normal(Vec3) const override { return {}; }
  // Within the picture's own plane.
  float distance(Vec3 p) const override {
    const float x = std::clamp(p.x + width_ * 0.5f - 0.5f, 0.f, width_ - 1.001f);
    const float y = std::clamp(height_ * 0.5f - p.y - 0.5f, 0.f, height_ - 1.001f);
    const int i = int(x), j = int(y);
    const float a = x - i, b = y - j;
    const float* s = &signed_[size_t(j) * width_ + i];
    return (s[0] * (1 - a) + s[1] * a) * (1 - b) + (s[width_] * (1 - a) + s[width_ + 1] * a) * b;
  }

 private:
  int width_, height_;
  std::vector<float> signed_;
  std::vector<int> inside_;  // the visible pixel nearest to each pixel
};

}  // namespace

std::unique_ptr<Surface> make_surface(const Part& part, float thin) {
  switch (part.kind) {
    case Kind::ball: return std::make_unique<Ball>(part);
    case Kind::box: return std::make_unique<Box>(part);
    case Kind::tube:
    case Kind::cone: return std::make_unique<Tube>(part, thin);
    case Kind::ring: return std::make_unique<Ring>(part, thin);
    case Kind::panel: return std::make_unique<Panel>(part);
  }
  return nullptr;
}

std::unique_ptr<Surface> make_surface(const Picture& picture) { return std::make_unique<Mask>(picture); }

Vec3 Picture::color_at(Vec3 p) const {
  const int x = int(std::floor(p.x + width * 0.5f)), y = int(std::floor(height * 0.5f - p.y));
  float sum[4] = {};
  for (int reach = 1; reach <= 8 && sum[3] == 0; reach *= 2)
    for (int j = std::max(0, y - reach); j <= std::min(height - 1, y + reach); j++)
      for (int i = std::max(0, x - reach); i <= std::min(width - 1, x + reach); i++) {
        const uint8_t* pixel = rgba + 4 * (size_t(j) * width + i);
        if (pixel[3] <= 127) continue;
        for (int k = 0; k < 3; k++) sum[k] += pixel[k];
        sum[3] += 1;
      }
  if (sum[3] == 0) return {1, 1, 1};
  return {sum[0] / (255 * sum[3]), sum[1] / (255 * sum[3]), sum[2] / (255 * sum[3])};
}

}  // namespace sky

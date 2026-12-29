// Anybody can put any numbers into a shared link. Whatever they are, a shape is either refused or
// flown safely, and it never crashes or takes forever. Run it with a number to try more shapes.
#include <cmath>
#include <cstdlib>
#include <ctime>
#include <optional>

#include "check.h"
#include "drone.h"
#include "formation.h"
#include "safety.h"

using namespace sky;

namespace {

constexpr double kLongest = 60;  // seconds. About 3 are normal, but slow computers and memory checks need more

struct Dice {
  std::mt19937 random;
  float even() { return float(random() % 1000001) / 1e6f; }
  float between(float low, float high) { return low + (high - low) * even(); }
  bool chance(float p) { return even() < p; }
  int pick(int count) { return int(random() % unsigned(count)); }
  // From tiny to huge, each size equally often.
  float size(float low, float high) { return low * std::pow(high / low, even()); }
  float place(float reach) { return chance(0.25f) ? 0 : chance(0.1f) ? between(-100, 100) : between(-reach, reach); }
};

std::vector<float> random_shape(Dice& dice, int& entries) {
  entries = 1 + (dice.chance(0.2f) ? dice.pick(kMaxEntries) : dice.pick(10));
  const float reach = dice.size(0.05f, 100);
  std::vector<float> numbers(size_t(entries) * kPartFloats, 0);
  for (int entry = 0; entry < entries; entry++) {
    float* part = &numbers[size_t(entry) * kPartFloats];
    const auto direction = [&](int at) {
      if (dice.chance(0.5f)) part[at + dice.pick(3)] = dice.chance(0.5f) ? 1.f : -1.f;
      else for (int k = 0; k < 3; k++) part[at + k] = dice.between(-1, 1);
    };
    const auto point = [&](int at) { for (int k = 0; k < 3; k++) part[at + k] = dice.place(reach); };
    const auto size = [&] { return dice.chance(0.7f) ? dice.size(0.05f * reach, 2 * reach) : dice.size(1e-3f, 200); };
    const Kind kind = Kind(dice.pick(6));
    part[0] = float(int(kind)), part[1] = dice.size(0.01f, 100);
    for (int k = 2; k < 5; k++) part[k] = dice.even();
    const Move move = dice.chance(0.4f) ? Move(1 + dice.pick(4)) : Move::still;
    part[5] = float(int(move)), direction(6), point(9);
    part[12] = move == Move::spin ? (dice.chance(0.5f) ? 1.f : -1.f) : move == Move::swing ? dice.between(-0.5f, 0.5f)
             : move == Move::slide ? dice.between(-reach, reach) : dice.even();
    part[13] = float(1 + dice.pick(8)), part[14] = dice.even();
    part[15] = float(dice.chance(0.3f) ? dice.pick(4) : 0);
    part[16] = float(dice.chance(0.2f) ? 1 + dice.pick(48) : 1), direction(17), point(20);
    part[23] = dice.chance(0.5f) ? 360 : dice.between(-360, 360);
    if (dice.chance(0.3f)) point(24);
    float* body = part + 28;
    if (kind == Kind::ball || kind == Kind::box) {
      point(28);
      for (int k = 3; k < 6; k++) body[k] = std::min(200.f, size());
      if (dice.chance(0.4f)) for (int k = 6; k < 9; k++) body[k] = dice.between(-360, 360);
    } else if (kind == Kind::tube || kind == Kind::cone) {
      part[27] = float(2 + dice.pick(kMaxLine - 1));
      body[0] = dice.chance(0.2f) ? 0 : std::min(200.f, size()), body[1] = dice.chance(0.3f) ? 0 : std::min(200.f, size());
      for (int k = 0; k < int(part[27]); k++) point(30 + 3 * k);
    } else if (kind == Kind::ring) {
      point(28), direction(31);
      body[6] = std::min(200.f, size()), body[7] = dice.chance(0.2f) ? 0 : body[6] * dice.even();
      body[8] = dice.chance(0.5f) ? 0 : dice.between(-360, 360), body[9] = body[8] + (dice.chance(0.5f) ? 360 : dice.between(1, 360));
    } else {
      part[27] = float(3 + dice.pick(kMaxCorners - 2)), part[28] = float(dice.pick(2));
      const bool flat = dice.chance(0.5f);
      for (int k = 0; k < int(part[27]); k++) {
        point(29 + 3 * k);
        if (flat) part[31 + 3 * k] = 0;
      }
    }
  }
  return numbers;
}

bool fine(float x) { return std::abs(x) < 1000; }  // also false for NaN

// Two shapes that once took more than 8 seconds to refuse: tires that wild wheels might touch, and
// panels so thin that nearly every sample misses them.
std::vector<float> slow_shape(bool wheels) {
  std::vector<float> numbers(size_t(kMaxEntries) * kPartFloats, 0);
  for (int entry = 0; entry < kMaxEntries; entry++) {
    float* part = &numbers[size_t(entry) * kPartFloats];
    const bool ring = wheels && entry < kMaxEntries / 2;
    part[1] = 1, part[2] = 1, part[7] = 1, part[16] = 1, part[18] = 1;
    if (ring) {
      part[0] = 4, part[32] = 1, part[34] = 50, part[35] = 1, part[37] = 360;
      continue;
    }
    part[0] = 5, part[27] = 16, part[28] = 1;
    if (wheels) part[5] = 1, part[12] = 1, part[13] = 8;
    else part[15] = 3;
    for (int k = 0; k < 16; k++) {
      const SinCos a = sin_cos(k / 16.0);
      const float along = -100 + 200.f * float(k < 8 ? k : 15 - k) / 7;
      part[29 + 3 * k] = wheels ? 62 + 5 * a.cos : std::min(100.f, along + (k < 8 ? 0 : 1e-3f));
      part[30 + 3 * k] = wheels ? 5 * a.sin : along;
    }
  }
  return numbers;
}

double seconds_for(const std::vector<Part>& parts, int drones, std::optional<Formation>& f) {
  const std::clock_t begin = std::clock();  // of the processor, so that a busy computer doesn't matter
  f = form(parts, drones);
  return double(std::clock() - begin) / CLOCKS_PER_SEC;
}

}  // namespace

int main(int count, char** arguments) {
  const int shapes = count > 1 ? std::atoi(arguments[1]) : 40, first = count > 2 ? std::atoi(arguments[2]) : 0;
  int unread = 0, refused = 0;
  double slowest = 0, all = 0;
  int slowest_shape = 0;
  for (int k = first; k < first + shapes; k++) {
    Dice dice{std::mt19937(unsigned(k))};
    int entries = 0;
    const auto numbers = random_shape(dice, entries);
    const auto parts = read_parts(numbers.data(), entries);
    if (!parts) {
      unread++;
      continue;
    }
    const int drones = dice.chance(0.6f) ? 2000 : dice.chance(0.7f) ? 200 : 1 + dice.pick(60);
    std::optional<Formation> f;
    const double seconds = seconds_for(*parts, drones, f);
    all += seconds;
    if (seconds > slowest) slowest = seconds, slowest_shape = k;
    if (!f) {
      refused++;
      continue;
    }
    CHECK(f->size() == drones && int(f->colors.size()) == drones && int(f->lights.size()) == drones, "shape %d", k);
    bool finite = f->pace >= 0 && f->pace < 100 && f->motions.size() < 256;
    for (int i = 0; i < drones; i++) finite &= fine(f->spots[i].x) && fine(f->spots[i].y) && fine(f->spots[i].z) && f->lights[i] > 0 && f->lights[i] <= 1;
    CHECK(finite, "shape %d has impossible numbers", k);
    if (!finite) continue;
    float closest = 1e9f, lowest = 1e9f;
    std::vector<Vec3> now(f->spots.size());
    for (int step = 0; step < 97; step++) {
      for (int i = 0; i < drones; i++) now[i] = f->at(i, step / 97.0), lowest = std::min(lowest, now[i].y);
      closest = std::min(closest, closest_pair(now).distance);
    }
    CHECK(closest >= kSpacing, "shape %d: drones get as close as %f m", k, closest);
    CHECK(lowest > 20, "shape %d: a drone comes down to %f m above the water", k, lowest);
  }
  std::printf("%d shapes: %d break a limit, %d have no room, %d can fly. %.2f s on average, at most %.2f s (shape %d)\n", shapes,
              unread, refused, shapes - unread - refused, all / std::max(1, shapes - unread), slowest, slowest_shape);
  CHECK(slowest < kLongest, "shape %d took %.1f s", slowest_shape, slowest);
  for (bool wheels : {true, false}) {
    const auto parts = read_parts(slow_shape(wheels).data(), kMaxEntries);
    CHECK(parts.has_value());
    std::optional<Formation> f;
    const double seconds = parts ? seconds_for(*parts, 2000, f) : 0;
    std::printf("%s: %.2f s\n", wheels ? "wild wheels" : "thin panels", seconds);
    CHECK(seconds < kLongest && !f);
  }
  return finish();
}

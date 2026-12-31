#include "safety.h"

#include <algorithm>
#include <cmath>
#include <limits>
#include <numeric>
#include <vector>

namespace sky {

using Four = float __attribute__((vector_size(16)));
using FourInts = int __attribute__((vector_size(16)));

static Four load(const float* p) {
  Four out;
  __builtin_memcpy(&out, p, sizeof out);
  return out;
}

Approach closest_in_flight(std::span<const Vec3> from, std::span<const Vec3> to) {
  const int n = int(std::min(from.size(), to.size()));
  constexpr float kFar = 1e9f;  // spare drones, so that four at a time always fits
  std::vector<float> px(n + 4, kFar), py(n + 4), pz(n + 4), mx(n + 4), my(n + 4), mz(n + 4);
  for (int i = 0; i < n; i++) {
    const Vec3 move = to[i] - from[i];
    px[i] = from[i].x, py[i] = from[i].y, pz[i] = from[i].z;
    mx[i] = move.x, my[i] = move.y, mz[i] = move.z;
  }
  Four lowest = Four{} + std::numeric_limits<float>::infinity();
  FourInts close{};
  const Four zero{}, one = zero + 1.0f;
  for (int i = 0; i < n; i++) {
    for (int j = i + 1; j < n; j += 4) {
      // Seen from drone i, drone j moves from d to d + e in a straight line.
      const Four dx = load(&px[j]) - px[i], dy = load(&py[j]) - py[i], dz = load(&pz[j]) - pz[i];
      const Four ex = load(&mx[j]) - mx[i], ey = load(&my[j]) - my[i], ez = load(&mz[j]) - mz[i];
      const Four toward = -(dx * ex + dy * ey + dz * ez), speed = ex * ex + ey * ey + ez * ez;
      Four t = toward / speed;
      t = t < one ? t : one;
      t = toward > zero ? t : zero;
      const Four x = dx + t * ex, y = dy + t * ey, z = dz + t * ez;
      const Four squared = x * x + y * y + z * z;
      lowest = squared < lowest ? squared : lowest;
      close -= squared < kTooClose * kTooClose;
    }
  }
  const float squared = std::min({lowest[0], lowest[1], lowest[2], lowest[3]});
  return {std::sqrt(squared), close[0] + close[1] + close[2] + close[3]};
}

std::vector<NearCrash> near_crashes(std::span<const Vec3> from, std::span<const Vec3> to) {
  const int n = int(std::min(from.size(), to.size()));
  constexpr float kClose = kTooClose * kTooClose;
  std::vector<NearCrash> found;
  for (int i = 0; i < n; i++) {
    const Vec3 p = from[i], move = to[i] - from[i];
    for (int j = i + 1; j < n; j++) {
      const Vec3 d = from[j] - p, e = (to[j] - from[j]) - move;
      const float toward = -dot(d, e), speed = dot(e, e), apart = dot(d, d) - kClose;
      if (apart <= 0) {
        found.push_back({0, i, j});
        continue;
      }
      // The moment when the distance between them has shrunk to kTooClose.
      const float reach = toward * toward - speed * apart;
      if (toward <= 0 || reach <= 0) continue;
      const float at = (toward - std::sqrt(reach)) / speed;
      if (at <= 1) found.push_back({at, i, j});
    }
  }
  std::sort(found.begin(), found.end(), [](const NearCrash& a, const NearCrash& b) { return a.at < b.at; });
  return found;
}

ClosestPair closest_pair(std::span<const Vec3> positions) {
  const int n = int(positions.size());
  std::vector<int> order(n);
  std::iota(order.begin(), order.end(), 0);
  std::sort(order.begin(), order.end(), [&](int a, int b) {
    return positions[a].x < positions[b].x || (positions[a].x == positions[b].x && a < b);
  });
  ClosestPair best{std::numeric_limits<float>::infinity(), -1, -1};
  float squared = best.distance;
  for (int i = 0; i < n; i++) {
    const Vec3 p = positions[order[i]];
    for (int j = i + 1; j < n; j++) {
      const Vec3 d = positions[order[j]] - p;
      if (d.x * d.x >= squared) break;
      const float s = dot(d, d);
      if (s < squared) squared = s, best = {0, order[i], order[j]};
    }
  }
  best.distance = std::sqrt(squared);
  return best;
}

}  // namespace sky

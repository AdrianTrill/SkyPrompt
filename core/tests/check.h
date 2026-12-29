#pragma once
// A tiny test helper: CHECK prints what failed, and finish() sets the exit code for CTest.
#include <cstdint>
#include <cstdio>
#include <random>
#include <vector>

#include "vec.h"

inline int failures = 0;
#define CHECK(condition, ...)                                          \
  do {                                                                 \
    if (condition) break;                                              \
    failures++;                                                        \
    std::printf("%s:%d: %s is false. ", __FILE__, __LINE__, #condition); \
    std::printf("" __VA_ARGS__);                                       \
    std::printf("\n");                                                 \
  } while (false)
inline int finish() {
  if (failures == 0) std::puts("all checks passed");
  return failures == 0 ? 0 : 1;
}

inline std::vector<sky::Vec3> random_points(int count, float size, unsigned seed) {
  std::mt19937 random(seed);
  const auto next = [&] { return (float(random() % 1000000) / 1e6f - 0.5f) * size; };
  std::vector<sky::Vec3> points(count);
  for (auto& p : points) p.x = next(), p.y = next(), p.z = next();
  return points;
}

// The same drones give the same number on every machine and in the browser.
inline uint32_t fingerprint(const std::vector<sky::Vec3>& points) {
  uint32_t hash = 2166136261u;
  for (const sky::Vec3& p : points)
    for (float v : {p.x, p.y, p.z}) {
      uint32_t bits;
      __builtin_memcpy(&bits, &v, 4);
      for (int k = 0; k < 4; k++) hash = (hash ^ (bits >> (8 * k) & 255)) * 16777619u;
    }
  return hash;
}

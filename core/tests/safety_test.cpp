#include "safety.h"

#include <algorithm>
#include <cmath>

#include "assign.h"
#include "check.h"

using namespace sky;

int main() {
  // Two drones that swap places meet in the middle. Behind each other they keep their distance.
  const std::vector<Vec3> left_right{{0, 0, 0}, {10, 0, 0}};
  const Approach swap = closest_in_flight(left_right, std::vector<Vec3>{{10, 0, 0}, {0, 0, 0}});
  CHECK(swap.closest < 1e-4f && swap.close_pairs == 1);
  const Approach follow = closest_in_flight(left_right, std::vector<Vec3>{{10, 0, 0}, {20, 0, 0}});
  CHECK(std::abs(follow.closest - 10) < 1e-4f && follow.close_pairs == 0);

  // The exact answer is never above what small steps in time find, and very close to it.
  for (unsigned seed = 0; seed < 20; seed++) {
    const int n = 5 + int(seed);
    const auto from = random_points(n, 40, seed), to = random_points(n, 40, seed + 50);
    float stepped = 1e9f;
    std::vector<Vec3> now(n);
    for (int step = 0; step <= 4000; step++) {
      for (int i = 0; i < n; i++) now[i] = from[i] + (to[i] - from[i]) * (float(step) / 4000);
      stepped = std::min(stepped, closest_pair(now).distance);
    }
    const float exact = closest_in_flight(from, to).closest;
    CHECK(exact <= stepped + 1e-3f && exact > stepped - 0.05f, "seed %u: %f, stepped %f", seed, exact, stepped);
  }

  // Every near-crash is found, at the moment when it begins.
  const auto list = near_crashes(left_right, std::vector<Vec3>{{10, 0, 0}, {0, 0, 0}});
  CHECK(list.size() == 1 && std::abs(list[0].at - (10 - kTooClose) / 20) < 1e-4f && list[0].a == 0 && list[0].b == 1);
  for (unsigned seed = 0; seed < 10; seed++) {
    const auto from = random_points(300, 40, seed), to = random_points(300, 40, seed + 50);
    const auto crashes = near_crashes(from, to);
    CHECK(int(crashes.size()) == closest_in_flight(from, to).close_pairs, "seed %u: %zu", seed, crashes.size());
    CHECK(std::is_sorted(crashes.begin(), crashes.end(), [](const NearCrash& a, const NearCrash& b) { return a.at < b.at; }));
    for (const NearCrash& c : crashes) {
      const auto apart = [&](float t) { return length(from[c.a] + (to[c.a] - from[c.a]) * t - from[c.b] - (to[c.b] - from[c.b]) * t); };
      CHECK(c.at >= 0 && c.at <= 1 && apart(c.at) < kTooClose + 1e-2f && (c.at == 0 || std::abs(apart(c.at) - kTooClose) < 1e-2f), "%f m at %f", apart(c.at), c.at);
    }
  }

  const auto points = random_points(500, 30, 9);
  float nearest = 1e9f;
  for (size_t i = 0; i < points.size(); i++)
    for (size_t j = 0; j < i; j++) nearest = std::min(nearest, length(points[i] - points[j]));
  CHECK(closest_pair(points).distance == nearest);

  // The rule everything relies on: if drones are kSpacing apart at both ends, the shortest
  // assignment keeps them kSpacing / sqrt(2) apart all the way.
  for (unsigned seed = 0; seed < 30; seed++) {
    const auto spaced = [](unsigned seed) {
      std::vector<Vec3> kept;
      for (Vec3 p : random_points(4000, 22, seed))
        if (kept.size() < 400 && std::all_of(kept.begin(), kept.end(), [&](Vec3 q) { return length(p - q) >= kSpacing; }))
          kept.push_back(p);
      return kept;
    };
    auto from = spaced(seed), to = spaced(seed + 100);
    from.resize(std::min(from.size(), to.size())), to.resize(from.size());
    std::vector<Vec3> goals;
    for (int j : assign(from, to).goal_of) goals.push_back(to[j]);
    const Approach planned = closest_in_flight(from, goals);
    CHECK(planned.closest >= kSpacing / std::sqrt(2.f) - 1e-3f, "seed %u: %f m", seed, planned.closest);
    CHECK(planned.close_pairs == 0);
    CHECK(closest_in_flight(from, to).close_pairs > 0, "unplanned flights should be dangerous");
  }
  return finish();
}

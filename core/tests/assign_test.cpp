#include "assign.h"

#include <algorithm>
#include <cmath>
#include <numeric>

#include "check.h"
#include "show.h"

using namespace sky;

static double total(const std::vector<Vec3>& from, const std::vector<Vec3>& to, const std::vector<int>& goal_of) {
  double sum = 0;
  for (size_t i = 0; i < from.size(); i++) {
    const Vec3 a = from[i], b = to[goal_of[i]];
    const double x = double(a.x) - b.x, y = double(a.y) - b.y, z = double(a.z) - b.z;
    sum += x * x + y * y + z * z;
  }
  return sum;
}

static void check_valid(const Assignment& result, size_t count) {
  std::vector<int> spots = result.goal_of;
  std::sort(spots.begin(), spots.end());
  CHECK(spots.size() == count);
  for (size_t i = 0; i < spots.size(); i++) CHECK(spots[i] == int(i), "every spot needs exactly one drone");
}

// The final prices prove that no assignment is shorter.
static void check_proof(const Assignment& result, const char* what) {
  const double gap = std::abs(result.total - result.proven_minimum) / std::max(result.total, 1.0);
  CHECK(gap < 1e-9, "%s: %.3e above the proven minimum", what, gap);
}

int main() {
  // Small cases against every possible assignment. Rounded points create many exact ties.
  for (unsigned seed = 0; seed < 300; seed++) {
    const int n = 1 + int(seed % 7);
    auto from = random_points(n, 10, seed), to = random_points(n, 10, seed + 1000);
    if (seed % 2)
      for (auto* points : {&from, &to})
        for (Vec3& p : *points) p = {std::floor(p.x / 3), std::floor(p.y / 3), 0};
    std::vector<int> order(n);
    std::iota(order.begin(), order.end(), 0);
    double shortest = 1e18;
    do shortest = std::min(shortest, total(from, to, order));
    while (std::next_permutation(order.begin(), order.end()));
    const Assignment result = assign(from, to);
    check_valid(result, n);
    CHECK(std::abs(result.total - shortest) < 1e-6, "seed %u: %f instead of %f", seed, result.total, shortest);
  }

  CHECK(assign({}, {}).goal_of.empty());

  // Large cases, including hard ones: thousands of equal choices, and points on top of each other.
  const auto flat = [](std::vector<Vec3> points) {
    for (Vec3& p : points) p.z = 0;
    return points;
  };
  const auto pad = launch_pad(1500);
  auto clusters = random_points(1500, 4, 5);
  for (size_t i = 0; i < clusters.size(); i++) clusters[i] += Vec3{float(i % 3) * 90, 0, 0};
  const std::vector<Vec3> same(600, Vec3{3, 4, 5});
  const struct {
    const char* name;
    std::vector<Vec3> from, to;
  } cases[] = {
      {"cloud to cloud", random_points(2000, 100, 1), random_points(2000, 100, 2)},
      {"flat pad to flat picture", pad, flat(random_points(1500, 120, 3))},
      {"flat pad to itself, turned", pad, [&] { auto p = pad; for (Vec3& v : p) v = {v.z, v.y, v.x}; return p; }()},
      {"cloud to clusters", random_points(1500, 100, 4), clusters},
      {"everyone to one place", random_points(600, 50, 6), same},
  };
  for (const auto& [name, from, to] : cases) {
    const Assignment result = assign(from, to);
    check_valid(result, from.size());
    check_proof(result, name);
  }
  return finish();
}

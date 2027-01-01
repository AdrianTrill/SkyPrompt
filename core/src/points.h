#pragma once
#include <cmath>
#include <cstdint>
#include <span>
#include <vector>

#include "vec.h"

namespace sky {

// Sorts points into cubes, to find the ones that are near each other.
class Grid {
 public:
  Grid(std::span<const Vec3> points, float cell) : cell_(cell) {
    size_t slots = 64;
    while (slots < points.size() * 2) slots *= 2;
    first_.assign(slots + 1, 0);
    std::vector<Cube> cubes;
    for (Vec3 p : points) cubes.push_back(cube(p)), first_[slot(cubes.back()) + 1]++;
    for (size_t s = 0; s < slots; s++) first_[s + 1] += first_[s];
    std::vector<int> next(first_.begin(), first_.end() - 1);
    members_.resize(points.size());
    for (size_t i = 0; i < points.size(); i++) members_[next[slot(cubes[i])]++] = {cubes[i], int(i)};
  }

  // Calls visit(j) for every point in the 27 cubes around p.
  template <class Visit>
  void around(Vec3 p, Visit visit) const {
    const Cube c = cube(p);
    for (int k = 0; k < 27; k++) look({c.x + k % 3 - 1, c.y + k / 3 % 3 - 1, c.z + k / 9 - 1}, visit);
  }

  // Calls visit(i, j) once for every pair of points in the same or neighbouring cubes.
  template <class Visit>
  void pairs(Visit visit) const {
    for (const Member& me : members_)
      for (int k = 13; k < 27; k++)  // the other 13 cubes see this pair from their side
        look({me.cube.x + k % 3 - 1, me.cube.y + k / 3 % 3 - 1, me.cube.z + k / 9 - 1}, [&](int j) {
          if (k > 13 || j > me.index) visit(me.index, j);
        });
  }

 private:
  struct Cube {
    int x, y, z;
    bool operator==(const Cube&) const = default;
  };
  struct Member {
    Cube cube;
    int index;
  };
  Cube cube(Vec3 p) const {
    return {int(std::floor(p.x / cell_)), int(std::floor(p.y / cell_)), int(std::floor(p.z / cell_))};
  }
  size_t slot(Cube c) const {
    const uint32_t h = uint32_t(c.x) * 73856093u ^ uint32_t(c.y) * 19349663u ^ uint32_t(c.z) * 83492791u;
    return (h ^ (h >> 15)) & (first_.size() - 2);
  }
  template <class Visit>
  void look(Cube c, Visit visit) const {
    const size_t s = slot(c);
    for (int at = first_[s]; at < first_[s + 1]; at++)
      if (members_[at].cube == c) visit(members_[at].index);
  }
  float cell_;
  std::vector<Member> members_;
  std::vector<int> first_;
};

// Evenly spread numbers between 0 and 1 (Roberts' R3 sequence).
struct Spread {
  float u, v, w;
};
inline Spread spread(int k) {
  const auto part = [&](double step) {
    const double x = 0.5 + k * step;
    return float(x - std::floor(x));
  };
  return {part(0.8191725133961645), part(0.6710436067037893), part(0.5497004779019703)};
}

}  // namespace sky

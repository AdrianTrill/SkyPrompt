#include "formation.h"

#include <algorithm>
#include <cmath>
#include <limits>

#include "drone.h"
#include "safety.h"

namespace sky {
namespace {

constexpr float kInfinity = std::numeric_limits<float>::infinity();
constexpr float kHexagon = 0.8660254f;     // area per drone of a perfect grid with spacing 1
constexpr float kDensest = 0.72f;          // no part may be spaced tighter than this times the average
constexpr float kThin = 0.3f;              // tubes thinner than this times the spacing become lines
constexpr float kFloor = 30;               // metres between the water and the lowest drone
constexpr float kWidest = 900;             // metres
constexpr float kWide = 220;               // metres. Thin drawings that would get wider than this get thicker lines
constexpr int kSoftRounds = 150, kHardRounds = 240;
constexpr float kApart = 0.9f;             // closest pair on a surface, compared with a perfect grid
// A shape from a stranger's link could keep a computer busy for hours, so there is a limit. It counts
// steps instead of seconds, because then every computer refuses the same shapes. Of the first 377
// designs of the language model, none needed more than a seventh of it.
constexpr int kMostLooks = 60'000'000, kMostPairs = 60'000'000;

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
Spread spread(int k) {
  const auto part = [&](double step) {
    const double x = 0.5 + k * step;
    return float(x - std::floor(x));
  };
  return {part(0.8191725133961645), part(0.6710436067037893), part(0.5497004779019703)};
}

int most_repeats(const Formation& f) {
  int most = 1;
  for (const Motion& motion : f.motions) most = std::max(most, motion.repeats);
  return most;
}

struct Skin {
  std::unique_ptr<Surface> surface;
  int motion = 0;
  float share = 1;
  float visible = 1;  // fraction of the surface that isn't inside another part
  float reach = 0;    // farthest it ever gets from its motion's pivot
  Vec3 middle;        // of a sphere around the whole part at rest
  float around = 0;   // the radius of that sphere
  int entry = 0;
  bool dark = false;  // its lights are off
  int count = 0;      // drones
  float spacing = 0;  // that a perfect grid of `count` drones would have

  float room(float spacing) const {
    if (surface->length > 0) return visible * surface->length / spacing + surface->ends;
    return visible * (surface->area / (kHexagon * spacing * spacing) + surface->edge / (2 * spacing));
  }
  float spacing_for(float drones) const {
    if (surface->length > 0) return visible * surface->length / std::max(drones - surface->ends, 0.5f);
    const float n = std::max(drones, 1.f), half_edge = visible * surface->edge / 2;
    return (half_edge + std::sqrt(half_edge * half_edge + 4 * n * visible * surface->area / kHexagon)) / (2 * n);
  }
  // The distance that all its drones can keep. A row of drones can be perfect, a surface nearly.
  float apart() const { return (surface->length > 0 ? 0.97f : kApart) * spacing; }
};

class Sampler {
 public:
  std::vector<Skin> skins;
  std::vector<Motion> motions{Motion{}};
  std::vector<Vec3> points;
  std::vector<int> skin_of;

  bool too_much() const { return looks_ > kMostLooks; }

  void add(std::unique_ptr<Surface> surface, const Motion& motion, float share, int entry, bool dark = false) {
    Skin& skin = skins.emplace_back();
    skin.surface = std::move(surface), skin.motion = motion_index(motion), skin.share = share, skin.entry = entry, skin.dark = dark;
  }

  int motion_index(const Motion& motion) {
    const auto found = std::find(motions.begin(), motions.end(), motion);
    if (found != motions.end()) return int(found - motions.begin());
    motions.push_back(motion);
    return int(motions.size()) - 1;
  }

  // How many drones each part gets: its share, unless that would crowd it.
  void count(int drones) {
    float total = 0;
    for (const Skin& skin : skins) total += skin.share;
    const float even = even_spacing(drones);
    std::vector<float> wanted(skins.size());
    std::vector<char> full(skins.size(), 0);
    float left = float(drones);
    for (bool again = true; again;) {
      again = false;
      for (size_t i = 0; i < skins.size(); i++) {
        if (full[i]) continue;
        wanted[i] = left * skins[i].share / total;
        const float most = skins[i].room(kDensest * even);
        if (wanted[i] <= most) continue;
        wanted[i] = most, full[i] = 1, again = true;
        left -= most, total -= skins[i].share;
        break;
      }
    }
    int given = 0;
    for (size_t i = 0; i < skins.size(); i++) given += skins[i].count = int(wanted[i]);
    std::vector<int> order(skins.size());
    for (size_t i = 0; i < order.size(); i++) order[i] = int(i);
    std::stable_sort(order.begin(), order.end(), [&](int a, int b) {
      return wanted[a] - float(skins[a].count) > wanted[b] - float(skins[b].count);
    });
    // What is left after rounding goes to the parts that miss it most. But a second drone on something tiny would be so close
    // to the first that the whole shape had to grow.
    for (size_t k = 0; given < drones; k++) {
      Skin& skin = skins[order[k % order.size()]];
      if (k < 3 * order.size() && float(skin.count + 1) > std::max(1.f, skin.room(kDensest * even))) continue;
      skin.count++, given++;
    }
    for (Skin& skin : skins) skin.spacing = skin.spacing_for(float(skin.count));
  }

  // The spacing if all drones were spread over the whole shape evenly.
  float even_spacing(int drones) const {
    float low = 1e-6f, high = 1e4f;
    for (int step = 0; step < 60; step++) {
      const float middle = std::sqrt(low * high);
      float room = 0;
      for (const Skin& skin : skins) room += skin.room(middle);
      (room > float(drones) ? low : high) = middle;
    }
    return high;
  }

  // The longest side of a box around the whole shape at rest.
  float width() const {
    Vec3 low{kInfinity, kInfinity, kInfinity}, high{-kInfinity, -kInfinity, -kInfinity};
    for (const Skin& skin : skins)
      for (int k = 0; k < 100; k++) {
        const Surface::Sample sample = sampled(skin, spread(k));
        if (sample.keep <= 0) continue;
        low = {std::min(low.x, sample.point.x), std::min(low.y, sample.point.y), std::min(low.z, sample.point.z)};
        high = {std::max(high.x, sample.point.x), std::max(high.y, sample.point.y), std::max(high.z, sample.point.z)};
      }
    return std::max({high.x - low.x, high.y - low.y, high.z - low.z});
  }

  // The distance that every pair of drones can keep, set by the tightest part.
  float apart(float even) const {
    float least = even;
    for (const Skin& skin : skins)
      if (skin.count > 1) least = std::min(least, skin.apart());
    return least;
  }

  // Parts that move need room. Where another part would be in their way, that part gives up its
  // spots. Parts inside a solid part are hidden too, as they only blur the outline. Where two parts
  // touch, the one that comes later in the list wins, like a door painted on a wall.
  //
  // Returns how far p can move before it could be blocked, or a negative number if it is now.
  float freedom(Vec3 p, int me, float clearance) const {
    if (too_much()) return -1;
    float free = kInfinity;
    for (int other = 0; other < int(skins.size()) && free >= 0; other++) {
      if (other == me) continue;
      const Skin& it = skins[other];
      if (it.motion == skins[me].motion) {
        const float margin = other > me ? 0.45f * clearance : -0.02f * clearance;
        if (length(p - it.middle) - it.around - margin < free) free = std::min(free, look(it, p) - margin);
      } else if (it.motion > skins[me].motion) free = std::min(free, room_beside(p, skins[me].motion, it, clearance));
    }
    return free;
  }

  // The same for one part that moves differently, over a whole cycle.
  float room_beside(Vec3 p, int my_motion, const Skin& it, float clearance) const {
    const Motion &mine = motions[my_motion], &its = motions[it.motion];
    const float outside = my_motion == 0 ? length(p - its.pivot) - it.reach - clearance : -1;
    if (outside > 0) return outside;
    const float my_reach = length(p - mine.pivot);
    const float its_reach = my_motion == 0 ? length(p - its.pivot)
                                           : 2 * my_reach + std::abs(mine.amount) + length(mine.pivot - its.pivot);
    const float fastest = top_speed(mine, my_reach) + top_speed(its, its_reach) + 1e-3f;
    float least = kInfinity;
    for (double phase = 0; phase < 1;) {
      looks_ += 4;  // turning a point costs more than looking at a simple surface
      const float gap = look(it, rest_of(its, mine.moved(p, phase), phase)) - clearance;
      if (gap < 0) return gap;
      least = std::min(least, gap);
      phase += std::max(double(gap / fastest), 1.0 / 256);
    }
    return least / 2;  // half, because a pulse can stretch distances up to twice
  }

  void measure_reach() {
    for (Skin& skin : skins) {
      const Motion& motion = motions[skin.motion];
      std::vector<Vec3> some;
      for (int k = 0; k < 400 && some.size() < 200; k++) {
        const Spread s = spread(k);
        const Surface::Sample sample = skin.surface->sample(s.u, s.v);
        if (sample.keep > 0) some.push_back(sample.point);
      }
      skin.middle = {};
      for (Vec3 p : some) skin.middle += p * (1.f / float(some.size()));
      skin.around = skin.reach = 0;
      for (Vec3 p : some) {
        skin.around = std::max(skin.around, 1.1f * length(p - skin.middle));
        skin.reach = std::max(skin.reach, length(p - motion.pivot));
      }
      if (some.empty()) skin.around = kInfinity;
      if (motion.move == Move::still) continue;
      const float grow = motion.move == Move::pulse ? 1 + motion.amount : 1;
      skin.reach = 1.1f * grow * skin.reach + (motion.move == Move::slide ? std::abs(motion.amount) : 0);
    }
  }

  // A still tire would have to make room for the spokes that turn inside it, and a hub too. But nobody
  // can see whether something round turns, so such a part turns along, like on a real wheel.
  void join_wheels(float clearance) {
    for (Skin& skin : skins)
      for (int m = 1; m < int(motions.size()) && skin.motion == 0; m++)
        if (motions[m].move == Move::spin && is_round(skin, motions[m], 0.1f * clearance) && blocks(skin, m, clearance)) skin.motion = m;
  }
  bool is_round(const Skin& skin, const Motion& motion, float tolerance) const {
    for (int k = 0; k < 60; k++) {
      const Spread s = spread(k);
      const Surface::Sample sample = sampled(skin, s);
      if (sample.keep <= 0) continue;
      const Vec3 turned = motion.pivot + rotate(sample.point - motion.pivot, motion.axis, sin_cos(s.w));
      if (length(skin.surface->nearest(turned) - turned) > tolerance) return false;
    }
    return true;
  }
  bool blocks(const Skin& still, int motion, float clearance) const {
    for (int k = 0; k < 60 && !too_much(); k++) {
      const Surface::Sample sample = sampled(still, spread(k));
      if (sample.keep <= 0) continue;
      for (const Skin& skin : skins)
        if (skin.motion == motion && room_beside(sample.point, 0, skin, clearance) < 0) return true;
    }
    return false;
  }

  void measure_visible(float clearance) {
    constexpr int kTries = 100;
    for (int i = 0; i < int(skins.size()); i++) {
      float all = 0, seen = 0;
      for (int k = 0; k < kTries; k++) {
        const Surface::Sample sample = sampled(skins[i], spread(k));
        all += sample.keep;
        if (sample.keep > 0 && freedom(sample.point, i, clearance) >= 0) seen += sample.keep;
      }
      skins[i].visible = all > 0 ? std::max(seen / all, 1e-4f) : 1e-4f;
    }
  }

  bool place(int drones, float clearance, float even) {
    std::vector<int> tried(skins.size(), 0);
    const auto fill = [&](int i, int wanted) {
      const int limit = tried[i] + 400 * wanted + 4000;
      while (wanted > 0 && tried[i] < limit && !too_much()) {
        const Spread s = spread(tried[i]++);
        const Surface::Sample sample = sampled(skins[i], s);
        if (sample.keep < s.w || sample.keep <= 0 || freedom(sample.point, i, clearance) < 0) continue;
        points.push_back(sample.point), skin_of.push_back(i);
        wanted--;
      }
      return wanted;
    };
    int left = 0;
    for (int i = 0; i < int(skins.size()); i++) {
      const int missing = fill(i, skins[i].count);
      skins[i].count -= missing, left += missing;
    }
    // Drones that found no room on a nearly hidden part go to where most more would fit.
    std::vector<char> full(skins.size(), 0);
    for (size_t round = 0; left > 0 && round < 4 * skins.size(); round++) {
      int best = -1;
      const auto room = [&](int i) { return skins[i].room(kDensest * even) - float(skins[i].count); };
      for (int i = 0; i < int(skins.size()); i++)
        if (!full[i] && (best < 0 || room(i) > room(best))) best = i;
      if (best < 0) break;
      const int some = std::min(left, std::max(4, int(0.3f * room(best))));
      const int missing = fill(best, some);
      skins[best].count += some - missing, left -= some - missing, full[best] = missing > 0;
    }
    for (Skin& skin : skins) skin.spacing = skin.spacing_for(float(skin.count));
    return int(points.size()) == drones;
  }

  // Drones push their neighbours away along the surface until they are evenly spread. At first
  // they want slightly more room than there is, so they fill every edge. In the last rounds only
  // pairs that are too close move, which gets the closest pair as far apart as possible.
  void relax(float clearance, float apart) {
    constexpr float kPush = 1.12f, kLook = 1.35f;
    float widest = 0;
    for (int i : skin_of) widest = std::max(widest, skins[i].spacing);
    struct {
      float distance = 0;
      std::vector<Vec3> points;
      std::vector<int> skin_of;
    } best;
    std::vector<Vec3> good = points, traps;
    std::vector<float> free(points.size(), 0);
    std::vector<std::pair<int, int>> pairs;
    for (int round = 0; round < kSoftRounds + kHardRounds && !too_much(); round++) {
      const bool soft = round < kSoftRounds;
      const auto wanted = [&](int i, int j) {
        return soft ? kPush * 0.5f * (skins[skin_of[i]].spacing + skins[skin_of[j]].spacing) : apart;
      };
      if (round < 12 ? round % 4 == 0 : round % 10 == 0) {
        if (!soft) {
          const ClosestPair tightest = closest_pair(points);
          if (tightest.distance > best.distance) best = {tightest.distance, points, skin_of};
          if (tightest.distance > 0.985f * apart) break;
          if (round >= kSoftRounds + 50) {
            for (int i : stuck_drones(tightest, free, 0.8f * apart)) {
              traps.push_back(points[i]);
              find_room(i, clearance, traps, apart);
              good[i] = points[i], free[i] = 0;
            }
          }
        }
        pairs.clear();
        const Grid grid(points, kLook * (soft ? kPush * widest : apart));
        grid.pairs([&](int i, int j) {
          const Vec3 d = points[j] - points[i];
          const float near = kLook * wanted(i, j);
          if (dot(d, d) < near * near) pairs.push_back({i, j});
        });
        if (soft && round >= 20 && round <= 120)
          for (int i : fill_holes(grid, pairs, round, clearance)) good[i] = points[i], free[i] = 0;
      }
      const float strength = soft ? 0.5f : 1.0f;
      for (auto [i, j] : pairs) {
        const Vec3 d = points[j] - points[i];
        const float want = wanted(i, j), squared = dot(d, d);
        if (squared >= want * want) continue;
        const float r = std::sqrt(squared);
        const Vec3 push = r > 1e-6f ? d * (strength * 0.5f * (want - r) / r) : Vec3{1e-3f * want, 0, 0};
        points[i] -= push, points[j] += push;
      }
      for (size_t i = 0; i < points.size(); i++) points[i] = skins[skin_of[i]].surface->nearest(points[i]);
      if (soft && round % 10 != 9) continue;
      for (size_t i = 0; i < points.size(); i++) {
        if (length(points[i] - good[i]) < free[i]) continue;
        const float now = freedom(points[i], skin_of[i], clearance);
        if (now < 0) points[i] = good[i];
        else good[i] = points[i], free[i] = now;
      }
    }
    if (closest_pair(points).distance < best.distance) points = best.points, skin_of = best.skin_of;
  }

  // Pushing neighbours can't move drones between separate islands, such as the letters of a word.
  // So the most crowded drones jump to holes in their part. Returns the ones that did.
  std::vector<int> fill_holes(const Grid& grid, std::span<const std::pair<int, int>> pairs, int round, float clearance) {
    std::vector<float> crowded(points.size(), 0);
    for (auto [i, j] : pairs) {
      const float wanted = 0.5f * (skins[skin_of[i]].spacing + skins[skin_of[j]].spacing);
      const float squeeze = std::max(0.f, wanted - length(points[j] - points[i])) / wanted;
      crowded[i] += squeeze, crowded[j] += squeeze;
    }
    std::vector<std::vector<int>> members(skins.size());
    for (int i = 0; i < int(points.size()); i++) members[skin_of[i]].push_back(i);
    std::vector<int> moved;
    for (int me = 0; me < int(skins.size()); me++) {
      auto& mine = members[me];
      if (mine.size() < 4) continue;
      std::stable_sort(mine.begin(), mine.end(), [&](int a, int b) { return crowded[a] > crowded[b]; });
      const float hole = 0.85f * skins[me].spacing;
      size_t next = 0;
      for (int k = 0; k < 2 * int(mine.size()) && 8 * next < mine.size(); k++) {
        const Surface::Sample sample = sampled(skins[me], spread(round * 1000 + k));
        if (sample.keep <= 0) continue;
        bool empty = true;
        const auto look = [&](int j) { empty &= length(points[j] - sample.point) > hole; };
        grid.around(sample.point, look);
        for (int j : moved) look(j);
        if (!empty || freedom(sample.point, me, clearance) < 0) continue;
        points[mine[next]] = sample.point;
        moved.push_back(mine[next++]);
      }
    }
    return moved;
  }

  // Drones that found no way to make room by now, like in the inside of a sharp bend. Of every pair that is still
  // much too close, the one with less freedom.
  std::vector<int> stuck_drones(const ClosestPair& tightest, std::span<const float> free, float close) const {
    constexpr size_t kMost = 50;
    const auto less_free = [&](int i, int j) { return free[i] < free[j] ? i : j; };
    std::vector<int> stuck{less_free(tightest.a, tightest.b)};
    std::vector<char> out(points.size(), 0);
    out[stuck[0]] = 1;
    Grid(points, close).pairs([&](int i, int j) {
      if (stuck.size() >= kMost || out[i] || out[j] || length(points[j] - points[i]) >= close) return;
      stuck.push_back(less_free(i, j));
      out[stuck.back()] = 1;
    });
    return stuck;
  }

  // Moves a drone that is stuck in a corner, with no way to make room, to the roomiest place of its part, or of the
  // roomiest part if its own is full.
  void find_room(int drone, float clearance, std::span<const Vec3> traps, float apart) {
    Place place = roomiest_place(skin_of[drone], clearance, traps, apart);
    if (place.room < 0.8f * apart) {
      int best = 0;
      for (int i = 0; i < int(skins.size()); i++)
        if (skins[i].spacing_for(float(skins[i].count)) > skins[best].spacing_for(float(skins[best].count))) best = i;
      const Place other = roomiest_place(best, clearance, traps, apart);
      if (other.room > place.room) {
        skins[skin_of[drone]].count--, skins[best].count++;
        skin_of[drone] = best, place = other;
      }
    }
    if (place.room > 0) points[drone] = place.at;
  }

  struct Place {
    Vec3 at;
    float room = 0;  // the distance to the nearest drone
  };
  // Never where a drone was stuck before: it is empty there for a reason.
  Place roomiest_place(int skin, float clearance, std::span<const Vec3> traps, float apart) const {
    Place best;
    for (int k = 0, found = 0; k < 2000 && found < 60; k++) {
      const Surface::Sample sample = sampled(skins[skin], spread(k));
      if (sample.keep <= 0 || freedom(sample.point, skin, clearance) < 0) continue;
      found++;
      if (std::any_of(traps.begin(), traps.end(), [&](Vec3 trap) { return length(trap - sample.point) < apart; })) continue;
      float nearest = kInfinity;
      for (Vec3 p : points) nearest = std::min(nearest, dot(p - sample.point, p - sample.point));
      if (std::sqrt(nearest) > best.room) best = {sample.point, std::sqrt(nearest)};
    }
    return best;
  }

  // The lights are set for the audience, as in a real show. Shows are drawn with lines, because from far away the outline
  // says what something is: the edge of every part is bright, and its inside is softer. Where one part passes in front of
  // another, a dark gap follows its edge, or a leg would melt into the body behind it. The drones make up only the surface
  // of things, so what is behind another part is nearly dark, and so is the far side of a solid one.
  float light(Vec3 p, int me, float step) const {
    constexpr float kFarSide = 0.05f, kHidden = 0.005f, kInside = 0.5f, kGap = 0.08f;
    const Vec3 audience = normalize({0, -0.22f, 1});  // in front, and a little lower
    const Surface& surface = *skins[me].surface;
    const Vec3 normal = surface.normal(p);
    const bool flat = surface.flat();
    const bool line = !flat && normal == Vec3{};
    const float towards = flat || line ? 1 : dot(normal, audience);
    const float facing = std::clamp((towards + 0.3f) / 0.5f, 0.f, 1.f);
    if (facing == 0) return kFarSide;
    const Motion& mine = motions[skins[me].motion];
    float beside = kInfinity;  // how far this drone is from the edge of a part in front of it
    for (int other = 0; other < int(skins.size()); other++) {
      const Skin& it = skins[other];
      if (other == me) continue;
      float gap = 0;
      if (it.motion == skins[me].motion) {
        gap = covers(it, p, audience, step);
        // Something flat that is painted on something flat has no depth, but the later one is on top.
        if (gap > 0 && flat && other > me && it.surface->flat()) gap = std::min(gap, std::max(0.f, look(it, p)));
      } else {
        // What moves differently is only in the way if it is there all the time, like a table that legs walk behind. For
        // something that hardly moves, like a cape behind a leg, most of the time is enough.
        const Motion& its = motions[it.motion];
        float gaps[4], travel = 0;
        for (int k = 0; k < 4; k++) {
          const Vec3 now = mine.moved(p, k / 4.0), from = rest_of(its, now, k / 4.0);
          gaps[k] = covers(it, from, normalize(rest_of(its, now + audience, k / 4.0) - from), step);
          travel = std::max(travel, length(from - p));
        }
        std::sort(gaps, gaps + 4);
        gap = travel < 5 * step ? gaps[1] : gaps[3];
      }
      if (gap <= 0) return kHidden;
      if (!it.dark) beside = std::min(beside, gap);  // what is dark needs no gap around it
    }
    const float edge = line ? 1 : flat ? 1 - std::clamp((surface.border(p) / step - 0.45f) / 0.5f, 0.f, 1.f) : std::pow(1 - std::max(0.f, towards), 1.5f);
    const float shine = (kInside + (1 - kInside) * edge) * (kFarSide + (1 - kFarSide) * facing);
    return shine * (kGap + (1 - kGap) * std::clamp((beside / step - 0.35f) / 0.5f, 0.f, 1.f));
  }

  // How far this part is from the line between p and the audience: 0 if it is in the way. Only what is clearly in front
  // counts, because parts that grow out of each other have no gap between them.
  float covers(const Skin& it, Vec3 p, Vec3 audience, float step) const {
    const Vec3 to_middle = it.middle - p;
    const float ahead = dot(to_middle, audience);
    if (ahead < -it.around || length(to_middle - audience * ahead) > it.around + step) return kInfinity;
    // Walk towards the audience, always as far as nothing can be in the way.
    float closest = kInfinity;
    for (float s = 0.6f * step; s < ahead + it.around + step;) {
      const float gap = look(it, p + audience * s);
      if (gap < 0.05f * step || too_much()) return 0;
      if (s > step) closest = std::min(closest, gap);
      s += std::max(gap, 0.05f * step);
    }
    return closest;
  }

  // `calm` is the shortest time in seconds that a cycle of the movement may take.
  std::optional<Formation> finish(float unit, double calm) {
    Formation f;
    f.motions = motions;
    f.spots = points;
    for (size_t i = 0; i < points.size(); i++) {
      f.lights.push_back(light(points[i], skin_of[i], skins[skin_of[i]].spacing));
      f.part_of.push_back(uint8_t(skins[skin_of[i]].entry));
      f.motion_of.push_back(uint8_t(skins[skin_of[i]].motion));
    }
    if (too_much()) return {};
    // Scale the shape until the two closest drones are far enough apart.
    f.closest = closest_in_cycle(f);
    if (!(f.closest > unit * 1e-4f)) return {};
    const float scale = kSpacing * 1.0005f / f.closest;
    Vec3 low{kInfinity, kInfinity, kInfinity}, high{-kInfinity, -kInfinity, -kInfinity};
    const int moments = 32 * most_repeats(f);
    for (int step = 0; step < moments; step++)
      for (int i = 0; i < f.size(); i++) {
        const Vec3 p = f.at(i, double(step) / moments) * scale;
        low = {std::min(low.x, p.x), std::min(low.y, p.y), std::min(low.z, p.z)};
        high = {std::max(high.x, p.x), std::max(high.y, p.y), std::max(high.z, p.z)};
      }
    if (std::max({high.x - low.x, high.y - low.y, high.z - low.z}) > kWidest) return {};
    const Vec3 shift{-(low.x + high.x) / 2, kFloor - low.y, -(low.z + high.z) / 2};
    for (Vec3& p : f.spots) p = p * scale + shift;
    for (Motion& m : f.motions) {
      m.pivot = m.pivot * scale + shift;
      if (m.move == Move::slide) m.amount *= scale;
    }
    f.closest = closest_in_cycle(f);
    if (f.closest < kSpacing) return {};
    find_pace(f, calm);
    return f;
  }

 private:
  // Where a point would be if the part hadn't moved.
  static Vec3 rest_of(const Motion& motion, Vec3 p, double phase) {
    const double turns = motion.repeats * phase + motion.start;
    switch (motion.move) {
      case Move::still: return p;
      case Move::spin: return motion.pivot + rotate(p - motion.pivot, motion.axis, sin_cos(-motion.amount * turns));
      case Move::swing:
        return motion.pivot + rotate(p - motion.pivot, motion.axis, sin_cos(-motion.amount * sin_cos(turns).sin));
      case Move::slide: return p - motion.axis * (motion.amount * sin_cos(turns).sin);
      case Move::pulse:
        return motion.pivot + (p - motion.pivot) * (1 / (1 + motion.amount * (1 - sin_cos(turns).cos) / 2));
    }
    return p;
  }

  // Every use of a surface goes through one of these two, which count the work.
  float look(const Skin& skin, Vec3 p) const {
    looks_ += 1 + skin.surface->effort;
    return skin.surface->distance(p);
  }
  Surface::Sample sampled(const Skin& skin, Spread s) const {
    looks_ += 1 + skin.surface->effort;
    return skin.surface->sample(s.u, s.v);
  }
  mutable int looks_ = 0;

  // The most a point can move per cycle at this distance from the pivot, to skip ahead safely.
  static float top_speed(const Motion& motion, float reach) {
    const float turn = 6.2831853f * motion.repeats, amount = std::abs(motion.amount);
    switch (motion.move) {
      case Move::still: return 0;
      case Move::spin: return turn * reach;
      case Move::swing: return 6.2831853f * amount * turn * reach;
      case Move::slide: return amount * turn;
      case Move::pulse: return amount * turn * reach;
    }
    return 0;
  }

  // How fast the movement can run, and how fast it can start and stop.
  static void find_pace(Formation& f, double calm) {
    if (f.motions.size() < 2) return;
    const int steps = 96 * most_repeats(f);
    // Calls visit(velocity, acceleration) for every drone and step, at one cycle per second.
    const auto watch = [&](auto visit) {
      for (int i = 0; i < f.size(); i++) {
        if (f.motion_of[i] == 0) continue;
        Vec3 before = f.at(i, -1.0 / steps), now = f.at(i, 0);
        for (int k = 1; k <= steps; k++) {
          const Vec3 after = f.at(i, double(k) / steps);
          visit((after - before) * (steps / 2.f), (after - now - (now - before)) * (float(steps) * steps));
          before = now, now = after;
        }
      }
    };
    double sideways = 1e-9, up = 1e-9, down = 1e-9, bend = 1e-9;
    watch([&](Vec3 v, Vec3 a) {
      sideways = std::max(sideways, double(std::sqrt(v.x * v.x + v.z * v.z)));
      up = std::max(up, double(v.y)), down = std::max(down, double(-v.y));
      bend = std::max(bend, double(length(a)));
    });
    // Leaves 3% for what the steps can miss, and some acceleration to start and stop with.
    const double pace = std::min({1 / calm, 0.97 * drone::kSideways / sideways, 0.97 * drone::kUp / up,
                                  0.97 * drone::kDown / down, std::sqrt(0.8 * drone::kAcceleration / bend)});
    double change = 1e3;
    watch([&](Vec3 v, Vec3 a) {
      const double left = 0.97 * drone::kAcceleration - length(a) * pace * pace;
      change = std::min(change, left / std::max(double(length(v)), 1e-9));
    });
    f.pace = pace, f.pace_change = change;
  }
};

// Gives a tube or ring at least this radius. False if it had that already, or is something else.
bool thicken(Part& part, float radius) {
  if (part.kind == Kind::ring) {
    if (part.thickness >= 2 * radius) return false;
    part.thickness = 2 * radius;
    return true;
  }
  if (part.kind != Kind::tube || std::min(part.radius, part.end_radius) >= radius) return false;
  part.radius = std::max(part.radius, radius), part.end_radius = std::max(part.end_radius, radius);
  return true;
}

}  // namespace

std::optional<Formation> form(std::span<const Part> given, int drones) {
  std::vector<Part> parts(given.begin(), given.end());
  Sampler sampler;
  // Moving parts come later in the list of motions, so still parts give way to them.
  for (const Part& part : parts) sampler.add(make_surface(part, 0), part.motion, part.share, part.entry, part.color == Vec3{});
  sampler.measure_reach();
  sampler.measure_visible(0);
  float even = sampler.even_spacing(drones);
  // Lines have little room for drones. A drawing of hardly anything but thin lines would have to be huge, so its lines get
  // thicker until it isn't. In something slim that is filled, like a swordfish, that would only ruin the few lines it has.
  std::vector<char> thin;
  for (const Skin& skin : sampler.skins) thin.push_back(skin.surface->length > 0);
  const auto drawn = [&] {
    float lines = 0, all = 0;
    for (size_t i = 0; i < parts.size(); i++) {
      const float room = sampler.skins[i].room(even);
      all += room, lines += thin[i] ? room : 0;
    }
    return lines > 0.3f * all;
  };
  const float widest = kWide * kApart / kSpacing;
  float thick = 0.5f * sampler.width() / widest;
  for (int k = 0; k < 12 && sampler.width() > widest * even && drawn(); k++, thick *= 1.3f) {
    for (size_t i = 0; i < parts.size(); i++) {
      if (!thicken(parts[i], thick)) continue;
      sampler.skins[i].surface = make_surface(parts[i], 0);
    }
    sampler.measure_reach();
    sampler.measure_visible(0);
    even = sampler.even_spacing(drones);
  }
  for (size_t i = 0; i < parts.size(); i++) sampler.skins[i].surface = make_surface(parts[i], kThin * even);
  sampler.join_wheels(0.9f * even);
  sampler.measure_reach();
  sampler.measure_visible(0.9f * even);
  even = sampler.even_spacing(drones);
  sampler.count(drones);
  const float clearance = 1.02f * sampler.apart(even);
  if (!sampler.place(drones, clearance, even)) return {};
  sampler.relax(clearance, sampler.apart(even));
  auto formation = sampler.finish(even, 3);
  if (!formation) return {};
  for (int i : sampler.skin_of) formation->colors.push_back(parts[i].color);
  return formation;
}

std::optional<Formation> form(const Picture& picture, int drones) {
  Sampler sampler;
  // Flat pictures turn slowly from side to side, which shows that they hang in the sky.
  const Motion sway{Move::swing, {0, 1, 0}, {}, 0.035f, 1, 0};
  sampler.add(make_surface(picture), sway, 1, 0);
  if (sampler.skins[0].surface->area < 16) return {};
  sampler.count(drones);
  const float even = sampler.even_spacing(drones);
  if (!sampler.place(drones, 0, even)) return {};
  sampler.relax(0, sampler.apart(even));
  auto formation = sampler.finish(1, 45);
  if (!formation) return {};
  for (Vec3 p : sampler.points) formation->colors.push_back(picture.color_at(p));
  return formation;
}

float closest_in_cycle(const Formation& f) {
  const int n = f.size();
  std::vector<Vec3> now(f.spots.size()), next(f.spots.size());
  std::vector<std::vector<int>> members(f.motions.size());
  for (int i = 0; i < n; i++) now[i] = f.at(i, 0), members[f.motion_of[i]].push_back(i);
  float closest = closest_pair(now).distance;

  // Drones that move alike keep their distances. A pulse only ever makes them larger than at rest.
  for (const auto& alike : members) {
    std::vector<Vec3> rest;
    for (int i : alike) rest.push_back(f.spots[i]);
    closest = std::min(closest, closest_pair(rest).distance);
  }
  // Other pairs need a closer look. A part that turns all the way round passes a still drone at every angle, so for
  // them only the distance from the axis and the height along it matter.
  std::vector<char> step_through(f.motions.size(), 0);
  std::vector<float> reach_of(f.motions.size(), 0);  // from the motion's pivot, at any time
  for (size_t m = 1; m < f.motions.size(); m++) {
    const Motion& motion = f.motions[m];
    for (int i : members[m]) reach_of[m] = std::max(reach_of[m], length(f.spots[i] - motion.pivot));
    if (motion.move == Move::pulse) reach_of[m] *= 1 + motion.amount;
    if (motion.move == Move::slide) reach_of[m] += std::abs(motion.amount);
    if (motion.move != Move::spin) {
      step_through[m] = !members[m].empty();
      continue;
    }
    const auto around_axis = [&](int i) {
      const Vec3 p = f.spots[i] - motion.pivot;
      const float height = dot(p, motion.axis);
      return Vec3{length(p - motion.axis * height), height, 0};
    };
    std::vector<Vec3> turning;
    for (int i : members[m]) turning.push_back(around_axis(i));
    for (int j : members[0]) {
      const Vec3 q = around_axis(j);
      for (Vec3 p : turning) closest = std::min(closest, length(p - q));
    }
  }
  // Pairs in which both move, or one swings, slides or pulses: short steps that are treated as
  // straight lines, minus the most a path strays from its line.
  const auto needs_steps = [&](int a, int b) {
    if (a == b) return false;
    if (a == 0 || b == 0) return bool(step_through[std::max(a, b)]);
    return length(f.motions[a].pivot - f.motions[b].pivot) < reach_of[a] + reach_of[b] + closest;
  };
  bool any = false;
  for (size_t a = 0; a < members.size(); a++)
    for (size_t b = 0; b < a; b++) any |= !members[a].empty() && !members[b].empty() && needs_steps(int(a), int(b));
  if (!any) return closest;

  const int steps = 128 * most_repeats(f);
  int looked_at = 0;
  for (int step = 0; step < steps; step++) {
    if (closest <= 0 || looked_at > kMostPairs) return 0;
    const double from = double(step) / steps, to = double(step + 1) / steps;
    float longest = 0, curve = 0;
    for (int i = 0; i < n; i++) {
      next[i] = f.at(i, to);
      if (f.motion_of[i] == 0) continue;
      longest = std::max(longest, length(next[i] - now[i]));
      curve = std::max(curve, length(f.at(i, (from + to) / 2) - (now[i] + next[i]) * 0.5f));
    }
    // The path strays most in the middle of a step. A little extra covers uneven speed.
    curve = 1.05f * curve + 2e-4f * longest;
    const float reach = closest + 2 * longest + 2 * curve;
    const Grid grid(now, reach);
    for (int i = 0; i < n; i++) {
      const int mine = f.motion_of[i];
      if (mine == 0) continue;
      grid.around(now[i], [&](int j) {
        looked_at++;
        const int its = f.motion_of[j];
        if ((its != 0 && j < i) || !needs_steps(mine, its)) return;
        const Vec3 d = now[j] - now[i];
        if (dot(d, d) >= reach * reach) return;
        const Vec3 e = next[j] - next[i] - d;
        const float speed = dot(e, e), t = speed > 0 ? std::clamp(-dot(d, e) / speed, 0.f, 1.f) : 0;
        closest = std::min(closest, length(d + e * t) - 2 * curve);
      });
    }
    std::swap(now, next);
  }
  return closest;
}

}  // namespace sky

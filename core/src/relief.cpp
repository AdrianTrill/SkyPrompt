#include "relief.h"

#include <algorithm>
#include <cmath>
#include <limits>

#include "points.h"
#include "safety.h"

namespace sky {
namespace {

constexpr float kInfinity = std::numeric_limits<float>::infinity();
// A drawing gets the form of a ball, a little stretched. But it is cut off before its edge gets so steep that the outline would stand
// alone. So something round is a bit higher than a quarter of its width, and something long, like a leg, is nearly half as high as wide.
constexpr float kStretched = 1.2f, kCut = 0.8f;
constexpr float kSteepest = 1;          // what rests on something only in part comes down like this beside it
constexpr float kLevel = 0.3f;          // drawings that are less than this times the spacing behind each other share a layer
constexpr float kCloser = 0.86f;        // drones may come this much closer, which makes the whole shape up to a sixth larger
constexpr float kFloor = 30, kEye = 5;  // metres between the water and the lowest drone, and the eyes of the audience
constexpr float kAway = 3;              // the audience's distance, compared with the height of the shape over the water
constexpr int kAttempts = 8;
constexpr int kMostPairs = 40'000'000;  // that are looked at. A shape that needs more, perhaps from a stranger's link, stays flat

// Drawings in the same plane that move alike, or a single part with a body of its own.
struct Layer {
  int motion = 0;
  float z = 0;
  bool drawn = false;
  bool solid = false;  // a ball or a thick tube, but no line
  float amount = 1;    // of its bulge
  bool stiff = false;  // moves as a whole
  std::vector<int> drones;
  std::vector<int> passed;  // the drones behind it that it passes at some time, because it moves in another way
};

// Another drone of the same layer, right beside this one.
struct Link {
  int to;
  float weight;
};

Vec3 flat(Vec3 p) { return {p.x, p.y, 0}; }

class Modeller {
 public:
  Modeller(Formation& f, std::span<const Drawing> drawings, std::span<const int> drawing_of, float step, int& work)
      : f_(f), drawings_(drawings), drawing_of_(drawing_of), step_(step), work_(work), spots_(f.spots), motions_(f.motions),
        count_(f.size()), layer_of_drawing_(drawings.size()), widest_(drawings.size(), 0), layer_of_(spots_.size()), links_(spots_.size()),
        below_(spots_.size()), height_(spots_.size(), 0), ahead_(spots_.size(), 0), lift_(spots_.size(), 0), rests_on_(spots_.size(), -1) {}

  std::vector<Vec3> model() {
    find_layers();
    link();
    inflate();
    find_contacts();
    for (int attempt = 0; attempt < kAttempts && pairs_ < kMostPairs; attempt++) {
      stack();
      move();
      // Looking at some moments is quick and finds nearly everything that is too close. Only what passes needs the long proof.
      std::vector<char> crowded = crowded_layers(kCloser);
      if (none(crowded)) {
        const float closest = closest_in_cycle(f_);
        if (closest >= kCloser * f_.closest) {
          f_.closest = closest;
          return facing();
        }
        crowded = crowded_layers(1.1f * kCloser);  // it must be between two of the moments
        if (none(crowded)) crowded.assign(layers_.size(), 1);
      }
      give_way(crowded, attempt > 3);
    }
    f_.spots = spots_, f_.motions = motions_, ahead_.assign(spots_.size(), 0);
    return facing();
  }

 private:
  void find_layers() {
    std::vector<int> order(drawings_.size());
    for (size_t i = 0; i < order.size(); i++) order[i] = int(i);
    std::stable_sort(order.begin(), order.end(), [&](int a, int b) { return drawings_[a].z < drawings_[b].z; });
    for (int i : order) {
      const auto& [surface, motion, z] = drawings_[i];
      const bool drawn = surface->flat() && std::abs(surface->facing().z) > 0.95f;
      int mine = -1;
      for (int k = 0; k < int(layers_.size()) && drawn; k++)
        if (layers_[k].drawn && layers_[k].motion == motion && z - layers_[k].z < kLevel * step_) mine = k;
      if (mine < 0) {
        mine = int(layers_.size());
        Layer& made = layers_.emplace_back();
        made.motion = motion, made.z = z, made.drawn = drawn, made.solid = !surface->flat() && surface->length == 0;
      }
      layer_of_drawing_[i] = mine;
      for (int k = 0; k < 200 && drawn; k++) {
        const Spread s = spread(k);
        work_ += 1 + surface->effort;
        widest_[i] = std::max(widest_[i], surface->border(surface->sample(s.u, s.v).point));
      }
    }
    for (int i = 0; i < count_; i++) layer_of_[i] = layer_of_drawing_[drawing_of_[i]], layer(i).drones.push_back(i);
  }

  void link() {
    const float reach = 1.75f * step_;
    Grid(spots_, reach).pairs([&](int i, int j) {
      const float far = length(spots_[j] - spots_[i]);
      if (layer_of_[i] != layer_of_[j] || far > reach || far < 1e-6f) return;
      links_[i].push_back({j, 1 / far}), links_[j].push_back({i, 1 / far});
    });
  }

  // First every drone gets the height that it would have on a ball as wide as its drawing. Then the air in the balloon pushes
  // everywhere with the same force, which takes out the creases.
  void inflate() {
    constexpr float kForce = kStretched * kStretched;
    std::vector<char> fixed(spots_.size(), 1);
    std::vector<float> square(spots_.size(), 0), size(spots_.size(), 0);  // of its height, and of the drawing around it
    for (int i = 0; i < count_; i++) {
      if (!layer(i).drawn) continue;
      float border = 0;
      for (size_t j = 0; j < drawings_.size(); j++) {
        if (widest_[j] <= 0 || layer_of_drawing_[j] != layer_of_[i]) continue;
        const Surface& surface = *drawings_[j].surface;
        const Vec3 on = surface.nearest(spots_[i]);
        work_ += 2 * surface.effort;
        if (std::abs(on.x - spots_[i].x) + std::abs(on.y - spots_[i].y) > 0.02f * step_) continue;
        const float inside = surface.border(on), left = 1 - std::min(1.f, inside / widest_[j]);
        border = std::max(border, inside), size[i] = std::max(size[i], widest_[j]);
        square[i] = std::max(square[i], kForce * widest_[j] * widest_[j] * (1 - left * left));
      }
      fixed[i] = border < 0.45f * step_ || links_[i].size() < 3;
    }
    for (int round = 0; round < 60; round++)
      for (int i = 0; i < count_; i++) {
        if (links_[i].empty() || !layer(i).drawn) continue;
        float all = 0, sum = 0, sizes = 0;
        for (const Link& link : links_[i]) all += link.weight, sum += link.weight * square[link.to] + kForce / link.weight, sizes += link.weight * size[link.to];
        if (!fixed[i]) square[i] = std::max(0.f, square[i] + 1.4f * (sum / all - square[i]));
        if (round % 3 == 0) size[i] += 0.5f * (sizes / all - size[i]);
      }
    for (int i = 0; i < count_; i++) {
      const float cut = kCut * kStretched * size[i];
      height_[i] = std::sqrt(square[i] + cut * cut) - cut;
    }
  }

  // Which drones are behind each other, as the audience sees them: always, or at some time.
  void find_contacts() {
    const float near = 1.5f * step_;
    std::vector<Vec3> now;
    for (Vec3 p : spots_) now.push_back(flat(p));
    Grid(now, near).pairs([&](int i, int j) {
      pairs_++;
      if (layer_of_[i] == layer_of_[j] || !alike(i, j) || length(now[i] - now[j]) > near) return;
      if (layer_of_[i] < layer_of_[j]) std::swap(i, j);
      below_[i].push_back(j);
    });
    std::vector<std::vector<char>> met(layers_.size());
    for (int moment = 0; moment < moments() && pairs_ < kMostPairs; moment++) {
      for (int i = 0; i < count_; i++) now[i] = flat(f_.at(i, double(moment) / moments()));
      Grid(now, near).pairs([&](int i, int j) {
        pairs_++;
        if (alike(i, j) || length(now[i] - now[j]) > near) return;
        if (layer_of_[i] < layer_of_[j]) std::swap(i, j);
        std::vector<char>& known = met[layer_of_[i]];
        known.resize(spots_.size(), 0);
        if (!known[j]) known[j] = 1, layer(i).passed.push_back(j);
      });
    }
  }

  // Puts the layers on top of each other, from the back to the front.
  void stack() {
    for (const Layer& layer : layers_) {
      float back = kInfinity;
      for (int i : layer.drones) back = std::min(back, spots_[i].z);
      // How far something at height z has to move, so that it rests on the drone j. It uses the room that is there already. And the far
      // side of something solid has to get out of the way too.
      const auto needed = [&](int j, float z) {
        const float gap = z - spots_[j].z;
        if (layer.solid) return ahead_[j] > 0.1f * step_ ? ahead_[j] + step_ - gap : 0;
        return ahead_[j] - std::max(0.f, gap - step_);
      };
      int highest = -1;  // of what it passes
      float lift = 0;
      for (int j : layer.passed) if (const float up = needed(j, back); up > lift) highest = j, lift = up;
      for (int i : layer.drones) {
        rests_on_[i] = highest, lift_[i] = lift;
        for (int j : below_[i]) if (const float up = needed(j, spots_[i].z); up > lift_[i]) rests_on_[i] = j, lift_[i] = up;
      }
      if (layer.stiff) lift_as_a_whole(layer);
      else if (layer.solid) lift_around(layer);
      if (!layer.stiff) lift_beside(layer);
      for (int i : layer.drones) ahead_[i] = lift_[i] + layer.amount * height_[i];
    }
  }
  // A stem that only begins in front of an apple comes down slowly above it, or it would be torn in two.
  void lift_beside(const Layer& layer) {
    bool higher = true;
    for (int round = 0; higher && round < 60; round++) {
      higher = false;
      for (int i : layer.drones)
        for (const Link& link : links_[i]) {
          const float up = lift_[link.to] - kSteepest / link.weight;
          if (up > lift_[i] + 1e-3f * step_) lift_[i] = up, rests_on_[i] = rests_on_[link.to], higher = true;
        }
    }
  }
  void lift_as_a_whole(const Layer& layer) {
    if (layer.drones.empty()) return;
    int most = layer.drones[0];
    for (int i : layer.drones) if (lift_[i] > lift_[most]) most = i;
    for (int i : layer.drones) lift_[i] = lift_[most], rests_on_[i] = rests_on_[most];
  }
  // A thick tube follows what it lies on, but stays as round as it is: what lifts its far side lifts all the way around it.
  void lift_around(const Layer& layer) {
    float back = kInfinity, front = -kInfinity;
    for (int i : layer.drones) back = std::min(back, spots_[i].z), front = std::max(front, spots_[i].z);
    std::vector<std::pair<float, int>> next(layer.drones.size());
    for (float way = back; way < front + step_; way += step_) {
      for (size_t k = 0; k < next.size(); k++) {
        const int i = layer.drones[k];
        next[k] = {lift_[i], rests_on_[i]};
        for (const Link& link : links_[i]) if (lift_[link.to] > next[k].first) next[k] = {lift_[link.to], rests_on_[link.to]};
      }
      for (size_t k = 0; k < next.size(); k++) lift_[layer.drones[k]] = next[k].first, rests_on_[layer.drones[k]] = next[k].second;
    }
  }

  // Everything gets closer to the audience and a little smaller, so that it looks as large as before. What moves keeps its form, or
  // wheels would wobble, so it gets smaller as a whole.
  void move() {
    Vec3 low{kInfinity, kInfinity, 0}, high{-kInfinity, -kInfinity, 0};
    for (Vec3 p : spots_) low = {std::min(low.x, p.x), std::min(low.y, p.y), 0}, high = {std::max(high.x, p.x), std::max(high.y, p.y), 0};
    const float metre = f_.closest / kSpacing;
    const Vec3 eye{(low.x + high.x) / 2, low.y - (kFloor - kEye) * metre, kAway * (high.y - low.y + kFloor * metre)};
    const auto seen = [&](Vec3 p, float by) {
      const float way = by / std::max(eye.z - p.z, 1e-3f);
      return Vec3{p.x + way * (eye.x - p.x), p.y + way * (eye.y - p.y), p.z};
    };
    std::vector<float> average(motions_.size(), 0);
    std::vector<int> members(motions_.size(), 0);
    for (int i = 0; i < count_; i++) average[f_.motion_of[i]] += ahead_[i], members[f_.motion_of[i]]++;
    for (size_t m = 1; m < motions_.size(); m++)
      if (members[m] > 0) average[m] /= float(members[m]), f_.motions[m].pivot = seen(motions_[m].pivot, average[m]);
    for (int i = 0; i < count_; i++) {
      f_.spots[i] = seen(spots_[i], f_.motion_of[i] ? average[f_.motion_of[i]] : ahead_[i]);
      f_.spots[i].z += ahead_[i];
    }
  }

  static bool none(std::span<const char> layers) { return std::find(layers.begin(), layers.end(), 1) == layers.end(); }

  // The layers in which drones get too close to each other, and those that they rest on. `share` is of the distance in the flat drawing.
  std::vector<char> crowded_layers(float share) {
    std::vector<char> crowded(layers_.size(), 0);
    std::vector<Vec3> now(spots_.size());
    const float close = share * f_.closest;
    const int steps = std::max(1, 2 * moments());
    for (int k = 0; k < steps; k++) {
      for (int i = 0; i < count_; i++) now[i] = f_.at(i, double(k) / steps);
      Grid(now, close).pairs([&](int i, int j) {
        pairs_++;
        if (length(now[i] - now[j]) >= close) return;
        for (int drone : {i, j}) for (; drone >= 0; drone = rests_on_[drone]) crowded[layer_of_[drone]] = 1;
      });
    }
    return crowded;
  }

  // In a crowded layer, what is solid moves as a whole from now on. If everything does that already, the drawings get flatter there.
  void give_way(std::span<const char> crowded, bool flat) {
    bool stiffer = false;
    for (size_t k = 0; k < layers_.size(); k++)
      if (crowded[k] && layers_[k].solid && !layers_[k].stiff) layers_[k].stiff = stiffer = true;
    for (size_t k = 0; k < layers_.size() && !stiffer; k++)
      if (crowded[k]) layers_[k].amount *= flat ? 0 : 0.5f;
  }

  // Where the surface faces at every drone, from how high its neighbours are.
  std::vector<Vec3> facing() {
    std::vector<Vec3> normals(spots_.size());
    const auto height = [&](int i) { return ahead_[i] + (1 - layer(i).amount) * height_[i]; };
    for (int i = 0; i < count_; i++) {
      if (!layer(i).drawn) continue;
      float xx = 1e-6f, xy = 0, yy = 1e-6f, xz = 0, yz = 0;
      for (const Link& link : links_[i]) {
        const Vec3 apart = spots_[link.to] - spots_[i];
        const float up = height(link.to) - height(i);
        xx += apart.x * apart.x, xy += apart.x * apart.y, yy += apart.y * apart.y, xz += apart.x * up, yz += apart.y * up;
      }
      const float area = xx * yy - xy * xy;
      const bool known = links_[i].size() >= 3 && area > 1e-9f;
      normals[i] = known ? normalize({(xy * yz - yy * xz) / area, (xy * xz - xx * yz) / area, 1}) : Vec3{0, 0, 1};
    }
    return normals;
  }

  Layer& layer(int drone) { return layers_[layer_of_[drone]]; }
  bool alike(int i, int j) const { return f_.motion_of[i] == f_.motion_of[j]; }
  // That are looked at in one cycle of the movement.
  int moments() const {
    int most = 1;
    for (const Motion& motion : motions_) most = std::max(most, motion.repeats);
    return motions_.size() > 1 ? 16 * most : 0;
  }

  Formation& f_;
  std::span<const Drawing> drawings_;
  std::span<const int> drawing_of_;
  float step_;
  int& work_;
  int pairs_ = 0;
  const std::vector<Vec3> spots_;      // before anything moved, as the pivots in motions_
  const std::vector<Motion> motions_;
  int count_;
  std::vector<Layer> layers_;          // from the back to the front
  std::vector<int> layer_of_drawing_;
  std::vector<float> widest_;          // the farthest from its outline that a point of a drawing can be
  std::vector<int> layer_of_;
  std::vector<std::vector<Link>> links_;
  std::vector<std::vector<int>> below_;  // the drones behind this one that always stay there
  std::vector<float> height_;          // over its own layer, if that is as round as it can be
  std::vector<float> ahead_, lift_;    // how far it moves towards the audience, and how much of that is because of what it rests on
  std::vector<int> rests_on_;
};

}  // namespace

std::vector<Vec3> raise(Formation& formation, std::span<const Drawing> drawings, std::span<const int> drawing_of, float step, int& work) {
  return Modeller(formation, drawings, drawing_of, step, work).model();
}

}  // namespace sky

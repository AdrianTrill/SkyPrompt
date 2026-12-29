#include "assign.h"

#include <algorithm>
#include <limits>

// Every spot gets a price. A drone's value for a spot is its squared distance minus that price.
//
// 1. A small sample of the drones is solved first. Its prices are a good start for everyone.
// 2. An auction improves the prices: drones bid for their best spot, in rounds of shrinking step.
// 3. Bids without a step give many drones a spot that is exactly their best one.
// 4. Shortest augmenting paths place the remaining drones and reach the exact optimum.
// 5. The final prices also give a lower bound on every possible assignment. If it equals our
//    total, the result is proven optimal.
//
// After step 1, prices only go down, so a spot's value only ever gets worse. Each drone can
// therefore keep a short list of its best spots, plus a limit that all other spots are known to
// be above. While the answer lies below that limit, the list gives exactly what a full scan would.

namespace sky {
namespace {

constexpr double kInfinity = std::numeric_limits<double>::infinity();
constexpr int kFirstList = 24, kLongestList = 160;
constexpr int kSample = 8, kSampleFrom = 256;  // solve 1 in 8 drones first, if there are enough
constexpr double kShrink = 8, kLastStep = 3e-6;
constexpr int kSettleBids = 4;  // per drone
constexpr int kSpare = 3;       // lets a scan always work on four spots at a time

struct Points {
  std::vector<double> x, y, z;
  double centre[3] = {};

  explicit Points(int n) : x(n + kSpare), y(n + kSpare), z(n + kSpare) {}
  double squared(int i) const { return x[i] * x[i] + y[i] * y[i] + z[i] * z[i]; }
};

// Moving either set of points as a whole changes every total equally, so centring is free and
// keeps the numbers small.
Points centred(std::span<const Vec3> points) {
  const int n = int(points.size());
  Points out(n);
  for (Vec3 p : points) out.centre[0] += p.x, out.centre[1] += p.y, out.centre[2] += p.z;
  for (double& c : out.centre) c /= std::max(n, 1);
  for (int i = 0; i < n; i++) {
    out.x[i] = points[i].x - out.centre[0];
    out.y[i] = points[i].y - out.centre[1];
    out.z[i] = points[i].z - out.centre[2];
  }
  return out;
}

using Pair = double __attribute__((vector_size(16)));
Pair load(const double* p) {
  Pair out;
  __builtin_memcpy(&out, p, sizeof out);
  return out;
}

struct ShortList {
  int size = 0;
  double limit = -kInfinity;  // every spot not on the list has at least this value
  double width = 0;           // how far above the best value the last rebuild looked
  int target = kFirstList;    // grows when the list keeps running out, e.g. when many spots tie
  int uses = 0;
  int spot[kLongestList];
  double cost[kLongestList];
};

struct Best {
  int spot = 0;
  double value = kInfinity, second = kInfinity;
};

struct QueueItem {
  double distance;
  int id;  // a spot, or ~drone: "spots off this drone's list may matter from here on"
};
bool later(const QueueItem& a, const QueueItem& b) {
  return a.distance > b.distance || (a.distance == b.distance && a.id > b.id);
}

class Solver {
 public:
  Solver(int n, const Points& from, const Points& to)
      : n_(n), a_(from), b_(to), price_(n + kSpare, 0.0), value_(n + kSpare), sorting_(n), lists_(n), found_(n) {
    std::fill(price_.begin() + n_, price_.end(), -kInfinity);  // spares must never win a scan
    for (int i = 0; i < n_; i++) spread_ = std::max({spread_, a_.squared(i), b_.squared(i)});
    rounding_ = spread_ * 1e-13;
  }

  std::vector<int> solve() {
    spot_of_.assign(n_, -1);
    drone_at_.assign(n_, -1);
    drone_price_.assign(n_, 0);
    if (n_ < 2) {
      if (n_ == 1) spot_of_[0] = 0, drone_price_[0] = cost(0, 0);
      return spot_of_;
    }
    auction(n_ < kSampleFrom ? spread_ / 2 : start_from_sample());
    settle();
    distance_.assign(n_, kInfinity);
    reached_from_.assign(n_, -1);
    settled_.assign(n_, 0);
    drone_distance_.assign(n_, 0);
    for (int i = 0; i < n_; i++)
      if (spot_of_[i] < 0) augment(i);
    return spot_of_;
  }

  // For any prices, each drone pays at least its best value, so no assignment can cost less.
  double lower_bound() {
    double sum = 0;
    for (int i = 0; i < n_; i++) sum += scan(i) + price_[i] + a_.squared(i) + b_.squared(i);
    return sum;
  }

 private:
  // |a-b|² = |a|² + |b|² - 2ab, and only -2ab depends on who flies where.
  double cost(int i, int j) const {
    return -2 * a_.x[i] * b_.x[j] + -2 * a_.y[i] * b_.y[j] + -2 * a_.z[i] * b_.z[j];
  }

  // Fills value_ for one drone and every spot. Returns the lowest.
  double scan(int i) {
    const double fx = -2 * a_.x[i], fy = -2 * a_.y[i], fz = -2 * a_.z[i];
    const Pair x{fx, fx}, y{fy, fy}, z{fz, fz};
    Pair low{kInfinity, kInfinity}, low2 = low;
    const auto two = [&](int j, Pair& lowest) {
      const Pair h = x * load(&b_.x[j]) + y * load(&b_.y[j]) + z * load(&b_.z[j]) - load(&price_[j]);
      __builtin_memcpy(&value_[j], &h, sizeof h);
      lowest = h < lowest ? h : lowest;
    };
    for (int j = 0; j < n_; j += 4) two(j, low), two(j + 2, low2);
    low = low2 < low ? low2 : low;
    return std::min(low[0], low[1]);
  }

  void refill(int i) {
    ShortList& list = lists_[i];
    if (list.uses < 4) list.target = std::min(list.target * 2, kLongestList);
    list.uses = 0;
    list.limit = scan(i) + list.width;
    int count = 0;
    for (int j = 0; j < n_; j++) {
      found_[count] = j;
      count += value_[j] <= list.limit;
    }
    if (count > 2 * list.target) list.width *= 0.6;
    if (count < list.target) list.width = list.width * 1.5 + 1e-9;
    if (count > list.target) {
      for (int k = 0; k < count; k++) sorting_[k] = value_[found_[k]];
      std::nth_element(sorting_.begin(), sorting_.begin() + list.target - 1, sorting_.begin() + count);
      list.limit = sorting_[list.target - 1];
    }
    list.size = 0;
    for (int k = 0; k < count && list.size < list.target; k++) {
      if (value_[found_[k]] > list.limit) continue;
      list.spot[list.size] = found_[k];
      list.cost[list.size++] = cost(i, found_[k]);
    }
  }

  Best best(int i) {
    ShortList& list = lists_[i];
    list.uses++;
    for (;;) {
      Best b;
      for (int k = 0; k < list.size; k++) {
        const double value = list.cost[k] - price_[list.spot[k]];
        if (value < b.value) b = {list.spot[k], value, b.value};
        else if (value < b.second) b.second = value;
      }
      if (b.second <= list.limit) return b;
      refill(i);
    }
  }

  // Returns the step to start the auction with: a few times the sample's squared spacing.
  double start_from_sample() {
    const int m = n_ / kSample;
    Points some_from(m), some_to(m);
    const auto pick = [&](const Points& all, Points& some, int k) {
      const size_t i = size_t(k) * n_ / m;
      some.x[k] = all.x[i], some.y[k] = all.y[i], some.z[k] = all.z[i];
    };
    for (int k = 0; k < m; k++) pick(a_, some_from, k), pick(b_, some_to, k);
    Solver sample(m, some_from, some_to);
    sample.solve();
    // Every spot starts at the price that makes it just acceptable to the most interested drone.
    std::fill(price_.begin(), price_.begin() + n_, kInfinity);
    for (int k = 0; k < m; k++) {
      const double x = -2 * some_from.x[k], y = -2 * some_from.y[k], z = -2 * some_from.z[k];
      for (int j = 0; j < n_; j++)
        price_[j] = std::min(price_[j], x * b_.x[j] + y * b_.y[j] + z * b_.z[j] - sample.drone_price_[k]);
    }
    return 4 * spread_ / m;
  }

  void auction(double first_step) {
    for (ShortList& list : lists_) list.width = first_step / 8;
    const double last_step = std::max(spread_ * kLastStep, 1e-9);
    std::vector<int> owner(n_), waiting;
    for (double step = first_step;; step = std::max(step / kShrink, last_step)) {
      std::fill(owner.begin(), owner.end(), -1);
      for (int i = n_ - 1; i >= 0; i--) waiting.push_back(i);
      while (!waiting.empty()) {
        const int i = waiting.back();
        waiting.pop_back();
        const Best b = best(i);
        price_[b.spot] -= b.second - b.value + step;
        if (owner[b.spot] >= 0) waiting.push_back(owner[b.spot]);
        owner[b.spot] = i;
      }
      if (step <= last_step) return;
    }
  }

  // The price drops just enough to make the spot the drone's exact best. Ties could go round
  // forever, so the number of bids is limited.
  void settle() {
    std::vector<int> waiting(n_);
    for (int i = 0; i < n_; i++) waiting[i] = n_ - 1 - i;
    for (int bids = kSettleBids * n_; bids > 0 && !waiting.empty(); bids--) {
      const int i = waiting.back();
      waiting.pop_back();
      const Best b = best(i);
      price_[b.spot] -= b.second - b.value;
      if (drone_at_[b.spot] >= 0) {
        spot_of_[drone_at_[b.spot]] = -1;
        waiting.push_back(drone_at_[b.spot]);
      }
      drone_at_[b.spot] = i, spot_of_[i] = b.spot;
    }
    for (int i = 0; i < n_; i++) {
      drone_price_[i] = best(i).value;
      const int j = spot_of_[i];
      if (j >= 0 && cost(i, j) - price_[j] > drone_price_[i] + rounding_) spot_of_[i] = drone_at_[j] = -1;
    }
  }

  void push(QueueItem item) {
    queue_.push_back(item);
    std::push_heap(queue_.begin(), queue_.end(), later);
  }

  void offer(int drone, int spot, double value) {
    if (settled_[spot]) return;  // rounding must never reopen a finished spot
    const double d = drone_distance_[drone] + value - drone_price_[drone];
    if (d >= distance_[spot] || d >= bound_) return;
    if (distance_[spot] == kInfinity) touched_.push_back(spot);
    distance_[spot] = d;
    reached_from_[spot] = drone;
    if (drone_at_[spot] < 0) bound_ = d;
    push({d, spot});
  }

  void reach(int drone, double distance) {
    drone_distance_[drone] = distance;
    const ShortList& list = lists_[drone];
    for (int k = 0; k < list.size; k++) offer(drone, list.spot[k], list.cost[k] - price_[list.spot[k]]);
    const double rest = distance + list.limit - drone_price_[drone];
    if (rest < bound_) push({rest, ~drone});
  }

  // Dijkstra from a drone without a spot to the nearest free spot, through reassignments.
  void augment(int start) {
    queue_.clear(), touched_.clear(), order_.clear();
    bound_ = kInfinity;
    reach(start, 0);
    int end = -1;
    while (end < 0) {
      std::pop_heap(queue_.begin(), queue_.end(), later);
      const QueueItem item = queue_.back();
      queue_.pop_back();
      if (item.id < 0) {
        scan(~item.id);
        for (int j = 0; j < n_; j++) offer(~item.id, j, value_[j]);
        continue;
      }
      if (settled_[item.id] || item.distance > distance_[item.id]) continue;
      settled_[item.id] = 1;
      order_.push_back(item.id);
      if (drone_at_[item.id] < 0) end = item.id;
      else reach(drone_at_[item.id], item.distance);
    }
    const double length = distance_[end];
    drone_price_[start] += length;
    for (int j : order_) {
      if (j == end) continue;
      price_[j] -= length - distance_[j];
      drone_price_[drone_at_[j]] += length - distance_[j];
    }
    for (int j = end, i = -1; i != start;) {
      i = reached_from_[j];
      drone_at_[j] = i;
      std::swap(spot_of_[i], j);
    }
    for (int j : touched_) distance_[j] = kInfinity, settled_[j] = 0;
  }

  int n_;
  const Points &a_, &b_;
  double spread_ = 0, rounding_ = 0;
  std::vector<double> price_, value_, sorting_;
  std::vector<ShortList> lists_;
  std::vector<int> found_;

  std::vector<int> spot_of_, drone_at_, reached_from_, touched_, order_;
  std::vector<double> drone_price_, drone_distance_, distance_;
  std::vector<char> settled_;
  std::vector<QueueItem> queue_;
  double bound_ = kInfinity;
};

}  // namespace

Assignment assign(std::span<const Vec3> from, std::span<const Vec3> to) {
  const int n = int(std::min(from.size(), to.size()));
  const Points a = centred(from.first(n)), b = centred(to.first(n));
  Solver solver(n, a, b);
  Assignment result;
  result.goal_of = solver.solve();
  result.proven_minimum = solver.lower_bound();
  for (int k = 0; k < 3; k++) result.proven_minimum += n * (a.centre[k] - b.centre[k]) * (a.centre[k] - b.centre[k]);
  for (int i = 0; i < n; i++) {
    const Vec3 p = from[i], q = to[result.goal_of[i]];
    const double x = double(p.x) - q.x, y = double(p.y) - q.y, z = double(p.z) - q.z;
    result.total += x * x + y * y + z * z;
  }
  return result;
}

}  // namespace sky

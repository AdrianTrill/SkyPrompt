// Watches whole shows only through the positions, like an audience would, and checks them against
// what real drones can do.
#include "show.h"

#include <algorithm>
#include <cmath>

#include "assign.h"
#include "check.h"
#include "drone.h"
#include "safety.h"

using namespace sky;

static Formation planned(const std::vector<Vec3>& from, Formation f) {
  std::vector<Vec3> goals(f.size());
  for (int i = 0; i < f.size(); i++) goals[i] = f.at(i, 0);
  const Formation before = f;
  const auto order = assign(from, goals).goal_of;
  for (int i = 0; i < f.size(); i++) f.spots[i] = before.spots[order[i]], f.motion_of[i] = before.motion_of[order[i]];
  return f;
}

struct Watcher {
  static constexpr double kStep = 0.02;
  Show& show;
  std::vector<Vec3> before{}, now = show.positions();
  double sideways = 0, up = 0, down = 0, acceleration = 0;
  float closest_flying = 1e9f, closest_hovering = 1e9f;

  void step() {
    const bool was_flying = show.flying();
    show.advance(kStep);
    const auto& next = show.positions();
    if (!before.empty())
      for (size_t i = 0; i < now.size(); i++) {
        const Vec3 v = (next[i] - now[i]) * float(1 / kStep), last = (now[i] - before[i]) * float(1 / kStep);
        sideways = std::max(sideways, double(std::hypot(v.x, v.z)));
        up = std::max(up, double(v.y)), down = std::max(down, double(-v.y));
        acceleration = std::max(acceleration, double(length(v - last)) / kStep);
      }
    before = now, now = next;
    float& closest = was_flying || show.flying() ? closest_flying : closest_hovering;
    closest = std::min(closest, closest_pair(now).distance);
  }
  void run(double seconds) {
    for (double t = 0; t < seconds; t += kStep) step();
  }
  void run_until_arrival(int flights) {
    for (int k = 0; k < 10000 && (show.flights() < flights || show.flying()); k++) step();
    CHECK(show.flights() == flights && !show.flying());
  }
};

int main() {
  constexpr int kDrones = 400;
  const Motion spin{Move::spin, {0, 0, 1}, {0, 0, 0}, -1, 1, 0}, flap{Move::swing, {0, 0, 1}, {0.3f, 0, 0}, 0.12f, 1, 0};
  std::vector<Part> wheel(2), bird(3);
  wheel[0].kind = Kind::ring, wheel[0].frame = {{1, 0, 0}, {0, 0, 1}, {0, -1, 0}}, wheel[0].radius = 1, wheel[0].thickness = 0.2f, wheel[0].motion = spin, wheel[0].share = 3;
  wheel[1].kind = Kind::tube, wheel[1].line = {{0, 0, 0.5f}, {0, 2, 0.5f}}, wheel[1].radius = wheel[1].end_radius = 0.1f;
  bird[0].size = {0.6f, 0.6f, 2}, bird[0].share = 2;
  bird[1].kind = Kind::panel, bird[1].corners = {{0.3f, 0, -0.5f}, {2, 0, -0.3f}, {0.3f, 0, 0.6f}}, bird[1].motion = flap;
  bird[2] = bird[1];
  for (Vec3& p : bird[2].corners) p.x = -p.x;
  bird[2].motion.pivot.x *= -1, bird[2].motion.amount *= -1;
  const auto first = form(wheel, kDrones), second = form(bird, kDrones);
  CHECK(first && second);
  if (!first || !second) return finish();

  Show show(kDrones);
  Watcher watcher{show};
  CHECK(closest_pair(show.positions()).distance >= kSpacing);
  show.fly(planned(show.stop(), *first));
  watcher.run_until_arrival(1);
  watcher.run(40);
  show.fly(planned(show.stop(), *second));
  watcher.run_until_arrival(2);
  watcher.run(25);

  // Asked in the middle of a flight, the drones finish it first and then leave.
  show.fly(planned(show.stop(), *first));
  while (show.flights() < 3 || show.flown() < 0.5) watcher.step();
  show.fly(planned(show.stop(), *second));
  CHECK(show.flights() == 3);
  watcher.run_until_arrival(4);

  // A flight is called off if the drones are stopped again before it begins.
  watcher.run(6);
  show.fly(planned(show.stop(), *first));
  show.stop();
  watcher.run(6);
  CHECK(show.flights() == 4 && !show.flying());
  const auto still = show.positions();
  watcher.run(1);
  CHECK(show.positions() == still, "stopped drones must not move");
  show.carry_on();
  watcher.run(3);
  CHECK(show.positions() != still, "the movement must continue");
  show.fly(planned(show.stop(), *first));
  show.drop_next();
  watcher.run(8);
  const auto now = show.positions();
  watcher.run(1);
  CHECK(show.flights() == 4 && show.positions() != now, "without the next flight, the movement must continue");

  // On a slow computer a frame can take a second. The flight must still start exactly where it was planned from.
  Show slow(kDrones);
  float strayed = 0;
  for (int k = 0; k < 30; k++) {
    for (int wait = 0; wait < 2 + k % 5; wait++) slow.advance(0.3 + 0.13 * (k % 7));
    const std::vector<Vec3> start = slow.stop();
    const Formation next = planned(start, k % 2 ? *second : *first);
    slow.fly(next);
    while (slow.flights() < k + 1 || slow.flying()) {
      slow.advance(1.25);
      if (slow.flights() != k + 1 || !slow.flying()) continue;
      for (int i = 0; i < kDrones; i++)
        strayed = std::max(strayed, length(slow.positions()[i] - (start[i] + (next.at(i, 0) - start[i]) * float(slow.flown()))));
    }
  }
  CHECK(strayed < 1e-3f, "a drone was %.2f m beside its planned path", strayed);

  std::printf("fastest %.2f m/s sideways, %.2f up, %.2f down, %.2f m/s²; closest %.3f m flying, %.3f m hovering\n",
              watcher.sideways, watcher.up, watcher.down, watcher.acceleration, watcher.closest_flying, watcher.closest_hovering);
  // Positions are rounded to about 0.01 mm, which shows up as a little noise in the acceleration.
  CHECK(watcher.sideways <= drone::kSideways * 1.001);
  CHECK(watcher.up <= drone::kUp * 1.001 && watcher.down <= drone::kDown * 1.001);
  CHECK(watcher.acceleration <= drone::kAcceleration * 1.03);
  CHECK(watcher.closest_flying >= kSpacing / std::sqrt(2.f) - 1e-3f);
  CHECK(watcher.closest_hovering >= kSpacing);
  return finish();
}

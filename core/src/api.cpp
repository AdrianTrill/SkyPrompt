// The core as plain C functions, called by the browser (WebAssembly) and by Python (ctypes).
//
// Forming and planning happen in a web worker, the show runs next to the renderer. Both load this
// same code. Pointers stay valid until the next call that changes what they point to.

#include <algorithm>
#include <memory>

#include "assign.h"
#include "formation.h"
#include "safety.h"
#include "show.h"

#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#define SKY_API extern "C" EMSCRIPTEN_KEEPALIVE
#else
#define SKY_API extern "C" __attribute__((visibility("default")))
#endif

using sky::Formation, sky::Motion, sky::Vec3;

namespace {

constexpr int kMaxDrones = 10000, kMaxImage = 1024, kMotionFloats = 10;

Formation formation;
sky::Assignment assignment;
sky::Approach planned, unplanned;
std::vector<Vec3> positions, goals;
std::vector<float> motions, crash_of, crash_times;
std::unique_ptr<sky::Show> show;

const float* floats(const std::vector<Vec3>& v) { return v.empty() ? nullptr : &v[0].x; }
std::span<const Vec3> points(const float* xyz, int count) { return {reinterpret_cast<const Vec3*>(xyz), size_t(count)}; }

int keep(std::optional<Formation> made) {
  formation = made ? std::move(*made) : Formation{};
  motions.clear();
  for (const Motion& m : formation.motions)
    motions.insert(motions.end(), {float(int(m.move)), m.axis.x, m.axis.y, m.axis.z, m.pivot.x, m.pivot.y,
                                   m.pivot.z, m.amount, float(m.repeats), m.start});
  return formation.size();
}

}  // namespace

// --- Forming a shape. Both return the number of drones, or 0 if the shape was refused.

SKY_API int sky_form_parts(const float* numbers, int count, int drones) {
  const auto parts = drones > 0 && drones <= kMaxDrones ? sky::read_parts(numbers, count) : std::nullopt;
  return keep(parts ? sky::form(*parts, drones) : std::nullopt);
}
SKY_API int sky_form_picture(const uint8_t* rgba, int width, int height, int drones) {
  const bool fine = std::min(width, height) > 1 && std::max(width, height) <= kMaxImage && drones > 0 && drones <= kMaxDrones;
  return keep(fine ? sky::form(sky::Picture{width, height, rgba}, drones) : std::nullopt);
}
SKY_API const float* sky_spots() { return floats(formation.spots); }
// Where the movement begins, which is where a flight ends. Not always the spots: a part can start halfway.
SKY_API const float* sky_beginning() {
  goals.resize(formation.size());
  for (int i = 0; i < formation.size(); i++) goals[i] = formation.at(i, 0);
  return floats(goals);
}
SKY_API const float* sky_colors() { return floats(formation.colors); }
SKY_API const float* sky_lights() { return formation.lights.data(); }
SKY_API const uint8_t* sky_part_of() { return formation.part_of.data(); }
SKY_API const uint8_t* sky_motion_of() { return formation.motion_of.data(); }
SKY_API const float* sky_motions() { return motions.data(); }
SKY_API int sky_motion_count() { return int(motions.size()) / kMotionFloats; }
SKY_API double sky_pace() { return formation.pace; }
SKY_API double sky_pace_change() { return formation.pace_change; }
SKY_API float sky_closest_in_shape() { return formation.closest; }

// --- Planning a flight from where the drones are to the formation. Puts the formation in drone
// order, so that spot i belongs to drone i. Returns the number of near-crashes, which is 0 when
// both ends are kSpacing apart, or -1 if there is no formation for this many drones.

SKY_API int sky_plan(const float* from, int drones) {
  if (drones != formation.size() || drones == 0) return -1;
  const auto start = points(from, drones);
  goals.resize(drones);
  for (int i = 0; i < drones; i++) goals[i] = formation.at(i, 0);
  assignment = sky::assign(start, goals);
  unplanned = sky::closest_in_flight(start, goals);
  const Formation before = formation;
  for (int i = 0; i < drones; i++) {
    const int j = assignment.goal_of[i];
    formation.spots[i] = before.spots[j], formation.lights[i] = before.lights[j];
    formation.colors[i] = before.colors[j], formation.motion_of[i] = before.motion_of[j];
    formation.part_of[i] = before.part_of[j];
  }
  for (int i = 0; i < drones; i++) goals[i] = formation.at(i, 0);
  planned = sky::closest_in_flight(start, goals);
  return planned.close_pairs;
}
// The same flight without the planner: every drone takes the spot that has its number. Returns how many pairs nearly crash.
SKY_API int sky_plan_nothing(const float* from, int drones) {
  if (drones != formation.size() || drones == 0) return -1;
  const auto start = points(from, drones);
  goals.resize(drones);
  for (int i = 0; i < drones; i++) goals[i] = formation.at(i, 0);
  planned = unplanned = sky::closest_in_flight(start, goals);
  assignment = {};
  crash_of.assign(drones, 2), crash_times.clear();
  for (const auto& [at, a, b] : sky::near_crashes(start, goals)) {
    crash_times.push_back(at);
    for (int i : {a, b}) crash_of[i] = std::min(crash_of[i], at);
  }
  return int(crash_times.size());
}
// When every drone nearly crashes for the first time, as a share of the flight, or 2 if it never does.
SKY_API const float* sky_crash_of() { return crash_of.data(); }
// When every near-crash begins, the first one first.
SKY_API const float* sky_crash_times() { return crash_times.data(); }

SKY_API double sky_total() { return assignment.total; }
SKY_API double sky_proven_minimum() { return assignment.proven_minimum; }
SKY_API float sky_closest_in_flight() { return planned.closest; }
SKY_API int sky_unplanned_close_pairs() { return unplanned.close_pairs; }

// --- The planner on its own, for tests and measurements.

SKY_API double sky_assign(const float* from, const float* to, int count, int* goal_of) {
  const auto result = sky::assign(points(from, count), points(to, count));
  std::copy(result.goal_of.begin(), result.goal_of.end(), goal_of);
  assignment = result;
  return result.total;
}
SKY_API int sky_check_flight(const float* from, const float* to, int count, float* closest) {
  const auto result = sky::closest_in_flight(points(from, count), points(to, count));
  *closest = result.closest;
  return result.close_pairs;
}

// --- The show.

SKY_API const float* sky_launch_pad(int drones) {
  positions = sky::launch_pad(std::clamp(drones, 0, kMaxDrones));
  return floats(positions);
}
SKY_API void sky_show_begin(int drones) { show = std::make_unique<sky::Show>(std::clamp(drones, 1, kMaxDrones)); }
SKY_API void sky_show_fly(const float* spots, const uint8_t* motion_of, const float* motion_numbers, int motion_count,
                          double pace, double pace_change) {
  Formation next;
  const size_t drones = show->positions().size();
  next.spots.assign(reinterpret_cast<const Vec3*>(spots), reinterpret_cast<const Vec3*>(spots) + drones);
  next.motion_of.assign(motion_of, motion_of + drones);
  for (int i = 0; i < motion_count; i++) {
    const float* m = motion_numbers + i * kMotionFloats;
    next.motions.push_back({sky::Move(int(m[0])), {m[1], m[2], m[3]}, {m[4], m[5], m[6]}, m[7], int(m[8]), m[9]});
  }
  next.pace = pace, next.pace_change = pace_change;
  show->fly(std::move(next));
}
SKY_API void sky_show_advance(double seconds) { show->advance(seconds); }
SKY_API const float* sky_show_stop() { return floats(show->stop()); }
SKY_API void sky_show_carry_on() { show->carry_on(); }
SKY_API void sky_show_drop_next() { show->drop_next(); }
SKY_API const float* sky_show_positions() { return floats(show->positions()); }
SKY_API int sky_show_flying() { return show->flying(); }
SKY_API int sky_show_flights() { return show->flights(); }
SKY_API double sky_show_flown() { return show->flown(); }
SKY_API float sky_show_closest() { return sky::closest_pair(show->positions()).distance; }

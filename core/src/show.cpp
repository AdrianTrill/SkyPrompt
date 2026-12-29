#include "show.h"

#include <algorithm>
#include <cmath>

#include "drone.h"
#include "safety.h"

namespace sky {

// The speed follows 3t² - 2t³ between two values, so its steepest slope is 1.5 times the average.
constexpr double kSteepest = 1.5;

double Pace::Leg::speed(double time) const {
  const double t = seconds > 0 ? time / seconds : 1;
  return from + (to - from) * t * t * (3 - 2 * t);
}

double Pace::Leg::distance(double time) const {
  const double t = seconds > 0 ? time / seconds : 0;
  return seconds * (from * t + (to - from) * t * t * t * (1 - t / 2));
}

void Pace::add(double seconds, double from, double to) {
  if (seconds > 0) legs_.push_back({seconds, from, to});
}

void Pace::go(double goal, double top_speed, double acceleration) {
  start_ = value(), goal_ = goal, acceleration_ = acceleration;
  legs_.clear(), leg_ = 0, time_ = 0;
  const double distance = goal_ - start_;
  if (distance <= 0) return;
  const double speed = std::min(top_speed, std::sqrt(distance * acceleration / kSteepest));
  const double ramp = kSteepest * speed / acceleration;
  add(ramp, 0, speed);
  add(distance / speed - ramp, speed, speed);
  add(ramp, speed, 0);
}

void Pace::run(double top_speed, double acceleration) {
  start_ = value(), goal_ = HUGE_VAL, acceleration_ = acceleration;
  legs_.clear(), leg_ = 0, time_ = 0;
  add(kSteepest * top_speed / acceleration, 0, top_speed);
  add(1e12, top_speed, top_speed);
}

double Pace::stop() {
  if (resting()) return value();
  const double speed = legs_[leg_].speed(time_), ramp = kSteepest * speed / acceleration_;
  const double rest = value() + speed * ramp / 2;
  const bool braking = leg_ + 1 == legs_.size() && legs_[leg_].to == 0;
  if (braking || rest >= goal_) return goal_;
  start_ = value(), goal_ = rest;
  legs_.clear(), leg_ = 0, time_ = 0;
  add(ramp, speed, 0);
  return rest;
}

void Pace::advance(double seconds) {
  time_ += seconds;
  while (leg_ < legs_.size() && time_ >= legs_[leg_].seconds) {
    time_ -= legs_[leg_].seconds;
    start_ += legs_[leg_].distance(legs_[leg_].seconds);
    if (++leg_ == legs_.size()) start_ = goal_, time_ = 0;  // no rounding left over
  }
}

double Pace::value() const { return resting() ? start_ : start_ + legs_[leg_].distance(time_); }

std::vector<Vec3> launch_pad(int drones) {
  const int columns = int(std::ceil(std::sqrt(double(drones))));
  const int rows = (drones + columns - 1) / std::max(columns, 1);
  constexpr float kGap = kSpacing * 1.0005f, kHeight = 1;
  std::vector<Vec3> pad(drones);
  for (int i = 0; i < drones; i++)
    pad[i] = {(float(i % columns) - (columns - 1) * 0.5f) * kGap, kHeight, (float(i / columns) - (rows - 1) * 0.5f) * kGap};
  return pad;
}

Show::Show(int drones) {
  now_.spots = positions_ = launch_pad(drones);
  now_.motion_of.assign(drones, 0);
  now_.motions = {Motion{}};
}

void Show::fly(Formation next) {
  next_ = std::move(next);
  if (still()) begin_flight();
}

void Show::begin_flight() {
  // Where the drones came to rest, which is what the flight was planned from. positions_ is still
  // the frame before, and on a slow computer that can be metres away.
  place(from_, 1, movement_.value());
  now_ = std::move(*next_);
  next_.reset();
  // Every drone flies at the same relative pace, so the slowest one sets it for all.
  double speed = 1e3, longest = 1e-6;
  for (int i = 0; i < now_.size(); i++) {
    const Vec3 move = now_.at(i, 0) - from_[i];
    const double sideways = std::sqrt(double(move.x) * move.x + double(move.z) * move.z);
    if (sideways > 1e-6) speed = std::min(speed, drone::kSideways / sideways);
    if (move.y > 1e-6f) speed = std::min(speed, drone::kUp / move.y);
    if (move.y < -1e-6f) speed = std::min(speed, drone::kDown / -move.y);
    longest = std::max(longest, double(length(move)));
  }
  flight_ = {}, movement_ = {};
  flight_.go(1, speed, drone::kAcceleration / longest);
  arrived_ = false, holding_ = false;
  flights_++;
}

void Show::advance(double seconds) {
  if (arrived_) movement_.advance(seconds);
  else flight_.advance(seconds);
  arrived_ = flight_.resting();
  if (still()) {
    if (next_) begin_flight();
    else if (!holding_ && now_.pace > 0) movement_.run(now_.pace, now_.pace_change);
  }
  place(positions_, arrived_ ? 1 : flight_.value(), movement_.value());
}

const std::vector<Vec3>& Show::stop() {
  holding_ = true;
  next_.reset();
  place(rest_, 1, movement_.stop());
  return rest_;
}

void Show::place(std::vector<Vec3>& out, double flown, double phase) const {
  out.resize(now_.spots.size());
  for (int i = 0; i < now_.size(); i++) {
    const Vec3 spot = now_.at(i, phase);
    out[i] = flown >= 1 ? spot : from_[i] + (spot - from_[i]) * float(flown);
  }
}

}  // namespace sky

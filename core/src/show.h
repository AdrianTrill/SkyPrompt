#pragma once
#include <optional>
#include <vector>

#include "formation.h"

namespace sky {

// Takes a value from rest to rest without breaking a top speed or an acceleration.
class Pace {
 public:
  void go(double goal, double top_speed, double acceleration);  // moves on to a higher value
  void run(double top_speed, double acceleration);              // keeps going until stop()
  double stop();  // brakes now and returns where the value will come to rest
  void advance(double seconds);
  double value() const;
  bool resting() const { return leg_ == legs_.size(); }

 private:
  struct Leg {
    double seconds, from, to;  // the speed changes smoothly between these two
    double distance(double time) const;
    double speed(double time) const;
  };
  void add(double seconds, double from, double to);
  std::vector<Leg> legs_;
  size_t leg_ = 0;
  double time_ = 0, start_ = 0, goal_ = 0, acceleration_ = 1;
};

// The drones wait here, kSpacing apart, a little above the water.
std::vector<Vec3> launch_pad(int drones);

// The whole show. positions() is the only place that decides where a drone is: the page draws it,
// the live distance measures it and the tests check it.
class Show {
 public:
  explicit Show(int drones);  // all drones on the launch pad

  // Flies to a formation as soon as all drones stand still. Its spots are in drone order.
  void fly(Formation next);
  void advance(double seconds);

  // Brings the drones to rest and keeps them there. Returns where that will be, so that the next
  // flight can be planned while they are still moving. A flight is always finished first: when
  // drones turn round halfway, they start closer together than the collision rule needs. A flight
  // that was asked for but hasn't begun is dropped.
  const std::vector<Vec3>& stop();
  // Undoes stop(): the movement continues.
  void carry_on() { holding_ = false; }
  // Calls off a flight that hasn't begun, because something else is wanted now. The movement continues.
  void drop_next() { next_.reset(), holding_ = false; }

  const std::vector<Vec3>& positions() const { return positions_; }
  const Formation& formation() const { return now_; }
  bool flying() const { return !arrived_; }
  double flown() const { return flight_.value(); }  // of the current flight, 0 to 1
  double phase() const { return movement_.value(); }
  int flights() const { return flights_; }  // begun so far

 private:
  bool still() const { return flight_.resting() && movement_.resting(); }
  void begin_flight();
  void place(std::vector<Vec3>& out, double flown, double phase) const;

  Formation now_;
  std::optional<Formation> next_;
  std::vector<Vec3> from_, positions_, rest_;
  Pace flight_, movement_;
  bool arrived_ = true, holding_ = false;
  int flights_ = 0;
};

}  // namespace sky

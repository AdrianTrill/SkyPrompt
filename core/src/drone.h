#pragma once

namespace sky::drone {

// What real show drones can do. Speeds: HighGreat EMO user guide, with the lower sideways speed
// that Skybrush uses by default. Acceleration: Skybrush's default.
constexpr double kSideways = 8;      // m/s
constexpr double kUp = 6;            // m/s
constexpr double kDown = 3;          // m/s
constexpr double kAcceleration = 4;  // m/s²

}  // namespace sky::drone

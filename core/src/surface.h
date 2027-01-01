#pragma once
#include <cstdint>
#include <memory>
#include <vector>

#include "shape.h"

namespace sky {

// The surface that a part's drones sit on.
class Surface {
 public:
  virtual ~Surface() = default;

  struct Sample {
    Vec3 point;
    float keep = 1;  // keep this fraction of the samples here for an even spread
  };
  virtual Sample sample(float u, float v) const = 0;  // u and v from 0 to 1 cover the surface
  virtual Vec3 nearest(Vec3 p) const = 0;             // the closest point that is on the surface
  virtual Vec3 normal(Vec3 p) const = 0;              // away from the solid, zero for lines and flat parts
  virtual float distance(Vec3 p) const = 0;           // to the surface, negative inside a solid
  virtual bool flat() const { return false; }         // a sheet without any thickness
  virtual float border(Vec3) const { return 0; }      // from a point on something flat to its outline
  virtual Vec3 facing() const { return {}; }          // where something flat looks

  float area = 0;    // zero for a thin line
  float edge = 0;    // length of its open borders, where drones need only half their space inside
  float length = 0;  // of a thin line
  int ends = 0;      // drones that a line fits besides one per spacing: 1, or 0 if it closes
  int effort = 1;    // how long distance() takes, compared with the simplest surface
};

// Parts thinner than `thin` become a line or a flat sheet, or their few drones would zigzag.
std::unique_ptr<Surface> make_surface(const Part& part, float thin);

// A flat picture or text: drones go wherever the image isn't transparent. One unit is one pixel,
// the middle of the image is the origin and it faces the audience.
struct Picture {
  int width = 0, height = 0;
  const uint8_t* rgba = nullptr;
  Vec3 color_at(Vec3 p) const;  // average of the visible pixels around p
};
std::unique_ptr<Surface> make_surface(const Picture& picture);

}  // namespace sky

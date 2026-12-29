#include "formation.h"

#include <algorithm>
#include <cmath>
#include <limits>

#include "check.h"
#include "drone.h"
#include "safety.h"

using namespace sky;

static Part ring(Vec3 at, Vec3 axis, float radius, float thickness, float share, Motion motion = {}) {
  Part part;
  part.kind = Kind::ring, part.at = at, part.axis = axis, part.radius = radius, part.thickness = thickness;
  part.share = share, part.motion = motion;
  return part;
}
static Part tube(Vec3 from, Vec3 to, float radius, float share, Motion motion = {}) {
  Part part;
  part.kind = Kind::tube, part.from = from, part.to = to, part.radius = part.end_radius = radius;
  part.share = share, part.motion = motion;
  return part;
}
static Part solid(Kind kind, Vec3 at, Vec3 size, float share, Motion motion = {}) {
  Part part;
  part.kind = kind, part.at = at, part.size = size, part.share = share, part.motion = motion;
  return part;
}

// The smallest distance at 1,500 moments of the movement, measured without the code under test.
static float measured(const Formation& f) {
  float closest = 1e9f;
  std::vector<Vec3> now(f.size());
  for (int step = 0; step < 1500; step++) {
    for (int i = 0; i < f.size(); i++) now[i] = f.at(i, step / 1500.0);
    closest = std::min(closest, closest_pair(now).distance);
  }
  return closest;
}

// The fastest any drone moves up, down or sideways, compared with what real ones can do.
static double strain(const Formation& f) {
  constexpr double kStep = 1e-4;  // of a cycle
  double most = 0;
  for (int i = 0; i < f.size(); i += 3)
    for (int step = 0; step < 1200; step++) {
      const Vec3 move = f.at(i, step / 1200.0 + kStep) - f.at(i, step / 1200.0 - kStep);
      const double rate = f.pace / (2 * kStep);
      most = std::max({most, move.y * rate / drone::kUp, -move.y * rate / drone::kDown, std::hypot(move.x, move.z) * rate / drone::kSideways});
    }
  return most;
}

static void check_safe(const char* name, const std::vector<Part>& parts, int drones = 700) {
  const auto f = form(parts, drones);
  CHECK(f.has_value(), "%s was refused", name);
  if (!f) return;
  CHECK(f->size() == drones && f->colors.size() == f->spots.size() && f->part_of.size() == f->spots.size());
  const float real = measured(*f);
  CHECK(real >= kSpacing, "%s: drones get as close as %f m", name, real);
  CHECK(f->closest <= real + 1e-3f, "%s: promised %f m, but it is %f m", name, f->closest, real);
  CHECK(strain(*f) < 1.002, "%s: drones fly at %.1f%% of what they can", name, 100 * strain(*f));
}

int main() {
  const Motion spin{Move::spin, {0, 0, 1}, {0, 0, 0}, 1, 1, 0};
  const Motion flap{Move::swing, {0, 0, 1}, {0.2f, 0, 0}, 0.1f, 1, 0};
  Part wing;
  wing.kind = Kind::panel, wing.corners = {{0.2f, 0, -0.5f}, {2, 0, -0.4f}, {1.6f, 0, 0.6f}, {0.2f, 0, 0.5f}}, wing.motion = flap;

  check_safe("ball", {solid(Kind::ball, {}, {2, 1, 1}, 1)});
  check_safe("box", {solid(Kind::box, {}, {2, 1, 1}, 1)});
  check_safe("thin line", {tube({-1, 0, 0}, {1, 0, 0}, 0, 1)}, 60);
  check_safe("wheel with a fork beside it", {ring({}, {0, 0, 1}, 1, 0, 3, spin), tube({-0.6f, 0, 0}, {0.6f, 0, 0}, 0, 1, spin),
                                             tube({0, 0, 0.03f}, {0, 1.6f, 0.03f}, 0.02f, 1)}, 300);
  check_safe("bar through a turning wheel", {ring({}, {0, 0, 1}, 1, 0.2f, 3, spin), solid(Kind::box, {}, {4, 0.2f, 0.2f}, 1)});
  check_safe("flapping wing on a body", {solid(Kind::ball, {}, {0.8f, 0.8f, 2}, 2), wing});
  check_safe("sliding ball next to a wall", {solid(Kind::ball, {}, {1, 1, 1}, 1, {Move::slide, {1, 0, 0}, {}, 0.6f, 2, 0.25f}),
                                             solid(Kind::box, {1.3f, 0, 0}, {0.2f, 2, 2}, 1)});
  check_safe("pulsing ball inside a ring", {solid(Kind::ball, {}, {1, 1, 1}, 1, {Move::pulse, {0, 1, 0}, {}, 0.3f, 1, 0}),
                                            ring({}, {0, 1, 0}, 0.75f, 0.05f, 1)});
  check_safe("ball that starts at its largest", {solid(Kind::ball, {}, {1, 1, 1}, 1, {Move::pulse, {0, 1, 0}, {}, 0.5f, 1, 0.5f})});
  Part quick = wing;
  quick.motion.repeats = 8, quick.motion.start = 0.3f;
  check_safe("wing that flaps eight times per cycle", {solid(Kind::ball, {}, {0.8f, 0.8f, 2}, 2), quick});
  check_safe("ball that slides eight times, beside one that slides once",
             {solid(Kind::ball, {}, {1, 1, 1}, 1, {Move::slide, {0, 1, 0}, {}, 0.8f, 8, 0}),
              solid(Kind::ball, {1.2f, 0, 0}, {1, 1, 1}, 1, {Move::slide, {0, 1, 0}, {}, 0.8f, 1, 0})});

  // The share decides how many drones a part gets.
  const auto shares = form(std::vector{solid(Kind::ball, {-2, 0, 0}, {1, 1, 1}, 1), solid(Kind::ball, {2, 0, 0}, {1, 1, 1}, 1.5f)}, 1000);
  CHECK(shares && std::count(shares->part_of.begin(), shares->part_of.end(), 1) == 600);

  // Nothing hides inside a solid part.
  const auto hidden = form(std::vector{solid(Kind::ball, {}, {2, 2, 2}, 1), tube({0, -3, 0}, {0, 3, 0}, 0.1f, 1)}, 800);
  CHECK(hidden.has_value());
  if (hidden) {
    Vec3 middle;
    float radius = 0;
    int in_ball = 0;
    for (int i = 0; i < hidden->size(); i++) if (hidden->part_of[i] == 0) middle += hidden->spots[i], in_ball++;
    middle = middle * (1.f / float(in_ball));
    for (int i = 0; i < hidden->size(); i++) if (hidden->part_of[i] == 0) radius = std::max(radius, length(hidden->spots[i] - middle));
    for (int i = 0; i < hidden->size(); i++) if (hidden->part_of[i] == 1) CHECK(length(hidden->spots[i] - middle) > 0.93f * radius);
  }

  // Drones of a picture stay on its visible pixels, also when it has separate islands.
  constexpr int kWidth = 160, kHeight = 60;
  std::vector<uint8_t> image(4 * kWidth * kHeight, 0);
  const auto visible = [&](int x, int y) { return x >= 0 && y >= 0 && x < kWidth && y < kHeight && image[4 * (y * kWidth + x) + 3] > 127; };
  for (int y = 0; y < kHeight; y++)
    for (int x = 0; x < kWidth; x++) {
      const bool letter = (x > 5 && x < 40 && y > 5 && y < 54) || (x > 60 && x < 72) || (x - 120) * (x - 120) + (y - 30) * (y - 30) < 500;
      if (letter) image[4 * (y * kWidth + x)] = 255, image[4 * (y * kWidth + x) + 3] = 255;
    }
  const Picture picture{kWidth, kHeight, image.data()};
  const auto f = form(picture, 900);
  CHECK(f.has_value());
  if (f) {
    CHECK(measured(*f) >= kSpacing);
    for (Vec3 c : f->colors) CHECK(c.x == 1 && c.y == 0, "a drone left the picture");
    // Back to pixels: the bar is as high as the image, and the left edge is at pixel 6.
    float low = 1e9f, bottom = 1e9f, top = -1e9f;
    for (Vec3 p : f->spots) low = std::min(low, p.x), bottom = std::min(bottom, p.y), top = std::max(top, p.y);
    const float scale = (top - bottom) / kHeight;
    for (Vec3 p : f->spots) {
      const int x = int(std::floor((p.x - low) / scale + 6)), y = int(std::floor((top - p.y) / scale));
      bool near = false;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) near |= visible(x + i, y + j);
      CHECK(near, "a drone at pixel %d, %d", x, y);
    }
  }
  // Narrow strokes, like the letters of a long text: no visible spot may be left without drones.
  constexpr int kPage = 400, kLines = 120;
  std::vector<uint8_t> strokes(4 * kPage * kLines, 0);
  for (int y = 0; y < kLines; y++)
    for (int x = 0; x < kPage; x++) {
      const int column = x / 20, in_column = x % 20;
      const bool on = in_column < 11 && y > column * 37 % 60 && y < kLines - column * 23 % 30;
      if (on) strokes[4 * (y * kPage + x) + 3] = 255;
    }
  const auto letters = form(Picture{kPage, kLines, strokes.data()}, 900);
  CHECK(letters.has_value());
  if (letters) {
    float left = 1e9f, right = -1e9f, ceiling = -1e9f;
    for (Vec3 p : letters->spots) left = std::min(left, p.x), right = std::max(right, p.x), ceiling = std::max(ceiling, p.y);
    const float scale = (right - left) / 391;  // from the first to the last visible column
    float loneliest = 0;
    for (int y = 0; y < kLines; y++)
      for (int x = 0; x < kPage; x++) {
        if (strokes[4 * (y * kPage + x) + 3] == 0) continue;
        const Vec3 spot{left + (float(x) + 0.5f) * scale, ceiling - (float(y) + 0.5f) * scale, 0};
        float nearest = 1e9f;
        for (Vec3 p : letters->spots) nearest = std::min(nearest, std::hypot(p.x - spot.x, p.y - spot.y));
        loneliest = std::max(loneliest, nearest);
      }
    CHECK(loneliest < 1.35f * kSpacing, "a visible spot is %.1f m from the nearest drone", loneliest);
  }

  const std::vector<uint8_t> empty(4 * 100, 0);
  CHECK(!form(Picture{10, 10, empty.data()}, 100));

  // Numbers outside the limits are refused, one at a time.
  std::vector<float> ball(kPartFloats, 0);
  ball[1] = 1, ball[7] = 1;
  ball[19] = ball[20] = ball[21] = 1;
  CHECK(read_parts(ball.data(), 1).has_value());
  const float nan = std::numeric_limits<float>::quiet_NaN(), infinity = std::numeric_limits<float>::infinity();
  const std::pair<int, float> bad[] = {{0, 6}, {0, 0.5f}, {1, 0}, {1, nan}, {2, 1.5f}, {5, 9}, {16, 101}, {16, infinity}, {17, nan}, {19, 0}, {19, 500}, {22, 1000}};
  for (auto [index, value] : bad) {
    auto numbers = ball;
    numbers[index] = value;
    CHECK(!read_parts(numbers.data(), 1), "number %d = %f was accepted", index, value);
  }
  CHECK(!read_parts(ball.data(), 0) && !read_parts(ball.data(), kMaxParts + 1));

  // The browser build must get the same result. web/tests/core.test.ts has the same shape.
  const auto same = form(std::vector{ring({}, {0, 0, 1}, 1, 0.25f, 2, spin), solid(Kind::ball, {2.5f, 0.5f, 0}, {1.5f, 1, 0.75f}, 1),
                                     tube({1, 0, 0.5f}, {2, 0.5f, 0.25f}, 0.125f, 1)}, 500);
  CHECK(same && fingerprint(same->spots) == 3704529656u, "fingerprint %u", same ? fingerprint(same->spots) : 0);
  return finish();
}

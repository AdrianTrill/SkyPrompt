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
  part.kind = Kind::ring, part.at = at, part.radius = radius, part.thickness = thickness;
  part.frame = {{1, 0, 0}, axis, cross({1, 0, 0}, axis)};
  part.share = share, part.motion = motion;
  return part;
}
static Part tube(Vec3 from, Vec3 to, float radius, float share, Motion motion = {}) {
  Part part;
  part.kind = Kind::tube, part.line = {from, to}, part.radius = part.end_radius = radius;
  part.share = share, part.motion = motion;
  return part;
}
static Part solid(Kind kind, Vec3 at, Vec3 size, float share, Motion motion = {}) {
  Part part;
  part.kind = kind, part.at = at, part.size = size, part.share = share, part.motion = motion;
  return part;
}

static std::vector<Part> list(std::vector<Part> parts) {
  for (size_t i = 0; i < parts.size(); i++) parts[i].entry = int(i);
  return parts;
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

static std::optional<Formation> check_safe(const char* name, const std::vector<Part>& parts, int drones = 700) {
  const auto f = form(parts, drones);
  CHECK(f.has_value(), "%s was refused", name);
  if (!f) return f;
  CHECK(f->size() == drones && f->colors.size() == f->spots.size() && f->part_of.size() == f->spots.size());
  const float real = measured(*f);
  CHECK(real >= kSpacing, "%s: drones get as close as %f m", name, real);
  CHECK(f->closest <= real + 1e-3f, "%s: promised %f m, but it is %f m", name, f->closest, real);
  CHECK(strain(*f) < 1.002, "%s: drones fly at %.1f%% of what they can", name, 100 * strain(*f));
  return f;
}

int main() {
  const Motion spin{Move::spin, {0, 0, 1}, {0, 0, 0}, 1, 1, 0};
  const Motion flap{Move::swing, {0, 0, 1}, {0.2f, 0, 0}, 0.1f, 1, 0};
  Part wing;
  wing.kind = Kind::panel, wing.corners = {{0.2f, 0, -0.5f}, {2, 0, -0.4f}, {1.6f, 0, 0.6f}, {0.2f, 0, 0.5f}}, wing.motion = flap;

  check_safe("ball", {solid(Kind::ball, {}, {2, 1, 1}, 1)});
  check_safe("box", {solid(Kind::box, {}, {2, 1, 1}, 1)});
  check_safe("thin line", {tube({-1, 0, 0}, {1, 0, 0}, 0, 1)}, 60);
  {
    // Lines have so little room that 2,000 drones would need kilometres of them. They get thicker instead.
    const auto width = [](const std::optional<Formation>& f) {
      float left = 0, right = 0;
      for (Vec3 p : f->spots) left = std::min(left, p.x), right = std::max(right, p.x);
      return right - left;
    };
    const Part line = tube({-1, 0, 0}, {1, 0, 0}, 0, 1), upright = tube({0, -1, 0}, {0, 1, 0}, 0, 1);
    const auto cross = check_safe("cross of two thin lines", {line, upright}, 2000);
    CHECK(cross && width(cross) < 320, "a drawing of thin lines should stay a reasonable size");
    // Drones get stuck where a bend is sharper than the tube is thick. This one once failed for 1,900 but not for 2,100.
    Part numeral = tube({-0.9f, 1.5f, 0}, {-1, -1.3f, 0}, 0.22f, 1);
    numeral.line = {{-0.9f, 1.5f, 0}, {0, 1.8f, 0}, {0.9f, 1.3f, 0}, {0.6f, 0.4f, 0}, {0, 0.1f, 0}, {0.8f, -0.3f, 0}, {1, -1.1f, 0}, {0, -1.7f, 0}, {-1, -1.3f, 0}};
    for (int drones : {1900, 2000, 2100}) {
      const auto formation = check_safe("sharp bend", {numeral}, drones);
      CHECK(formation && width(formation) < 130, "a sharp bend must not push the other drones apart");
    }
  }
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

  Part snake = tube({-1.5f, 0, 0}, {1.5f, 0.2f, 0}, 0.2f, 1);
  snake.line = {{-1.5f, 0, 0}, {-0.7f, 0.6f, 0.2f}, {0.2f, -0.5f, 0}, {1, 0.4f, -0.3f}, {1.6f, 0.2f, 0}}, snake.end_radius = 0.03f;
  check_safe("bent tube that gets thinner", {snake, solid(Kind::ball, {-1.6f, 0, 0}, {0.6f, 0.4f, 0.4f}, 0.4f)});
  // Its drones sit at the right distance from the curve, and the curve passes through its points.
  const auto skin = make_surface(snake, 0);
  for (Vec3 p : snake.line) CHECK(skin->distance(p) < 0, "the curve misses one of its points");
  for (int k = 0; k < 500; k++) {
    const Vec3 p = skin->sample(float(k % 25) / 25, float(k) / 500).point;
    CHECK(std::abs(skin->distance(p)) < 0.02f && length(skin->nearest(p) - p) < 0.02f, "off by %f", skin->distance(p));
  }

  // The nearest point of a long, flat ball: no point of the surface may be nearer.
  const Part needle = solid(Kind::ball, {0.3f, 0, 0}, {0.16f, 1.8f, 0.1f}, 1);
  const auto thin_ball = make_surface(needle, 0);
  for (Vec3 p : random_points(60, 1.6f, 3)) {
    float least = 1e9f;
    for (int k = 0; k < 40000; k++) least = std::min(least, length(thin_ball->sample(float(k % 200) / 200, (float(k) + 0.5f) / 40000).point - p));
    const float found = length(thin_ball->nearest(p) - p);
    CHECK(found <= least + 1e-4f && found > least - 0.02f, "%f instead of %f", found, least);
    CHECK(std::abs(thin_ball->distance(thin_ball->nearest(p))) < 1e-4f);
  }
  for (int drones : {100, 300, 1000}) check_safe("three long blades", {needle, solid(Kind::ball, {0.3f, 0, 0}, {1.8f, 0.16f, 0.1f}, 1)}, drones);
  check_safe("sheet of paper", {solid(Kind::box, {}, {2, 1, 0.002f}, 1)});
  check_safe("needle", {solid(Kind::ball, {}, {0.004f, 1, 0.004f}, 1)}, 80);

  // The share decides how many drones a part gets.
  const auto shares = form(list({solid(Kind::ball, {-2, 0, 0}, {1, 1, 1}, 1), solid(Kind::ball, {2, 0, 0}, {1, 1, 1}, 1.5f)}), 1000);
  CHECK(shares && std::count(shares->part_of.begin(), shares->part_of.end(), 1) == 600);

  // A tire turns along with the spokes that touch it, and so does the hub. A box beside them doesn't.
  const auto wheel = form(list({ring({}, {0, 0, 1}, 1, 0.3f, 4), solid(Kind::ball, {}, {0.4f, 0.4f, 0.2f}, 1), tube({-1, 0, 0}, {1, 0, 0}, 0.04f, 1, spin),
                                solid(Kind::box, {0, 0, -1}, {3, 0.5f, 0.5f}, 2)}), 600);
  CHECK(wheel.has_value());
  if (wheel) {
    int turning[4] = {}, all[4] = {};
    for (int i = 0; i < wheel->size(); i++) all[wheel->part_of[i]]++, turning[wheel->part_of[i]] += wheel->motion_of[i] != 0;
    CHECK(all[0] > 200 && turning[0] == all[0] && all[1] > 20 && turning[1] == all[1], "%d of %d and %d of %d turn", turning[0], all[0], turning[1], all[1]);
    CHECK(all[3] > 100 && turning[3] == 0);
  }

  // Nothing hides inside a solid part.
  const auto hidden = form(list({solid(Kind::ball, {}, {2, 2, 2}, 1), tube({0, -3, 0}, {0, 3, 0}, 0.1f, 1)}), 800);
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
  ball[1] = 1, ball[7] = 1, ball[16] = 1, ball[18] = 1;  // share, two axes, one copy
  ball[2] = 1;                                           // red
  ball[28] = 2, ball[31] = ball[32] = ball[33] = 1;      // a ball of size 1 at x = 2
  CHECK(read_parts(ball.data(), 1).has_value());
  const float nan = std::numeric_limits<float>::quiet_NaN(), infinity = std::numeric_limits<float>::infinity();
  const std::pair<int, float> bad[] = {{0, 6}, {0, 0.5f}, {1, 0}, {1, nan}, {2, 1.5f}, {5, 9}, {15, 4},
                                       {16, 0}, {16, 49}, {23, 400}, {28, 101}, {28, infinity}, {29, nan}, {31, 0}, {31, 500}, {34, 1000}};
  for (auto [index, value] : bad) {
    auto numbers = ball;
    numbers[index] = value;
    CHECK(!read_parts(numbers.data(), 1), "number %d = %f was accepted", index, value);
  }
  CHECK(!read_parts(ball.data(), 0) && !read_parts(ball.data(), kMaxEntries + 1));

  // Mirrored parts and copies: a wing that flaps, eight petals, and a row of three.
  auto wing_numbers = ball;
  wing_numbers[5] = 2, wing_numbers[7] = 0, wing_numbers[8] = 1, wing_numbers[9] = 0.5f, wing_numbers[12] = 0.1f, wing_numbers[13] = 1;
  wing_numbers[15] = 1;
  const auto wings = read_parts(wing_numbers.data(), 1);
  CHECK(wings && wings->size() == 2 && (*wings)[0].share == 0.5f && (*wings)[1].entry == 0);
  if (wings)
    for (double phase : {0.1, 0.3, 0.8}) {
      const Vec3 left = (*wings)[1].motion.moved((*wings)[1].at, phase), right = (*wings)[0].motion.moved((*wings)[0].at, phase);
      CHECK(length(left - Vec3{-right.x, right.y, right.z}) < 1e-5f, "wings must flap like in a mirror");
    }
  auto petals = ball;
  petals[16] = 8, petals[18] = 0, petals[19] = 1, petals[23] = 360, petals[5] = 1, petals[7] = 0, petals[8] = 1, petals[12] = 1, petals[13] = 1;
  const auto flower = read_parts(petals.data(), 1);
  CHECK(flower && flower->size() == 8);
  if (flower) {
    CHECK(length((*flower)[2].at - Vec3{0, 2, 0}) < 1e-5f && length((*flower)[4].at - Vec3{-2, 0, 0}) < 1e-5f);
    for (const Part& petal : *flower) CHECK(petal.motion == (*flower)[0].motion, "petals must turn together");
  }
  // A smooth outline goes through its corners and bulges between them: eight make nearly a circle.
  auto disc = ball;
  disc[0] = 5, disc[27] = 8, disc[28] = 1;
  for (int k = 0; k < 8; k++) {
    const SinCos a = sin_cos(k / 8.0);
    disc[29 + 3 * k] = a.cos, disc[30 + 3 * k] = a.sin, disc[31 + 3 * k] = 0;
  }
  const auto smooth = read_parts(disc.data(), 1);
  CHECK(smooth && std::abs(make_surface((*smooth)[0], 0)->area - 3.1416f) < 0.05f);
  if (smooth) for (Vec3 p : (*smooth)[0].corners) CHECK(std::abs(length(p) - 1) < 0.02f, "%f from the middle", length(p));
  disc[28] = 0;
  const auto sharp = read_parts(disc.data(), 1);
  CHECK(sharp && std::abs(make_surface((*sharp)[0], 0)->area - 2.8284f) < 1e-3f);

  auto row = ball;
  row[16] = 3, row[24] = 1.5f;
  const auto three = read_parts(row.data(), 1);
  CHECK(three && three->size() == 3 && (*three)[2].at.x == 5);
  row[15] = 2, row[19] = 1, row[23] = 90;  // also mirrored and turned
  const auto six = read_parts(row.data(), 1);
  CHECK(six && six->size() == 6);
  if (six) for (const Part& part : *six) CHECK(part.motion == Motion{}, "copies of a still part must be as still as any other");
  auto crowd = ball;
  crowd[16] = 48, crowd[15] = 2;
  std::vector<float> two = crowd;
  two.insert(two.end(), crowd.begin(), crowd.end());
  CHECK(read_parts(crowd.data(), 1) && !read_parts(two.data(), 2), "too many parts in total");

  // The lights: a sheet has a bright edge and a softer inside, a dark gap follows whatever is painted on it, and what is behind
  // something else is nearly dark.
  const auto sheet = [](float size, float z, Vec3 middle = {}, Motion motion = {}) {
    Part part;
    part.kind = Kind::panel, part.motion = motion;
    for (Vec3 p : {Vec3{-1, -1, 0}, Vec3{1, -1, 0}, Vec3{1, 1, 0}, Vec3{-1, 1, 0}}) part.corners.push_back(p * (size / 2) + Vec3{middle.x, middle.y, z});
    return part;
  };
  const auto lit = [](const Formation& f, int part, auto where) {
    float sum = 0, count = 0;
    for (int i = 0; i < f.size(); i++)
      if (f.part_of[i] == part && where(f.spots[i])) sum += f.lights[i], count++;
    return count > 0 ? sum / count : -1;
  };
  const auto everywhere = [](Vec3) { return true; };
  const auto painted = form(list({sheet(4, 0), sheet(1.5f, 0)}), 900);
  CHECK(painted.has_value());
  if (painted) {
    float half = 0;
    Vec3 middle{};
    for (Vec3 p : painted->spots) middle += p * (1.f / float(painted->size()));
    for (Vec3 p : painted->spots) half = std::max(half, std::abs(p.x - middle.x));
    const auto out = [&](Vec3 p) { return std::max(std::abs(p.x - middle.x), std::abs(p.y - middle.y)) / half; };
    const float edge = lit(*painted, 0, [&](Vec3 p) { return out(p) > 0.98f; }), inside = lit(*painted, 0, [&](Vec3 p) { return out(p) > 0.6f && out(p) < 0.8f; });
    const float gap = lit(*painted, 0, [&](Vec3 p) { return out(p) < 0.42f; });
    CHECK(edge > 0.9f && inside > 0.4f && inside < 0.6f, "the edge shines with %f, the inside with %f", edge, inside);
    CHECK(gap >= 0 && gap < 0.6f * inside, "next to the square that is painted on it, the light is %f", gap);
  }
  // Lights that are off need no gap around them, or eyes would look hollow.
  auto pupil = list({sheet(4, 0), sheet(1.5f, 0)});
  pupil[1].color = {};
  const auto eye = form(pupil, 900);
  float darkest = 1;
  if (eye) for (int i = 0; i < eye->size(); i++) if (eye->part_of[i] == 0) darkest = std::min(darkest, eye->lights[i]);
  CHECK(eye && darkest > 0.45f, "next to the pupil the light is %f", darkest);
  const auto stacked = form(list({sheet(1.5f, -1), sheet(4, 0)}), 900);
  CHECK(stacked && lit(*stacked, 0, everywhere) < 0.02f && lit(*stacked, 1, everywhere) > 0.4f);
  // An arm that swings a little in front of a body hides it, even if it moves away for a moment.
  const Motion sway{Move::swing, {0, 0, 1}, {0, 0.9f, 0}, 0.02f, 1, 0};
  const auto waving = form(list({sheet(1, 0), sheet(2, 0.4f, {}, sway)}), 900);
  CHECK(waving && lit(*waving, 0, everywhere) < 0.1f, "behind the arm it is %f", waving ? lit(*waving, 0, everywhere) : 0);

  // Only pure black is a light that is switched off. Anything else that is dark becomes a dim light.
  auto black = ball;
  black[2] = black[3] = black[4] = 0;
  const auto off = read_parts(black.data(), 1);
  CHECK(off && (*off)[0].color == Vec3{});
  black[4] = 0.05f;
  const auto dim = read_parts(black.data(), 1);
  CHECK(dim && (*dim)[0].color.z > 0.4f);

  // The mouth of a slim fish stays a thin line, although the whole fish gets large. But a drawing of nothing but lines gets
  // thicker ones, or it would have to be huge.
  Part fish = sheet(1, 0);
  fish.corners = {{-2, -0.15f, 0}, {2, -0.15f, 0}, {2, 0.15f, 0}, {-2, 0.15f, 0}}, fish.share = 95;
  const auto slim = form(list({fish, tube({1.2f, 0, 0}, {1.5f, 0, 0}, 0, 1)}), 2000);
  CHECK(slim && std::count(slim->part_of.begin(), slim->part_of.end(), 1) < 40, "%ld drones in a short line", slim ? long(std::count(slim->part_of.begin(), slim->part_of.end(), 1)) : 0);
  // Two drones on something tiny would be so close together that everything else had to grow.
  std::vector<Part> freckles{sheet(4, 0)};
  freckles[0].share = 90;
  for (int k = 0; k < 40; k++) freckles.push_back(tube({-1.8f + 0.09f * float(k), 1, 0.3f}, {-1.79f + 0.09f * float(k), 1, 0.3f}, 0, 0.25f));
  const auto spotted = form(list(freckles), 700);
  CHECK(spotted && spotted->closest < 2.4f * kSpacing);
  float left = 1e9f, right = -1e9f;
  if (spotted) for (Vec3 p : spotted->spots) left = std::min(left, p.x), right = std::max(right, p.x);
  CHECK(right - left < 40 * kSpacing, "the shape is %f m wide", right - left);

  // The browser build must get the same result. web/tests/core.test.ts has the same shape.
  const auto same = form(std::vector{ring({}, {0, 0, 1}, 1, 0.25f, 2, spin), solid(Kind::ball, {2.5f, 0.5f, 0}, {1.5f, 1, 0.75f}, 1),
                                     tube({1, 0, 0.5f}, {2, 0.5f, 0.25f}, 0.125f, 1)}, 500);
  CHECK(same && fingerprint(same->spots) == 894448000u, "fingerprint %u", same ? fingerprint(same->spots) : 0);
  return finish();
}

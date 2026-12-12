// Offline diffuse light transport. Embree 4 C ABI, single-ray triangle queries.
#include <dlfcn.h>

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>
using namespace std;
struct V {
  float x, y, z;
  V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
  V operator-(V b) const { return {x - b.x, y - b.y, z - b.z}; }
  V operator*(float f) const { return {x * f, y * f, z * f}; }
  V operator*(V b) const { return {x * b.x, y * b.y, z * b.z}; }
  V& operator+=(V b) { return *this = *this + b; }
  float dot(V b) const { return x * b.x + y * b.y + z * b.z; }
  V unit() const { return *this * (1.f / sqrtf(max(dot(*this), 1e-30f))); }
  V cross(V b) const { return {y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x}; }
};
struct alignas(16) Ray {
  V p;
  float near;
  V d;
  float time;
  float far;
  unsigned mask = ~0u, id = 0, flags = 0;
};
struct alignas(16) Query {
  Ray ray;
  V normal;
  float u, v;
  unsigned tri, geom = ~0u, instance[16];
};
using Ptr = void*;
Ptr scene;
void (*intersectRay)(Ptr, Query*, Ptr);
void (*occludeRay)(Ptr, Ray*, Ptr);
struct Triangle {
  V a, b, c, color;
};
vector<Triangle> tris;
void initialize(char* path) {
  auto lib = dlopen(path, RTLD_NOW);
  if (!lib) {
    fprintf(stderr, "%s\n", dlerror());
    exit(1);
  }
#define RTC(name, ret, ...)                            \
  auto name = (ret (*)(__VA_ARGS__))dlsym(lib, #name); \
  if (!name) abort()
  RTC(rtcNewDevice, Ptr, const char*);
  RTC(rtcNewScene, Ptr, Ptr);
  RTC(rtcNewGeometry, Ptr, Ptr, int);
  RTC(rtcSetNewGeometryBuffer, void*, Ptr, int, unsigned, int, size_t, size_t);
  RTC(rtcCommitGeometry, void, Ptr);
  RTC(rtcAttachGeometry, unsigned, Ptr, Ptr);
  RTC(rtcCommitScene, void, Ptr);
  RTC(rtcIntersect1, void, Ptr, Query*, Ptr);
  RTC(rtcOccluded1, void, Ptr, Ray*, Ptr);
  intersectRay = rtcIntersect1;
  occludeRay = rtcOccluded1;
  Ptr device = rtcNewDevice(nullptr);
  scene = rtcNewScene(device);
  auto geometry = rtcNewGeometry(device, 0);
  V* vertices = (V*)rtcSetNewGeometryBuffer(geometry, 1, 0, 0x9003, 12, 3 * tris.size());
  unsigned* indices = (unsigned*)rtcSetNewGeometryBuffer(geometry, 0, 0, 0x5003, 12, tris.size());
  for (unsigned i = 0; i < tris.size(); i++) {
    vertices[i * 3] = tris[i].a;
    vertices[i * 3 + 1] = tris[i].b;
    vertices[i * 3 + 2] = tris[i].c;
    for (int j = 0; j < 3; j++) indices[i * 3 + j] = 3 * i + j;
  }
  rtcCommitGeometry(geometry);
  rtcAttachGeometry(scene, geometry);
  rtcCommitScene(scene);
}
template <typename F>
void each(int n, F fn) {
  atomic<int> next = 0;
  vector<thread> workers;
  for (int i = 0; i < min(10u, thread::hardware_concurrency()); i++)
    workers.emplace_back([&]() {
      for (;;) {
        int start = next.fetch_add(32);
        if (start >= n) break;
        for (int j = start; j < min(n, start + 32); j++) fn(j);
      }
    });
  for (auto& t : workers) t.join();
}
float random01(unsigned a) {
  a = (a ^ (a >> 16)) * 0x7feb352du;
  a = (a ^ (a >> 15)) * 0x846ca68bu;
  return ((a ^ (a >> 16)) >> 8) * (1.f / 16777216);
}
struct Cube {
  V sides[6];
  V get(V n) const {
    return sides[n.x > 0] * (n.x * n.x) + sides[2 + (n.y > 0)] * (n.y * n.y) +
           sides[4 + (n.z > 0)] * (n.z * n.z);
  }
  void add(V dir, V l) {
    sides[dir.x > 0] += l * fabs(dir.x);
    sides[2 + (dir.y > 0)] += l * fabs(dir.y);
    sides[4 + (dir.z > 0)] += l * fabs(dir.z);
  }
};
struct Light {
  V pos;
  float w, d;
};
struct Patch {
  float x, y, w, h;
  V origin, a, b;
};
int nx, ny, nz, W, H;
float step;
V origin, sun;
vector<Light> lights;
vector<Cube> current;
bool visible(V p, V dir, float end) {
  Ray ray{p, .0004f, dir, 0, end};
  occludeRay(scene, &ray, nullptr);
  return ray.far > 0;
}
V lookup(V p, V n) {
  V v = (p + n * (step * .58f) - origin) * (1 / step) - V{.5, .5, .5};
  int x = clamp((int)v.x, 0, nx - 2), y = clamp((int)v.y, 0, ny - 2), z = clamp((int)v.z, 0, nz - 2);
  float a = clamp(v.x - x, 0.f, 1.f), b = clamp(v.y - y, 0.f, 1.f), c = clamp(v.z - z, 0.f, 1.f);
  V result{};
  for (int k = 0; k < 2; k++)
    for (int j = 0; j < 2; j++) {
      int off = x + nx * ((y + j) + ny * (z + k));
      result += (current[off].get(n) * (1 - a) + current[off + 1].get(n) * a) *
                ((j ? b : 1 - b) * (k ? c : 1 - c));
    }
  return result;
}
V radiance(V p, V d, int bounce) {
  Query hit;
  hit.ray = {p, .00036f, d, 0, 50.f};
  intersectRay(scene, &hit, nullptr);
  if (hit.geom == ~0u) {
    // Visible portions of the opposite tower and street return much less
    // radiance than the open sky. Account for coated glazing at grazing angles.
    V sky = V{3.49f, 3.99f, 4.25f} * (.87f + .4f * d.y);
    if (d.x > .001f && p.x <= 10.601f) {
      V wall = p + d * ((10.6f - p.x) / d.x);
      if (wall.z <= 10.4f && wall.z >= -24.9f && wall.y > 0 && wall.y < 3.2f) {
        V atTower = p + d * ((30.f - p.x) / d.x);
        if (atTower.z > -17.6f && atTower.z < .75f && atTower.y < 12.f)
          sky = sky * V{.246f, .352f, .383f};
        else if (atTower.z > 5.8f && atTower.z < 31.6f && atTower.y < 16.f)
          sky = sky * V{.51f, .54f, .55f};
        float g = 1.f - d.x;
        sky = sky * (1.f - .88f * g * g * g * g * g);
      }
    }
    return sky;
  }
  const V albedo = tris[hit.tri].color;
  if (albedo.x < -1.5f) return (albedo.z > .5f ? V{1.f, .66f, .45f} : V{.63f, .675f, .72f}) * albedo.y;
  if (albedo.x < 0) return {.142f, .155f, .159f};  // diffuse transmission of roller fabric
  V n = hit.normal.unit();
  if (n.dot(d) > 0) n = n * -1;
  V x = p + d * hit.ray.far;
  V l = bounce ? lookup(x, n) : V{};
  float cosTheta = n.dot(sun);
  if (cosTheta > 0 && x.x > 3.6f && visible(x + n * .0015f, sun, 20.f))
    l += V{2.14f, 2.08f, 2.0f} * cosTheta;
  return albedo * l;
}
template <typename F>
void lines(V p, float jitter, int samples, F accumulate) {
  for (auto& lamp : lights) {
    V to = lamp.pos - p;
    if (to.y < .03f) continue;
    float length = lamp.w + lamp.d;
    V axis = lamp.w > 0 ? V{1, 0, 0} : V{0, 0, 1};
    float along = to.dot(axis);
    V delta = to - axis * along;
    float r = sqrtf(delta.dot(delta));
    if (r > 8.2f || fabs(along) > length * .5f + 7.f) continue;
    // Uniform angular sampling along the strip, including the solid angle Jacobian.
    float start = atan2f(along - length * .5f, r), end = atan2f(along + length * .5f, r);
    int count = max(1, int((end - start) * samples + .5f));
    float da = (end - start) / count;
    for (int i = 0; i < count; i++) {
      float a = start + (i + jitter) * da;
      V d = delta * (cosf(a) / r) + axis * sinf(a);
      float energy = d.y * da / r * .352f;
      if (visible(p, d, to.y / d.y - .004f)) accumulate(d, V{1, .974f, .953f} * energy);
    }
  }
}
auto startTime = chrono::steady_clock::now();
void logTime(const char* tag) {
  printf("%.1fs %s\n", chrono::duration<double>(chrono::steady_clock::now() - startTime).count(), tag);
  fflush(stdout);
}
void probes(int samples, int iterations) {
  int total = nx * ny * nz;
  vector<Cube> next(total), direct(total);
  current.resize(total);
  vector<V> rays(samples);
  for (int i = 0; i < samples; i++) {
    float y = (i + .5f) / samples * 2.f - 1.f, r = sqrtf(1 - y * y), a = i * 2.39996323f;
    rays[i] = {r * cosf(a), y, r * sinf(a)};
  }
  each(total, [&](int i) {
    V p = origin + V{i % nx + .5f, (i / nx) % ny + .5f, i / (nx * ny) + .5f} * step;
    lines(p, random01(i), 6, [&](V d, V l) { direct[i].add(d, l); });
  });
  logTime("strip lights");
  for (int b = 0; b < iterations; b++) {
    each(total, [&](int i) {
      V p = origin + V{i % nx + .5f, (i / nx) % ny + .5f, i / (nx * ny) + .5f} * step;
      float a = random01(i + b * total) * 6.2831853f, c = cosf(a), s = sinf(a);
      Cube sum = direct[i];
      for (V v : rays) {
        V d = {v.x * c + v.z * s, v.y, v.z * c - v.x * s};
        sum.add(d, radiance(p, d, b) * (4.f / samples));
      }
      next[i] = sum;
    });
    current.swap(next);
    logTime("radiance volume bounce");
  }
}
void writeRGB(FILE* out, V v) {
  auto encode = [](float x) { return (unsigned char)min(255.f, sqrtf(max(x, 0.f) / 6.f) * 255 + .5f); };
  unsigned char data[4] = {encode(v.x), encode(v.y), encode(v.z), 255};
  fwrite(data, 4, 1, out);
}
int main(int argc, char** argv) {
  if (argc != 5) {
    puts("bake /path/to/libembree4 samples input output");
    return 1;
  }
  FILE* f = fopen(argv[3], "rb");
  if (!f) return 1;
  auto get = [&]() {
    float x;
    if (!fread(&x, 4, 1, f)) abort();
    return x;
  };
  W = get();
  H = get();
  unsigned hashValue = (unsigned)get();
  hashValue |= (unsigned)get() << 16;
  step = get();
  nx = get();
  ny = get();
  nz = get();
  origin = {get(), get(), get()};
  sun = V{get(), get(), get()}.unit();
  lights.resize(get());
  vector<Patch> charts((int)get());
  tris.resize(get());
  fread(lights.data(), sizeof(Light), lights.size(), f);
  fread(charts.data(), sizeof(Patch), charts.size(), f);
  if (fread(tris.data(), sizeof(Triangle), tris.size(), f) != tris.size()) abort();
  struct SurfacePoint {
    V p, n;
  };
  vector<SurfacePoint> points((unsigned)get());
  if (fread(points.data(), sizeof(SurfacePoint), points.size(), f) != points.size()) abort();
  fclose(f);
  printf("Atlas %dx%d, %zu triangles, %zu charts, %zu luminaires\n", W, H, tris.size(), charts.size(),
         lights.size());
  initialize(argv[1]);
  logTime("BVH");
  int samples = atoi(argv[2]);
  probes(max(48, samples), samples < 32 ? 2 : 4);
  vector<V> raw(W * H), filtered(W * H);
  struct Row {
    int chart, y;
  };
  vector<Row> rows;
  for (int k = 0; k < charts.size(); k++)
    for (int j = 0; j < charts[k].h; j++) rows.push_back({k, j});
  vector<V> rays(samples);
  for (int i = 0; i < samples; i++) {
    float t = (i + .5f) / samples, r = sqrtf(t), a = i * 2.39996323f;
    rays[i] = {r * cosf(a), r * sinf(a), sqrtf(1 - t)};
  }
  each(rows.size(), [&](int index) {
    auto [k, j] = rows[index];
    auto [x, y, w, h, o, a, b] = charts[k];
    V n = b.cross(a).unit(), u = a.unit(), v = b.unit();
    for (int i = 0; i < w; i++) {
      int off = (y + j) * W + x + i;
      V p = o + a * ((i + .15f) / (w - .7f)) + b * ((j + .15f) / (h - .7f)) + n * .00072f;
      float phi = random01(off) * 6.2831853f, c = cosf(phi), s = sinf(phi);
      V tangent = u * c + v * s, bitangent = v * c - u * s, sum{};
      for (V r : rays) sum += radiance(p, tangent * r.x + bitangent * r.y + n * r.z, 1);
      sum = sum * (1.f / samples);
      lines(p, random01(off + 137), samples < 32 ? 3 : 10,
            [&](V d, V l) { sum += l * max(n.dot(d), 0.f); });
      raw[off] = sum;
    }
  });
  logTime("final gather");
  vector<V> vertexLight(points.size());
  each(points.size(), [&](int i) {
    V n = points[i].n.unit(), p = points[i].p + n * .00064f;
    if (n.dot(n) < .1f) return;
    V u = n.cross(fabsf(n.x) < .85f ? V{1, 0, 0} : V{0, 1, 0}).unit(), v = n.cross(u);
    float phi = random01(i) * 6.2831853f, c = cosf(phi), s = sinf(phi);
    V tangent = u * c + v * s, bitangent = v * c - u * s, sum{};
    for (V r : rays) sum += radiance(p, tangent * r.x + bitangent * r.y + n * r.z, 1);
    sum = sum * (1.f / samples);
    lines(p, random01(i + 672), samples < 64 ? 4 : 12, [&](V d, V l) { sum += l * max(n.dot(d), 0.f); });
    // Blend in a little local irradiance to avoid discontinuities at
    // intersecting parts of very small plastic and metal fittings.
    vertexLight[i] = sum * .9f + lookup(p, n) * .1f;
  });
  logTime("surface vertices");
  each(rows.size(), [&](int idx) {
    auto [k, j] = rows[idx];
    auto [x, y, w, h, o, a, b] = charts[k];
    for (int i = 0; i < w; i++) {
      int off = (y + j) * W + x + i;
      V s{};
      float weight = 0;
      for (int dy = -2; dy <= 2; dy++)
        for (int dx = -2; dx <= 2; dx++) {
          if (i + dx < 0 || i + dx >= w || j + dy < 0 || j + dy >= h) continue;
          V l = raw[off + dy * W + dx], diff = l - raw[off];
          float t = expf(-.38f * (dx * dx + dy * dy) - diff.dot(diff) / (.045f + .4f * raw[off].y));
          s += l * t;
          weight += t;
        }
      for (int dv = -(j == 0); dv <= (j == h - 1); dv++)
        for (int du = -(i == 0); du <= (i == w - 1); du++)
          filtered[off + dv * W + du] = s * (1 / weight);
    }
  });
  f = fopen(argv[4], "wb");
  fwrite(&hashValue, 4, 1, f);
  for (int i = 0; i < 6; i++)
    for (auto& cube : current) writeRGB(f, cube.sides[i]);
  for (auto v : filtered) writeRGB(f, v);
  for (auto v : vertexLight) writeRGB(f, v);
  fclose(f);
  logTime("done");
}

// What the gateway does with what it hears, kept apart from the radio and the network so it can be
// tested on a computer (pio test -e native). No Arduino types in here: only the standard library.
#pragma once
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <map>
#include <string>
#include <utility>
#include <vector>

namespace sightings {

struct Heard {
  int rssi;          // loudest in the current window
  uint64_t at;       // ms since epoch when it was loudest (0 = the clock wasn't set)
  int battery;       // percent, -1 if unknown
};

/** What was heard in the current window: one reading per strap. */
using Window = std::map<std::string, Heard>;

/** A reading waiting to be sent, in 16 bytes: a full backlog has to fit in the board's memory beside TLS. */
struct Reading {
  uint64_t at;
  uint8_t mac[6];
  int8_t rssi;
  int8_t battery;
};
/** Readings waiting to be sent, oldest first. */
using Backlog = std::vector<Reading>;

inline Reading pack(const std::string& mac, const Heard& heard) {
  Reading r = {heard.at, {}, static_cast<int8_t>(heard.rssi), static_cast<int8_t>(heard.battery)};
  unsigned part[6] = {};
  std::sscanf(mac.c_str(), "%2x:%2x:%2x:%2x:%2x:%2x", &part[0], &part[1], &part[2], &part[3], &part[4], &part[5]);
  for (int i = 0; i < 6; i++) r.mac[i] = static_cast<uint8_t>(part[i]);
  return r;
}

/** A reading's address as it is sent: "DC:0D:30:AA:4A:11". */
inline std::string macText(const Reading& r) {
  char text[18];
  std::snprintf(text, sizeof text, "%02X:%02X:%02X:%02X:%02X:%02X", r.mac[0], r.mac[1], r.mac[2], r.mac[3], r.mac[4], r.mac[5]);
  return text;
}

/** Records a reading: the loudest one per strap is kept, and the last battery level it reported. */
inline void hear(Window& window, const std::string& mac, int rssi, uint64_t at, int battery) {
  auto it = window.find(mac);
  if (it == window.end()) {
    window[mac] = {rssi, at, battery};
    return;
  }
  if (rssi > it->second.rssi) {
    it->second.rssi = rssi;
    it->second.at = at;
  }
  if (battery >= 0) it->second.battery = battery;
}

/** Eddystone-TLM carries the battery voltage in millivolts; roughly 2.0 V to 3.0 V maps to 0 to 100 %. */
inline int batteryPercent(int millivolts) {
  if (millivolts <= 0) return -1;
  int percent = (millivolts - 2000) / 10;
  if (percent < 0) return 0;
  if (percent > 100) return 100;
  return percent;
}

/** Only straps whose address starts with the prefix are reported; an empty prefix allows all. */
inline bool macAllowed(const std::string& mac, const std::string& prefix) {
  return prefix.empty() || mac.rfind(prefix, 0) == 0;
}

/**
 * Keeps at most two readings per strap per minute: the loudest, and the loudest at least 3 s away from
 * it, because the server wants two readings that far apart at a gate and one a minute in a room.
 * Readings without a time are all kept. The order stays the same.
 */
inline void thin(Backlog& backlog) {
  const std::size_t n = backlog.size();
  std::vector<bool> keep(n, false), done(n, false);
  for (std::size_t i = 0; i < n; i++) {
    if (done[i]) continue;
    const uint64_t at = backlog[i].at;
    if (at == 0) {
      keep[i] = true;
      continue;
    }
    const uint64_t start = at - at % 60000;
    auto same = [&](std::size_t j) {
      const uint64_t t = backlog[j].at;
      return t >= start && t < start + 60000 && std::memcmp(backlog[j].mac, backlog[i].mac, sizeof backlog[i].mac) == 0;
    };
    std::size_t best = i, second = n;
    for (std::size_t j = i; j < n; j++) {
      if (!same(j)) continue;
      done[j] = true;
      if (backlog[j].rssi > backlog[best].rssi) best = j;
    }
    const uint64_t top = backlog[best].at;
    for (std::size_t j = i; j < n; j++) {
      if (!same(j)) continue;
      const uint64_t t = backlog[j].at;
      if ((t > top ? t - top : top - t) < 3000) continue;
      if (second == n || backlog[j].rssi > backlog[second].rssi) second = j;
    }
    keep[best] = true;
    if (second < n) keep[second] = true;
  }
  std::size_t kept = 0;
  for (std::size_t i = 0; i < n; i++) {
    if (!keep[i]) continue;
    if (kept != i) backlog[kept] = std::move(backlog[i]);
    kept++;
  }
  backlog.erase(backlog.begin() + static_cast<std::ptrdiff_t>(kept), backlog.end());
}

/**
 * Adds a window to the backlog, which never holds more than `max` readings (so memory reserved for `max` is
 * enough). When it is full it is thinned, and if that isn't enough, the oldest are dropped.
 */
inline void addToBacklog(Backlog& backlog, const Window& taken, std::size_t max) {
  if (backlog.size() + taken.size() > max) thin(backlog);
  for (const auto& reading : taken) {
    if (backlog.size() >= max) backlog.erase(backlog.begin());
    backlog.push_back(pack(reading.first, reading.second));
  }
}

/**
 * How long to wait (ms) before trying again after `failures` failed tries in a row. The wait doubles
 * from `first` up to `most`, and `random` (any number) places it somewhere in the upper half of that,
 * so readers that lost the server at the same moment don't all come back at the same moment.
 */
inline uint32_t retryAfter(uint32_t failures, uint32_t first, uint32_t most, uint32_t random) {
  if (failures == 0) return 0;
  uint64_t cap = first;
  for (uint32_t i = 1; i < failures && cap < most; i++) cap *= 2;
  if (cap > most) cap = most;
  uint32_t half = static_cast<uint32_t>(cap / 2);
  return half + random % (static_cast<uint32_t>(cap) - half + 1);
}

/** Tries to reach something (Wi-Fi, the server) no more often than retryAfter allows. Times are millis(). */
struct Retry {
  uint32_t first;
  uint32_t most;
  uint32_t failures = 0;
  uint32_t lastTry = 0;
  uint32_t wait = 0;

  Retry(uint32_t first, uint32_t most) : first(first), most(most) {}

  /** Unsigned subtraction keeps this right when millis() wraps around after 49 days. */
  bool due(uint32_t now) const { return failures == 0 || now - lastTry >= wait; }
  void failed(uint32_t now, uint32_t random) {
    failures++;
    lastTry = now;
    wait = retryAfter(failures, first, most, random);
  }
  void succeeded() { failures = 0; }
};

/** Why Wi-Fi did not connect, from the ESP32's disconnect reason code. */
inline const char* wifiProblem(uint8_t reason) {
  if (reason == 201) return "no network with this name";
  if (reason == 15 || reason == 202 || reason == 204) return "wrong password, or the signal is too weak";
  return "could not connect";
}

/** What `show` prints after tls=: what this build will do, not just the saved setting. */
inline const char* tlsLine(bool stored, bool plainAllowed) {
  if (stored) return "on";
  if (plainAllowed) return "off";
  return "on (this build always uses TLS; the saved \"off\" is ignored)";
}

}  // namespace sightings

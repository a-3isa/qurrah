// Runs on a computer: pio test -e native
#include <unity.h>
#include <algorithm>
#include <cstdio>
#include <sightings.h>

using namespace sightings;

void setUp() {}
void tearDown() {}

static const std::string STRAP = "DC:0D:30:AA:4A:11";

/** The address of strap number n: 11 is DC:0D:30:00:00:0B. */
static std::string strap(int n) {
  char mac[18];
  snprintf(mac, sizeof mac, "DC:0D:30:00:00:%02X", n);
  return mac;
}

void test_keeps_the_loudest_reading_and_when_it_was_heard() {
  Window w;
  hear(w, STRAP, -80, 1000, -1);
  hear(w, STRAP, -60, 2000, -1);  // louder: replaces
  hear(w, STRAP, -70, 3000, -1);  // quieter: ignored
  TEST_ASSERT_EQUAL(1, (int)w.size());
  TEST_ASSERT_EQUAL_INT(-60, w[STRAP].rssi);
  TEST_ASSERT_EQUAL_UINT64(2000, w[STRAP].at);
}

void test_an_equally_loud_reading_does_not_move_the_time() {
  Window w;
  hear(w, STRAP, -60, 1000, -1);
  hear(w, STRAP, -60, 2000, -1);
  TEST_ASSERT_EQUAL_UINT64(1000, w[STRAP].at);
}

void test_keeps_the_last_known_battery_even_from_a_quieter_reading() {
  Window w;
  hear(w, STRAP, -60, 1000, 80);
  hear(w, STRAP, -90, 2000, 75);  // quieter, but a newer battery level
  hear(w, STRAP, -50, 3000, -1);  // louder, no battery in this frame: the level stays
  TEST_ASSERT_EQUAL_INT(75, w[STRAP].battery);
  TEST_ASSERT_EQUAL_INT(-50, w[STRAP].rssi);
}

void test_counts_each_strap_on_its_own() {
  Window w;
  hear(w, "DC:0D:30:00:00:01", -60, 1, -1);
  hear(w, "DC:0D:30:00:00:02", -70, 1, -1);
  TEST_ASSERT_EQUAL(2, (int)w.size());
}

void test_battery_percent_follows_the_two_to_three_volt_range() {
  TEST_ASSERT_EQUAL_INT(0, batteryPercent(2000));
  TEST_ASSERT_EQUAL_INT(50, batteryPercent(2500));
  TEST_ASSERT_EQUAL_INT(99, batteryPercent(2999));
  TEST_ASSERT_EQUAL_INT(100, batteryPercent(3000));
}

void test_battery_percent_stays_between_zero_and_a_hundred() {
  TEST_ASSERT_EQUAL_INT(0, batteryPercent(1));
  TEST_ASSERT_EQUAL_INT(0, batteryPercent(1500));
  TEST_ASSERT_EQUAL_INT(100, batteryPercent(3500));
  TEST_ASSERT_EQUAL_INT(100, batteryPercent(65535));
}

void test_battery_percent_is_unknown_without_a_voltage() {
  TEST_ASSERT_EQUAL_INT(-1, batteryPercent(0));
  TEST_ASSERT_EQUAL_INT(-1, batteryPercent(-5));
}

void test_only_straps_with_the_prefix_are_allowed() {
  TEST_ASSERT_TRUE(macAllowed("DC:0D:30:AA:4A:11", "DC:0D:30"));
  TEST_ASSERT_FALSE(macAllowed("AA:0D:30:AA:4A:11", "DC:0D:30"));
  TEST_ASSERT_FALSE(macAllowed("DC:0D:3", "DC:0D:30"));  // shorter than the prefix
}

void test_an_empty_prefix_allows_every_address() {
  TEST_ASSERT_TRUE(macAllowed("AA:BB:CC:DD:EE:FF", ""));
}

void test_backlog_keeps_everything_while_it_has_room() {
  Backlog b;
  Window w;
  hear(w, strap(1), -60, 1, -1);
  hear(w, strap(2), -60, 1, -1);
  addToBacklog(b, w, 5);
  addToBacklog(b, w, 5);
  TEST_ASSERT_EQUAL(4, (int)b.size());
}

void test_backlog_drops_the_oldest_when_full() {
  Backlog b;
  for (int i = 1; i <= 5; i++) {
    Window w;
    hear(w, strap(i), -60, (uint64_t)i, -1);
    addToBacklog(b, w, 3);
  }
  TEST_ASSERT_EQUAL(3, (int)b.size());
  TEST_ASSERT_EQUAL_STRING(strap(3).c_str(), macText(b[0]).c_str());  // straps 1 and 2 were the oldest
  TEST_ASSERT_EQUAL_STRING(strap(5).c_str(), macText(b[2]).c_str());
}

void test_backlog_cap_applies_to_one_big_window() {
  Backlog b;
  Window w;
  for (int i = 0; i < 10; i++) hear(w, strap(100 + i), -60, (uint64_t)i, -1);
  addToBacklog(b, w, 4);
  TEST_ASSERT_EQUAL(4, (int)b.size());
}

void test_a_full_backlog_keeps_two_readings_a_minute_for_each_strap() {
  Backlog b;
  const uint64_t minute = 29000000ull * 60000;
  // One strap heard every 10 s for two minutes, loudest at 20 s and next loudest right beside it at 21 s.
  const int rssi[] = {-80, -75, -60, -70, -78, -79};
  for (int m = 0; m < 2; m++) {
    for (int i = 0; i < 6; i++) b.push_back(pack(STRAP, {rssi[i], minute + m * 60000 + i * 10000, -1}));
    b.push_back(pack(STRAP, {-61, minute + m * 60000 + 21000, -1}));
  }
  Window w;
  hear(w, strap(1), -60, minute + 120000, -1);
  addToBacklog(b, w, 14);
  TEST_ASSERT_EQUAL(5, (int)b.size());
  TEST_ASSERT_TRUE(b[0].at == minute + 20000);
  TEST_ASSERT_TRUE(b[1].at == minute + 30000);  // not the one a second later: a gate needs 3 s between them
  TEST_ASSERT_TRUE(b[2].at == minute + 80000);
  TEST_ASSERT_EQUAL_STRING(strap(1).c_str(), macText(b[4]).c_str());
}

void test_a_stored_reading_is_small_and_loses_nothing() {
  TEST_ASSERT_EQUAL(16, (int)sizeof(Reading));  // 1,500 of them have to fit beside TLS
  Reading r = pack(STRAP, {-127, 29000000ull * 60000 + 1, 100});
  TEST_ASSERT_EQUAL_STRING(STRAP.c_str(), macText(r).c_str());
  TEST_ASSERT_EQUAL_INT(-127, r.rssi);
  TEST_ASSERT_TRUE(r.at == 29000000ull * 60000 + 1);
  TEST_ASSERT_EQUAL_INT(100, r.battery);
  TEST_ASSERT_EQUAL_INT(-1, pack(STRAP, {-60, 1, -1}).battery);
}

void test_a_class_offline_for_25_minutes_keeps_every_minute() {
  Backlog b;
  b.reserve(1500);
  const Reading* place = b.data();
  const uint64_t minute = 29000000ull * 60000;
  for (int t = 0; t < 25 * 60; t += 5) {  // 28 straps, a window every 5 s
    Window w;
    for (int s = 0; s < 28; s++) hear(w, strap(s), -60 - (t + s) % 20, minute + t * 1000ull + s, -1);
    addToBacklog(b, w, 1500);
    TEST_ASSERT_TRUE(b.size() <= 1500);
    TEST_ASSERT_TRUE(b.data() == place);  // never asks for a bigger block: the board has none to give
  }
  bool heard[28][25] = {};
  for (const auto& r : b) heard[r.mac[5]][(r.at - minute) / 60000] = true;
  for (auto& strap : heard)
    for (bool m : strap) TEST_ASSERT_TRUE(m);
}

void test_retry_waits_double_each_time_up_to_the_most() {
  // random = 0 gives the shortest wait: half of the cap.
  TEST_ASSERT_EQUAL_UINT32(0, retryAfter(0, 2000, 60000, 0));
  TEST_ASSERT_EQUAL_UINT32(1000, retryAfter(1, 2000, 60000, 0));
  TEST_ASSERT_EQUAL_UINT32(2000, retryAfter(2, 2000, 60000, 0));
  TEST_ASSERT_EQUAL_UINT32(4000, retryAfter(3, 2000, 60000, 0));
  TEST_ASSERT_EQUAL_UINT32(30000, retryAfter(10, 2000, 60000, 0));
  TEST_ASSERT_EQUAL_UINT32(30000, retryAfter(4000000000u, 2000, 60000, 0));  // no overflow
}

void test_retry_waits_stay_in_the_upper_half_of_the_cap() {
  for (uint32_t r = 0; r < 100000; r += 997) {
    uint32_t w = retryAfter(1, 2000, 60000, r * 2654435761u);
    TEST_ASSERT_TRUE(w >= 1000 && w <= 2000);
    w = retryAfter(20, 2000, 60000, r * 2654435761u);
    TEST_ASSERT_TRUE(w >= 30000 && w <= 60000);
  }
}

void test_readers_that_failed_together_come_back_spread_out() {
  std::map<uint32_t, int> perSecond;
  for (uint32_t r = 0; r < 200; r++) perSecond[retryAfter(6, 2000, 60000, r * 2654435761u) / 1000]++;
  int busiest = 0;
  for (const auto& s : perSecond) busiest = std::max(busiest, s.second);
  TEST_ASSERT_TRUE(perSecond.size() >= 10);  // the 200 retries land in many different seconds
  TEST_ASSERT_TRUE(busiest <= 40);
}

void test_retry_is_due_at_once_then_only_after_the_wait() {
  Retry r(2000, 60000);
  TEST_ASSERT_TRUE(r.due(5));
  r.failed(100, 0);  // waits 1000 ms
  TEST_ASSERT_FALSE(r.due(600));
  TEST_ASSERT_TRUE(r.due(1100));
  r.failed(1100, 0);  // waits 2000 ms
  TEST_ASSERT_FALSE(r.due(3000));
  TEST_ASSERT_TRUE(r.due(3100));
  r.succeeded();
  TEST_ASSERT_TRUE(r.due(3101));
  r.failed(3101, 0);
  TEST_ASSERT_EQUAL_UINT32(1000, r.wait);  // starts again from the first wait
}

void test_retry_survives_millis_wrapping_around() {
  Retry r(2000, 60000);
  r.failed(0xFFFFFF00u, 0);  // 1000 ms wait, 256 ms before the wrap
  TEST_ASSERT_FALSE(r.due(100));
  TEST_ASSERT_TRUE(r.due(800));
}

void test_says_why_wifi_failed() {
  TEST_ASSERT_EQUAL_STRING("no network with this name", wifiProblem(201));
  for (uint8_t r : {15, 202, 204}) TEST_ASSERT_EQUAL_STRING("wrong password, or the signal is too weak", wifiProblem(r));
  TEST_ASSERT_EQUAL_STRING("could not connect", wifiProblem(99));
}

void test_the_tls_line_says_what_the_build_will_do() {
  TEST_ASSERT_EQUAL_STRING("on", tlsLine(true, false));
  TEST_ASSERT_EQUAL_STRING("on", tlsLine(true, true));
  TEST_ASSERT_EQUAL_STRING("off", tlsLine(false, true));
  TEST_ASSERT_EQUAL_STRING("on (this build always uses TLS; the saved \"off\" is ignored)", tlsLine(false, false));
}

int main(int, char**) {
  UNITY_BEGIN();
  RUN_TEST(test_keeps_the_loudest_reading_and_when_it_was_heard);
  RUN_TEST(test_an_equally_loud_reading_does_not_move_the_time);
  RUN_TEST(test_keeps_the_last_known_battery_even_from_a_quieter_reading);
  RUN_TEST(test_counts_each_strap_on_its_own);
  RUN_TEST(test_battery_percent_follows_the_two_to_three_volt_range);
  RUN_TEST(test_battery_percent_stays_between_zero_and_a_hundred);
  RUN_TEST(test_battery_percent_is_unknown_without_a_voltage);
  RUN_TEST(test_only_straps_with_the_prefix_are_allowed);
  RUN_TEST(test_an_empty_prefix_allows_every_address);
  RUN_TEST(test_backlog_keeps_everything_while_it_has_room);
  RUN_TEST(test_backlog_drops_the_oldest_when_full);
  RUN_TEST(test_backlog_cap_applies_to_one_big_window);
  RUN_TEST(test_a_full_backlog_keeps_two_readings_a_minute_for_each_strap);
  RUN_TEST(test_a_stored_reading_is_small_and_loses_nothing);
  RUN_TEST(test_a_class_offline_for_25_minutes_keeps_every_minute);
  RUN_TEST(test_retry_waits_double_each_time_up_to_the_most);
  RUN_TEST(test_retry_waits_stay_in_the_upper_half_of_the_cap);
  RUN_TEST(test_readers_that_failed_together_come_back_spread_out);
  RUN_TEST(test_retry_is_due_at_once_then_only_after_the_wait);
  RUN_TEST(test_retry_survives_millis_wrapping_around);
  RUN_TEST(test_says_why_wifi_failed);
  RUN_TEST(test_the_tls_line_says_what_the_build_will_do);
  return UNITY_END();
}

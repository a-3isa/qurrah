// Bench wrapper: waits 3 s before the sketch starts the radio, so a weak USB
// supply shows itself at a known moment. The brownout reset stays ON, so the
// board restarts by itself when the power dips.
#include <Arduino.h>
#include <Preferences.h>
#include <NimBLEDevice.h>
#include <rom/ets_sys.h>
extern "C" void initVariant() {
  ets_printf("\nbench: up, radio in 3 s\n");
  delay(3000);
  ets_printf("bench: starting the sketch\n");
}
#include "D:/school-system/school-system-auto/firmware/fake-strap/fake-strap.ino"

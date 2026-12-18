"""Serial bridge for one ESP32 on the bench.

    python board.py COM7 gateway        (run in the background, one per board)

- Opens the port WITHOUT resetting the board.
- Logs every line to ../logs/serial-<name>.log with the Cairo time.
- Sends each new line appended to ../logs/cmd-<name>.txt to the board.
- Survives power cuts and unplugging: logs PORT LOST / PORT BACK and reconnects.

Special commands (lines in the cmd file):
    !reset      hardware reset through the USB chip (RTS pulse); not a power cut
    !wifi       sends "set ssid" and "set pass" from %USERPROFILE%\\.school-bench\\wifi.txt
                (line 1: network name, line 2: password). Neither is ever logged.
    !quit       stops this bridge
"""
import os
import sys
import time
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import serial

CAIRO = ZoneInfo("Africa/Cairo")
LOGS = Path(__file__).resolve().parent.parent / "logs"
WIFI = Path(os.environ["USERPROFILE"]) / ".school-bench" / "wifi.txt"


def main(port: str, name: str) -> None:
    LOGS.mkdir(exist_ok=True)
    out = open(LOGS / f"serial-{name}.log", "a", encoding="utf-8")
    cmds = LOGS / f"cmd-{name}.txt"
    cmds.touch()
    done = cmds.stat().st_size  # commands from an earlier run are not repeated

    def log(kind: str, text: str) -> None:
        line = f"{datetime.now(CAIRO):%H:%M:%S.%f}"[:-3] + f" {kind} {text}"
        out.write(line + "\n")
        out.flush()
        print(line, flush=True)

    def secrets() -> list[str]:
        if not WIFI.exists():
            return []
        return [s for s in WIFI.read_text(encoding="utf-8-sig").splitlines() if s.strip()]

    def clean(text: str) -> str:
        for s in secrets():
            text = text.replace(s, "<wifi>")
        return text

    def connect() -> serial.Serial:
        s = serial.Serial()
        s.port, s.baudrate, s.timeout = port, 115200, 0.1
        s.dtr = s.rts = False  # set before open(): otherwise opening the port resets an ESP32
        s.open()
        return s

    link, buf, lost = None, b"", False
    while True:
        try:
            if link is None:
                link = connect()
                log("##", "PORT BACK" if lost else f"PORT OPEN {port}")
                lost = False
            buf += link.read(4096)
            while b"\n" in buf:
                raw, buf = buf.split(b"\n", 1)
                log("<<", clean(raw.decode("utf-8", "replace").rstrip("\r")))

            if cmds.stat().st_size > done:
                with open(cmds, "rb") as f:
                    f.seek(done)
                    new = f.read()
                if not new.endswith(b"\n"):
                    continue  # still being written
                done += len(new)
                for cmd in new.decode("utf-8-sig").splitlines():
                    cmd = cmd.strip("\r\n")
                    if not cmd:
                        continue
                    if cmd == "!quit":
                        log("##", "QUIT")
                        return
                    if cmd == "!reset":
                        log(">>", "!reset")
                        link.rts = True
                        time.sleep(0.2)
                        link.rts = False
                        continue
                    if cmd == "!wifi":
                        ssid, password = (secrets() + ["", ""])[:2]
                        if not ssid:
                            log("##", f"WIFI FILE MISSING {WIFI}")
                            continue
                        log(">>", "set ssid <wifi> / set pass <wifi>")
                        for line in (f"set ssid {ssid}", f"set pass {password}"):
                            link.write((line + "\n").encode())
                            time.sleep(0.4)
                        continue
                    log(">>", "set secret <redacted>" if cmd.startswith("set secret ") else clean(cmd))
                    link.write((cmd + "\n").encode())
                    time.sleep(0.4)  # the firmware reads one line per loop
        except (serial.SerialException, OSError) as e:
            if link is not None or not lost:
                log("##", f"PORT LOST ({type(e).__name__})")
            lost = True
            try:
                if link is not None:
                    link.close()
            except Exception:
                pass
            link = None
            time.sleep(0.5)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])

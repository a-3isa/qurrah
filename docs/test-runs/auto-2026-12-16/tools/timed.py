"""Types commands into the boards at set Cairo times, so the day runs to the second.

    python timed.py ../logs/board-day.txt        (run in the background)

Each line:  HH:MM:SS <board name> <command>      (# starts a comment)
The command is appended to ../logs/cmd-<name>.txt, which board.py sends.
The file is read again every half second, so later lines can be added or changed during the day.
Lines whose time passed more than 60 s ago when first read are skipped and reported.
"""
import sys
import time
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

CAIRO = ZoneInfo("Africa/Cairo")
LOGS = Path(__file__).resolve().parent.parent / "logs"


def seconds(text: str) -> int:
    h, m, s = text.split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def main(path: Path) -> None:
    done: set[str] = set()
    while True:
        now = datetime.now(CAIRO)
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or line in done:
                continue
            try:
                at, name, command = line.split(" ", 2)
                late = seconds(f"{now:%H:%M:%S}") - seconds(at)
            except ValueError:
                print("not understood:", line, flush=True)
                done.add(line)
                continue
            if late < 0:
                continue
            done.add(line)
            shown = "set secret <redacted>" if command.startswith("set secret ") else command
            if late > 60:
                print(f"{now:%H:%M:%S} SKIPPED (late) {at} {name} {shown}", flush=True)
                continue
            with open(LOGS / f"cmd-{name}.txt", "a", encoding="utf-8", newline="\n") as f:
                f.write(command + "\n")
            print(f"{now:%H:%M:%S} {name} {shown}", flush=True)
        time.sleep(0.5)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))

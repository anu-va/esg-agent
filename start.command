#!/bin/bash
# Double-click to run the ESG agent on macOS. First run sets everything up.
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
    echo "Python 3 is not installed. Install it from https://www.python.org/downloads/ and run this again."
    read -r -p "Press Enter to close..."
    exit 1
fi
python3 start.py

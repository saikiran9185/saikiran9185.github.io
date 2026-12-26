#!/bin/bash
# Turns each PDF in "My magazines" into a 3D magazine on the website. Nothing is uploaded.
# Name the PDF after the project: ruby.pdf, lota-spray.pdf, real-juice.pdf ...
cd "$(dirname "$0")" || exit 1
/usr/bin/osascript -l JavaScript assets/add-magazines.js "$PWD"
echo
[ -t 0 ] && read -r -p "Press Return to close this window."

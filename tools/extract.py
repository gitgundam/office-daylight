"""Extract every sixth source frame for local alignment checks."""
import sys
from pathlib import Path
import cv2

study = Path("study")
study.mkdir(exist_ok=True)
video = cv2.VideoCapture(sys.argv[1])
if not video.isOpened():
    raise SystemExit("Could not read the input video")
i = 0
while True:
    ok, image = video.read()
    if not ok:
        break
    if i % 6 == 0:
        cv2.imwrite(str(study / f"{i // 6:03}.jpg"), image, [cv2.IMWRITE_JPEG_QUALITY, 96])
    i += 1
video.release()

"""Stream camera frames into FFmpeg. Coordinates are in screen points, `scale` turns them into film pixels."""
import json
import sys
import subprocess

import cv2
import numpy as np

cv2.setNumThreads(3)


def draw(frame, row, scale=1, touch=False):
    _, zoom, left, top, x, y, pulse = row
    left, top = left * scale, top * scale
    if x >= 0:
        x, y = x * scale, y * scale
    if touch and pulse <= 0:
        x = -1  # A finger is only seen while it touches the screen.
    h, w = frame.shape[:2]
    if zoom > 1:
        matrix = np.array([[zoom, 0, -left * zoom], [0, zoom, -top * zoom]], np.float64)
        out = cv2.warpAffine(frame, matrix, (w, h), flags=cv2.INTER_CUBIC,
                             borderMode=cv2.BORDER_REPLICATE)
    elif x >= 0:
        out = frame.copy()
    else:
        return frame
    if x >= 0:
        px, py = round((x-left)*zoom), round((y-top)*zoom)
        if pulse > 0:
            r = round((8+20*(1-pulse))*scale)
            reach = round(32*scale)
            x0, x1 = max(0,px-reach), min(w,px+reach+1)
            y0, y1 = max(0,py-reach), min(h,py+reach+1)
            if x0<x1 and y0<y1:
                dst = out[y0:y1, x0:x1]
                ring = dst.copy()
                if touch:
                    cv2.circle(ring, (px-x0,py-y0), round(17*scale), (150, 150, 150), -1, cv2.LINE_AA)
                    cv2.addWeighted(ring, .45*pulse, dst, 1-.45*pulse, 0, dst)
                    return out
                cv2.circle(ring, (px-x0,py-y0), r, (255, 155, 50), round(3*scale), cv2.LINE_AA)
                cv2.addWeighted(ring, pulse, dst, 1-pulse, 0, dst)
        size = scale * (1 + .4*(zoom-1)) * (1-.16*pulse**3)
        arrow = np.array([[0,0],[0,17],[4.5,13],[8.5,21],[12,19],[8,11],[14,11]])
        points = np.rint((arrow*size + [px, py])*16).astype(np.int32)
        cv2.fillPoly(out,[points],(255,255,255),cv2.LINE_AA,4)
        cv2.polylines(out,[points],True,(15,15,15),max(1,round(scale)),cv2.LINE_AA,4)
    return out


def run():
    width, height, plan, *look = json.load(sys.stdin)
    look = look[0] if look else {}
    scale, touch = look.get("scale", 1), look.get("touch", False)
    width, height = round(width * scale), round(height * scale)
    with subprocess.Popen(["ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file",
                           "-f", "mov", "-i", "original.mp4", "-an", "-vf", f"scale={width}:{height}:flags=bicubic+accurate_rnd+full_chroma_int",
                           "-frames:v", str(plan[-1][0]+1), "-pix_fmt", "bgr24", "-f", "rawvideo", "-"], stdout=subprocess.PIPE) as decoder:
        try:
            index = -1
            for row in plan:
                while index < row[0]:
                    raw = decoder.stdout.read(width*height*3)
                    frame = np.frombuffer(raw, dtype=np.uint8).reshape(height, width, 3)
                    index += 1
                sys.stdout.buffer.write(draw(frame, row, scale, touch).data)
            if decoder.wait(timeout=5):
                raise RuntimeError("Unable to decode camera source")
        finally:
            if decoder.poll() is None:
                decoder.terminate()


if __name__ == "__main__":
    run()

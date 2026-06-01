import base64
from io import StringIO
from typing import List, Optional, Tuple

import gpxpy

from .models import SLMPoint


def parse_gpx_file(gpx_content: str) -> Tuple[Optional[List[SLMPoint]], Optional[str]]:
    try:
        gpx = gpxpy.parse(StringIO(gpx_content))
        points: List[SLMPoint] = []
        for track in gpx.tracks:
            for segment in track.segments:
                for point in segment.points:
                    points.append(SLMPoint(
                        latitude=point.latitude,
                        longitude=point.longitude,
                        elevation=point.elevation,
                        timestamp=point.time
                    ))
        return points, None
    except Exception as e:
        return None, str(e)

def encode_gpx_file(content: str) -> str:
    return base64.b64encode(content.encode('utf-8')).decode('utf-8')

def decode_gpx_file(encoded_content: str) -> str:
    return base64.b64decode(encoded_content).decode('utf-8')

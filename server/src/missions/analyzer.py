import sys
from typing import List, Optional, Tuple
import math

import numpy as np
from geopy.distance import geodesic
from pyproj import Geod

from ..auth.models import UserModel
from .gpx import decode_gpx_file, parse_gpx_file
from .models import Coordinates, MissionCreate, MissionModel, SLMPoint

# WGS84 ellipsoid for geodesic calculations
geod = Geod(ellps="WGS84")


def analyze_mission(mission: MissionCreate, user: UserModel) -> Tuple[Optional[MissionModel], Optional[str]]:
    print("Analyzing mission...")
    points = None
    if mission.path_file:
        try:
            gpx_content = decode_gpx_file(mission.path_file)
            points, error = parse_gpx_file(gpx_content)
            if error:
                print(f"Error parsing GPX file: {error}")
                return None, f"Invalid GPX file: {error}"
        except Exception as e:
            print(f"Exception processing GPX file: {str(e)}")
            return None, f"Error processing GPX file: {str(e)}"
    
    if points:
        if mission.type == "circle":
            center = mission.start_point
            start_point = mission.end_point
            path_before_line, path_on_line, path_after_line = analyze_points_circle(points, center, start_point, mission.is_geodesic)
        else:
            line = (mission.start_point, mission.end_point)
            path_before_line, path_on_line, path_after_line = analyze_points_straight(points, line, mission.is_geodesic)

    # Calculate duration from path_on_line timestamps
    duration = None
    if path_on_line and len(path_on_line) > 1:
        first_ts = path_on_line[0].timestamp
        last_ts = path_on_line[-1].timestamp
        if first_ts and last_ts:
            duration = (last_ts - first_ts).total_seconds()

    # Calculate additional metrics
    line_length = geodesic(
        (mission.start_point.latitude, mission.start_point.longitude),
        (mission.end_point.latitude, mission.end_point.longitude)
    ).meters
    if mission.type == "circle":
        line_length = 2 * math.pi * line_length

    average_deviation = None
    completion_percentage = None
    is_completed = None
    real_distance_traveled = None
    max_deviation = None

    if path_on_line:
        deviations = [p.deviation for p in path_on_line if p.deviation is not None]
        if deviations:
            average_deviation = sum(deviations) / len(deviations)
            max_deviation = max(deviations)

        t_values = [p.t for p in path_on_line if p.t is not None]
        if t_values:
            completion_percentage = (max(t_values) - min(t_values)) * 100
            if completion_percentage < 1:
                completion_percentage = 0.0
            elif completion_percentage > 99:
                completion_percentage = 100.0
            is_completed = min(t_values) <= 0.01 and max(t_values) >= 0.99

        # Real distance traveled: sum of distances between consecutive points
        real_distance_traveled = 0
        for i in range(1, len(path_on_line)):
            prev = path_on_line[i - 1]
            curr = path_on_line[i]
            dist = geodesic(
                (prev.latitude, prev.longitude),
                (curr.latitude, curr.longitude)
            ).meters
            real_distance_traveled += dist

    mission_date_start = mission.mission_date_start
    mission_date_end = mission.mission_date_end

    print("Mission analyzed successfully.")
    return MissionModel(
        user_id=user.id,
        title=mission.title,
        description=mission.description,
        type=mission.type,
        start_point_latitude=mission.start_point.latitude,
        start_point_longitude=mission.start_point.longitude,
        end_point_latitude=mission.end_point.latitude,
        end_point_longitude=mission.end_point.longitude,
        path_before_line=[p.to_array() for p in path_before_line],
        path_on_line=[p.to_array() for p in path_on_line],
        path_after_line=[p.to_array() for p in path_after_line],
        path_file=mission.path_file,
        duration=duration,
        average_deviation=average_deviation,
        completion_percentage=completion_percentage,
        is_completed=is_completed,
        line_length=line_length,
        real_distance_traveled=real_distance_traveled,
        max_deviation=max_deviation,
        mission_date_start=mission_date_start,
        mission_date_end=mission_date_end,
        is_geodesic=mission.is_geodesic,
    ), None

def point_line_t(point: tuple[float, float], line: tuple[tuple[float, float], tuple[float, float]]) -> float:
    P = np.array(point, dtype=float)
    A = np.array(line[0], dtype=float)
    B = np.array(line[1], dtype=float)
    AB = B - A
    AP = P - A
    # Project AP onto AB to find the parameter t along the line
    return np.dot(AP, AB) / np.dot(AB, AB)

def point_line_intersection(t: float, line: tuple[tuple[float, float], tuple[float, float]]) -> Tuple[float, float]:
    A = np.array(line[0], dtype=float)
    B = np.array(line[1], dtype=float)
    AB = B - A
    return tuple(A + t * AB)

def geodesic_point_line_t_and_intersection(
    point_lat: float, 
    point_lon: float, 
    start_lat: float, 
    start_lon: float, 
    end_lat: float, 
    end_lon: float
) -> Tuple[float, Tuple[float, float]]:
    """
    Find the parameter t and intersection point on a geodesic line.
    Uses pyproj's geodesic distance and azimuth calculations for reliability.
    Returns (t, (intersection_lon, intersection_lat)).
    """
    # Total distance along the geodesic
    _, _, total_dist = geod.inv(start_lon, start_lat, end_lon, end_lat)
    
    if total_dist == 0:
        return 0.0, (start_lon, start_lat)
    
    # Forward azimuth from start to end
    fwd_azimuth, back_azimuth, _ = geod.inv(start_lon, start_lat, end_lon, end_lat)
    
    # Distance from start to point
    _, _, dist_start_to_point = geod.inv(start_lon, start_lat, point_lon, point_lat)
    
    # Azimuth from start to point
    az_start_to_point, _, _ = geod.inv(start_lon, start_lat, point_lon, point_lat)
    
    # Angular difference between the two azimuths (in radians)
    az_diff = math.radians(az_start_to_point - fwd_azimuth)
    
    # Cross-track distance using sine
    cross_track_dist = math.asin(math.sin(dist_start_to_point / 6371000) * math.sin(az_diff)) * 6371000
    
    # Along-track distance using cosine
    along_track_dist = math.acos(math.cos(dist_start_to_point / 6371000) * math.cos(cross_track_dist / 6371000)) * 6371000
    
    # Adjust sign based on direction
    if math.cos(az_diff) < 0:
        along_track_dist = -along_track_dist
    
    # Parameter t
    t = along_track_dist / total_dist if total_dist > 0 else 0.0
    
    # Clamp t to reasonable bounds
    t = max(-0.1, min(1.1, t))
    
    # Calculate intersection point on the geodesic
    if -0.1 <= t <= 1.1:
        if t <= 0:
            inter_lon, inter_lat = start_lon, start_lat
        elif t >= 1:
            inter_lon, inter_lat = end_lon, end_lat
        else:
            # Point along the geodesic
            inter_lon, inter_lat, _ = geod.fwd(start_lon, start_lat, fwd_azimuth, t * total_dist)
    else:
        inter_lon, inter_lat = start_lon, start_lat
    
    return t, (inter_lon, inter_lat)

def analyze_points_straight(
    points: List[SLMPoint],
    line: Tuple[Coordinates, Coordinates],
    is_geodesic: Optional[bool] = False,
) -> Tuple[List[SLMPoint], List[SLMPoint], List[SLMPoint]]:
    path_before_line: List[SLMPoint] = []
    path_on_line: List[SLMPoint] = []
    path_after_line: List[SLMPoint] = []
    line_tuple = (line[0].longitude, line[0].latitude), (line[1].longitude, line[1].latitude)

    for i in range(len(points)):
        if i % 1000 == 0 and i > 0:
            print(f"Analyzing point {i}/{len(points)}")
        if is_geodesic:
            # Use geodesic line computation
            t, intersection_point = geodesic_point_line_t_and_intersection(
                points[i].latitude, points[i].longitude,
                line[0].latitude, line[0].longitude,
                line[1].latitude, line[1].longitude
            )
            actual_distance_meters = geodesic(
                (points[i].latitude, points[i].longitude),
                (intersection_point[1], intersection_point[0])
            ).meters
        else:
            # Use Euclidean projection
            t = point_line_t((points[i].longitude, points[i].latitude), line_tuple)
            intersection_point = point_line_intersection(t, line_tuple)
            actual_distance_meters = geodesic(
                (points[i].latitude, points[i].longitude),
                (intersection_point[1], intersection_point[0])
            ).meters

        point_with_dev = SLMPoint(
            latitude=points[i].latitude,
            longitude=points[i].longitude,
            elevation=points[i].elevation,
            timestamp=points[i].timestamp,
            t=t,
            intersection_point=intersection_point,
            deviation=actual_distance_meters,
        )

        if (t < 0):
            path_before_line.append(point_with_dev)
        elif (t <= 1):
            path_on_line.append(point_with_dev)
        else:
            path_after_line.append(point_with_dev)

    return path_before_line, path_on_line, path_after_line


def analyze_points_circle(
    points: List[SLMPoint],
    center: Coordinates,
    start_point: Coordinates,
    is_geodesic: Optional[bool] = False,
) -> Tuple[List[SLMPoint], List[SLMPoint], List[SLMPoint]]:
    path_before_line: List[SLMPoint] = []
    path_on_line: List[SLMPoint] = []
    path_after_line: List[SLMPoint] = []
    center_lat, center_lon = center.latitude, center.longitude
    start_lat, start_lon = start_point.latitude, start_point.longitude
    radius = geodesic((center_lat, center_lon), (start_lat, start_lon)).meters

    # Bearing from center to start_point
    _, _, start_bearing = geod.inv(center_lon, center_lat, start_lon, start_lat)

    for i in range(len(points)):
        if i % 1000 == 0 and i > 0:
            print(f"Analyzing point {i}/{len(points)}")
        point_lat, point_lon = points[i].latitude, points[i].longitude

        # Distance from center to point
        _, _, dist_to_center = geod.inv(center_lon, center_lat, point_lon, point_lat)

        if dist_to_center == 0:
            # Point is at center, project to start_point
            projected_lat, projected_lon = start_lat, start_lon
            bearing_proj = start_bearing
        else:
            # Bearing from center to point
            bearing_to_point, _, _ = geod.inv(center_lon, center_lat, point_lon, point_lat)

            # Projected point: from center in direction of bearing_to_point, distance radius
            projected_lon, projected_lat, _ = geod.fwd(center_lon, center_lat, bearing_to_point, radius)

            bearing_proj = bearing_to_point

        # Deviation
        deviation = geodesic((point_lat, point_lon), (projected_lat, projected_lon)).meters

        # t: angular position normalized to 0-1
        angle_diff = (bearing_proj - start_bearing) % 360
        t = angle_diff / 360.0

        point_with_dev = SLMPoint(
            latitude=points[i].latitude,
            longitude=points[i].longitude,
            elevation=points[i].elevation,
            timestamp=points[i].timestamp,
            t=t,
            intersection_point=(projected_lon, projected_lat),
            deviation=deviation,
        )

        if t < 0:
            path_before_line.append(point_with_dev)
        elif t <= 1:
            path_on_line.append(point_with_dev)
        else:
            path_after_line.append(point_with_dev)

    return path_before_line, path_on_line, path_after_line
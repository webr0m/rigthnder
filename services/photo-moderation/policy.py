"""Only explicit-nudity labels are used. No age, identity or gender decisions."""
import math

POLICY = "nudity-v1"
KNOWN = frozenset({
    "FEMALE_GENITALIA_COVERED", "FACE_FEMALE", "BUTTOCKS_EXPOSED", "FEMALE_BREAST_EXPOSED",
    "FEMALE_GENITALIA_EXPOSED", "MALE_BREAST_EXPOSED", "ANUS_EXPOSED", "FEET_EXPOSED",
    "BELLY_COVERED", "FEET_COVERED", "ARMPITS_COVERED", "ARMPITS_EXPOSED", "FACE_MALE",
    "BELLY_EXPOSED", "MALE_GENITALIA_EXPOSED", "ANUS_COVERED", "FEMALE_BREAST_COVERED",
    "BUTTOCKS_COVERED",
})
EXPLICIT = frozenset({
    "BUTTOCKS_EXPOSED", "FEMALE_BREAST_EXPOSED", "FEMALE_GENITALIA_EXPOSED",
    "MALE_GENITALIA_EXPOSED", "ANUS_EXPOSED",
})


def verdict(detections):
    if not isinstance(detections, list):
        return "review"
    scores = []
    for detection in detections:
        if not isinstance(detection, dict):
            return "review"
        if not isinstance(detection.get("class"), str) or detection["class"] not in KNOWN:
            return "review"
        score = detection.get("score")
        if not isinstance(score, (int, float)) or not math.isfinite(score) or not 0 <= score <= 1:
            return "review"
        if detection.get("class") in EXPLICIT:
            scores.append(score)
    if any(score >= 0.65 for score in scores):
        return "rejected"
    if any(score >= 0.40 for score in scores):
        return "review"
    return "approved"

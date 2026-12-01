from math import ceil

def percentile(sorted_values, p):
    """Nearest-rank percentile (0-100) of an already-sorted ascending list."""
    if not sorted_values:
        return None
    if p <= 0:
        return sorted_values[0]
    if p >= 100:
        return sorted_values[-1]
    idx = max(1, int(ceil(len(sorted_values) * p / 100))) - 1
    idx = min(idx, len(sorted_values) - 1)
    return round(sorted_values[idx], 2)

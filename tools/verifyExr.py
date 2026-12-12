"""Read back exported EXRs independently of the WebGL renderer."""
from pathlib import Path

import numpy as np
import OpenEXR

for name in ("Aisle", "Window desk"):
    file = Path("renders") / f"{name}.exr"
    image = OpenEXR.File(str(file)).channels()["RGBA"].pixels
    assert image.shape == (1080, 1920, 4)
    assert image.dtype == np.float16 and np.isfinite(image).all()
    radiance = image[:, :, :3].astype(np.float32)
    assert radiance.min() >= 0
    assert (radiance > 1).mean() > 0.001
    print(name, "min, median, 99th percentile, max", np.percentile(radiance, [0, 50, 99, 100]))

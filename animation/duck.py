"""The Ducky Data duck, walking off: modelled and rendered by Blender.

Run it with:   blender -b -P animation/duck.py
Add  -- --keep-frames  to also save four single frames in animation/check/ to look at.

It writes frontend/public/intro/duck.webp: one loop of the duck's waddle, frame by frame,
side by side on a clear background. The website plays the loop and slides the picture off to
the right when a batter is out for nought; all this file decides is how the duck looks and
how it walks.

Our own duck: a round cream body, amber beak and feet (the site's accent), a dark cricket cap,
and the bat tucked under one wing with its toe dragging behind.
"""
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))   # Blender does not look beside the script
import studio  # noqa: E402

# ---- what to change ----
FRAMES = 16                   # pictures in one step-step loop of the waddle
FRAME_SIZE = 192              # each picture is this many pixels square
SAMPLES = 64
FEATHERS = (0.86, 0.80, 0.66)  # cream, in linear colour
AMBER = (1.0, 0.42, 0.012)     # beak and feet: the site's accent
CAP = (0.012, 0.022, 0.04)     # near-black navy
WILLOW = (0.78, 0.58, 0.30)
GRIP = (0.06, 0.06, 0.07)
EYE = (0.005, 0.005, 0.005)
STRIDE = 0.26                 # how far each foot swings forward and back
BOB = 0.07                    # how far the body rises between steps
LIFT = 0.18                   # the body sits this high on its legs
ROLL = math.radians(5)        # the side-to-side lean of a waddle, as a pitch seen side-on


def shape(kind: str, at: tuple, scale: tuple, made: bpy.types.Material, parent, turn=(0, 0, 0)):
    """One smooth part of the duck: a sphere, cone or cylinder, placed, scaled and coloured."""
    add = {"sphere": bpy.ops.mesh.primitive_uv_sphere_add, "cone": bpy.ops.mesh.primitive_cone_add,
           "cylinder": bpy.ops.mesh.primitive_cylinder_add, "cube": bpy.ops.mesh.primitive_cube_add}[kind]
    add(location=at, rotation=turn)
    part = bpy.context.object
    part.scale = scale
    if kind != "cube":
        bpy.ops.object.shade_smooth()
    part.data.materials.append(made)
    part.parent = parent
    return part


def build_duck() -> tuple:
    """The duck in parts: (body, the two feet). The body carries head, wing, cap and bat."""
    feathers = studio.material("Feathers", FEATHERS, roughness=0.75, grain=0.05)
    amber = studio.material("Amber", AMBER, roughness=0.4, lacquer=0.2)
    cap = studio.material("Cap", CAP, roughness=0.6)
    willow = studio.material("Willow", WILLOW, roughness=0.55, grain=0.08)
    grip = studio.material("Grip", GRIP, roughness=0.8)
    eye = studio.material("Eye", EYE, roughness=0.15, lacquer=1.0)

    root = bpy.data.objects.new("Duck", None)
    bpy.context.scene.collection.objects.link(root)
    body = bpy.data.objects.new("Body", None)
    bpy.context.scene.collection.objects.link(body)
    body.parent = root

    shape("sphere", (0, 0, 0.95), (1.0, 0.72, 0.78), feathers, body)
    shape("cone", (-0.95, 0, 1.22), (0.32, 0.28, 0.42), feathers, body, turn=(0, math.radians(-62), 0))
    shape("sphere", (0.62, 0, 1.95), (0.5, 0.48, 0.5), feathers, body)
    shape("sphere", (1.12, 0, 1.88), (0.3, 0.17, 0.09), amber, body, turn=(0, math.radians(-8), 0))
    shape("sphere", (0.86, -0.42, 2.04), (0.08, 0.04, 0.095), eye, body)
    # The cap: a crown over the head and a brim pointing forward.
    shape("sphere", (0.6, 0, 2.18), (0.5, 0.49, 0.34), cap, body)
    shape("cylinder", (0.98, 0, 2.2), (0.34, 0.36, 0.025), cap, body, turn=(0, math.radians(8), 0))
    # The wing, near side, holding the bat: handle up at the front, toe trailing down behind.
    shape("sphere", (-0.08, -0.68, 1.02), (0.62, 0.12, 0.4), feathers, body, turn=(0, math.radians(-12), 0))
    lean = math.radians(55)
    along = (math.sin(lean), math.cos(lean))         # the bat's long axis, in x and z
    blade, half, handle = (-0.62, 0.52), 0.55, 0.22
    shape("cube", (blade[0], -0.86, blade[1]), (0.14, 0.035, half), willow, body, turn=(0, lean, 0))
    reach = half + handle
    shape("cylinder", (blade[0] + reach * along[0], -0.86, blade[1] + reach * along[1]),
          (0.04, 0.04, handle), grip, body, turn=(0, lean, 0))

    feet = []
    for side, name in ((-0.16, "Near foot"), (0.16, "Far foot")):
        foot = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(foot)
        foot.parent = root
        shape("cylinder", (0.05, side, 0.34), (0.05, 0.05, 0.3), amber, foot)
        shape("cone", (0.24, side, 0.05), (0.36, 0.26, 0.06), amber, foot, turn=(0, math.radians(90), 0))
        feet.append(foot)
    return body, feet


def waddle(body, feet) -> None:
    """One loop: each foot swings forward in turn while the body bobs and rolls with it."""
    for frame in range(FRAMES + 1):
        phase = 2 * math.pi * frame / FRAMES
        for foot, offset in zip(feet, (0, math.pi), strict=True):
            swing = math.sin(phase + offset)
            foot.location = (STRIDE * swing, 0, max(0.0, math.cos(phase + offset)) * 0.12)
            foot.keyframe_insert("location", frame=frame + 1)
        body.location = (0, 0, LIFT + BOB * abs(math.sin(phase)))
        body.rotation_euler = (0, ROLL * math.sin(phase), 0)
        body.keyframe_insert("location", frame=frame + 1)
        body.keyframe_insert("rotation_euler", frame=frame + 1)


def join_side_by_side(files: list[Path]) -> bpy.types.Image:
    frames = []
    for file in files:
        image = bpy.data.images.load(str(file))
        frames.append(np.array(image.pixels[:], dtype=np.float32).reshape(FRAME_SIZE, FRAME_SIZE, 4))
        bpy.data.images.remove(image)
    sheet = bpy.data.images.new("Sheet", width=FRAME_SIZE * len(frames), height=FRAME_SIZE, alpha=True)
    sheet.pixels.foreach_set(np.hstack(frames).ravel())
    return sheet


def main() -> None:
    scene = studio.start_empty_scene(FRAME_SIZE, FRAME_SIZE, SAMPLES)
    waddle(*build_duck())
    studio.add_camera(scene, shows=3.4, looks_at=(0.05, 0, 1.25))
    studio.add_lights(scene, around=(0, 0, 1.2))
    with tempfile.TemporaryDirectory() as folder:
        files = []
        for frame in range(1, FRAMES + 1):
            scene.frame_set(frame)
            files.append(studio.render_png(scene, Path(folder) / f"{frame:03d}.png"))
        if "--keep-frames" in sys.argv:
            studio.CHECK_FOLDER.mkdir(exist_ok=True)
            for file in files[::4]:
                (studio.CHECK_FOLDER / f"duck-{file.name}").write_bytes(file.read_bytes())
        studio.save_webp(scene, join_side_by_side(files), "duck.webp")


if __name__ == "__main__":
    main()

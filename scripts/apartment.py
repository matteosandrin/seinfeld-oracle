"""Batch 19_Exports/5A.glb for the Oracle. Use the reference project's Blender environment.

Run ../seinfeld-aparment/.bpy/bin/python scripts/apartment.py from the Oracle directory.
"""

import gzip
import json
import math
import struct
from collections import defaultdict
from pathlib import Path

import bpy  # Load mathutils from Blender.
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "seinfeld-aparment/Seinfeld_Apartment/19_Exports/5A.glb"
OUTPUT = ROOT / "web/5A.glb.gz"
FRONT = 2.49  # Distance from the sofa to the stage edge.
PIER = 2.39  # Side of the window pier, along the window wall.
INSET = 1.59
PIER_END = 2.938
PIER_DEPTH = 0.463
WINDOW_HEAD = 2.015
SLAT_SPACING = 0.047
EXTRA_SLATS = 4
ENTRY_END = 0.89
KITCHEN_END = 1.124
BEAD_SPACING = 0.051
MAGAZINES = {
    "Magazine | auto": (-0.398, 0.124),
    "Magazine | journal": (-0.381, 0.132),
    "Magazine | road": (-0.407, 0.144),
    "Magazine | sport": (-0.39, 0.14),
}
MAGAZINE_HEIGHT = 0.0062
WORKTOP = 0.920
BAR_DROP = 0.930 - WORKTOP
HOB_DROP = 0.952 - (WORKTOP + 0.002)
BAR_PANELS = {"Base": 0.818, "Vertical lining": 0.834, "End lining": 0.830, "Bar door": 0.812}


def fit_counter(part, local):
    # Match the 44 mm sink and range tops. Move the items on the bar with it.
    if part == "Breakfast surface":
        local.translation.y = WORKTOP - 0.022
        local @= Matrix.Scale(0.044 / 0.046, 4, (0, 1, 0))
    elif part in {"Maple board", "Board strip", "Fruit bowl", "Knife block"}:
        local.translation.y -= BAR_DROP
    elif part in BAR_PANELS:
        # Shorten the panels from the top. Keep the toe kick on the floor.
        height = BAR_PANELS[part]
        local.translation.y -= 0.004
        local @= Matrix.Scale((height - 0.008) / height, 4, (0, 1, 0))
    elif part in {"Return carcass", "Return kick"}:
        # The range runs at 90 degrees to the bar. Leave a 2 mm cabinet joint.
        if part == "Return carcass":
            size, target = (1.072, 0.786, 0.563), (1.114, 0.810, 0.5415)
        else:
            size, target = (1.044, 0.090, 0.475), (1.126, 0.066, 0.474)
        dx, _, dz = (b - a for a, b in zip(size, target))
        local.translation += Vector((dx / 2, -0.012, -dz / 2))
        local @= Matrix.Diagonal([b / a for a, b in zip(size, target)] + [1])
    elif part in {
        "Enamel hob", "Hob centre trim", "Inlet", "Vent slat", "Tray", "Burner",
        "Trivet", "Pot support", "Selector", "Thumb tab",
    }:
        local.translation.y -= HOB_DROP
    return local


def clip(vertices, faces, plane):
    # Keep the positive half-space. Interpolate normals and UVs at the cut.
    distance = vertices[:, :3] @ plane[:3] + plane[3]
    inside = distance >= 0
    if inside.all():
        return vertices, faces
    if not inside.any():
        return vertices[:0], faces[:0]
    kept = inside[faces].sum(axis=1)
    triangles = faces[kept == 3].tolist()
    points = list(vertices)
    for face in faces[(kept > 0) & (kept < 3)]:
        polygon = []
        for a, b in zip(face, np.roll(face, -1)):
            if inside[a]:
                polygon.append(a)
            if inside[a] != inside[b]:
                t = distance[a] / (distance[a] - distance[b])
                polygon.append(len(points))
                points.append(vertices[a] + t * (vertices[b] - vertices[a]))
        triangles.append(polygon[:3])
        if len(polygon) == 4:
            triangles.append([polygon[0], polygon[2], polygon[3]])
    used, indices = np.unique(triangles, return_inverse=True)
    return np.asarray(points)[used], indices.reshape(-1, 3)


def cut_floor(vertices, faces, sofa, window):
    # Trim the plank ends to the front and the two angled sides of the underlay.
    for plane in ([0, 0, 0, FRONT] - sofa[2], [-0.3284, 0, -1, 6.84], [-1, 0, 0.309, 4.285]):
        vertices, faces = clip(vertices, faces, plane)
    # Keep the full width in the office and stop at the inset wall beyond the pier.
    wall = window[2] - [0, 0, 0, INSET - 0.06]
    if (vertices[:, :3] @ wall[:3] + wall[3] >= 0).all():
        return vertices, faces
    corner = window[0] - [0, 0, 0, PIER - 0.06]
    office = clip(vertices, faces, corner)
    living = clip(*clip(vertices, faces, -corner), wall)
    return merge([office, living])


def window_sections(vertices, faces, window):
    # Each profile has two beveled ends. Keep the caps only at the ends of the run.
    local = vertices[:, :3] @ window[:3, :3].T + window[:3, 3]
    right = local[:, 0] > local[:, 0].max() / 2
    # Offset both axes by the profile depth to form matching 45 degree miters.
    depth = local[:, 2].round(5)
    corners = [(PIER, INSET), (PIER, PIER_DEPTH), (PIER_END, PIER_DEPTH), (PIER_END, 0)]
    for i, (start, end) in enumerate(zip([None, *corners], [*corners, None])):
        xyz = local.copy()
        keep = np.ones(len(faces), dtype=bool)
        if start is None:
            xyz[:, 2] += INSET
        else:
            xyz[~right, ::2] = start + depth[~right, None]
            keep &= right[faces].any(axis=1)
        if end is not None:
            xyz[right, ::2] = end + depth[right, None]
            keep &= ~right[faces].all(axis=1)
        used, indices = np.unique(faces[keep], return_inverse=True)
        section = vertices[used].copy()
        section[:, :3] = (xyz[used] - window[:3, 3]) @ window[:3, :3]
        if i % 2:
            section[:, [3, 5]] = section[:, [5, 3]] * [1, -1]
        yield section, indices.reshape(-1, 3)


def window_beads(x):
    if x < PIER:
        yield Matrix.Translation((0, 0, INSET))
        for side, front, back in [(PIER, INSET, PIER_DEPTH), (PIER_END, PIER_DEPTH, 0)]:
            if 0 < x < front - back - 0.02:
                yield Matrix.Translation((side, 0, front)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
        if 0 < x < PIER_END - PIER:
            yield Matrix.Translation((PIER, 0, PIER_DEPTH))
    elif x > PIER_END + 0.02:
        yield Matrix.Identity(4)


def raise_window(part, xyz, center):
    # Keep the sill fixed and move the top trim as a unit.
    rise = EXTRA_SLATS * SLAT_SPACING
    if part == "Lintel":
        xyz[xyz[:, 1] < center, 1] += rise
    elif part in {"Square block", "Trim ring", "Window trim"} and center > WINDOW_HEAD:
        xyz[:, 1] += rise
    elif part in {"Architrave", "Reeded upright", "Muntin", "Exterior diffusion", "Ladder tape", "Lift cord"}:
        xyz[xyz[:, 1] > center, 1] += rise
    elif part == "Meeting rail":
        if center > WINDOW_HEAD - SLAT_SPACING:
            xyz[:, 1] += rise
        elif center > 1:
            xyz[:, 1] += rise / 2


# Width, thickness and depth in the local frame of each cushion.
CUSHIONS = {
    ("Two seat sofa", "Seat"): (0.854, 0.149, 0.749),
    ("Two seat sofa", "Loose back"): (0.872, 0.170, 0.390),
    ("Two seat sofa", "Side cushion"): (0.512, 0.153, 0.315),
    ("Armchair", "Seat"): (0.606, 0.153, 0.740),
    ("Armchair", "Loose back"): (0.621, 0.172, 0.406),
}


def cushion_grid(points, quads):
    # Recover the cloth grid from the distances along its edges to four corners.
    # Adjacent quads share edges. Each diagonal occurs only once.
    pairs = quads[:, np.triu_indices(4, 1)].transpose(0, 2, 1).reshape(-1, 2)
    pairs, counts = np.unique(pairs, axis=0, return_counts=True)
    edges = pairs[counts == 2]
    corners = np.flatnonzero(np.bincount(quads.ravel()) == 3)
    distance = np.full((len(points), 4), len(points))
    for i, signs in enumerate([(-1, -1, -1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)]):
        corner, = corners[np.all(np.sign(points[corners]) == signs, axis=1)]
        distance[corner, i] = 0
    a, b = np.concatenate([edges, edges[:, ::-1]]).T
    while True:
        previous = distance.copy()
        np.minimum.at(distance, a, previous[b] + 1)
        if np.array_equal(previous, distance):
            break
    grid = distance[:, :1] - distance[:, 1:]
    return grid / grid.max(axis=0)


def cushion_shape(grid, size):
    half = np.array(size) / 2
    radius = min(0.062, half[1] * 0.74)
    point = grid * half
    center = np.clip(point, radius - half, half - radius)
    delta = point - center
    rounded = center + delta * (radius / np.linalg.norm(delta, axis=1, keepdims=True))
    # Keep a shallow crown on both faces and a slight bulge along each seam.
    u, t, v = grid.T
    rounded[:, 0] += 0.004 * u * (1 - v * v) * (1 - t * t)
    rounded[:, 1] += 0.021 * t * (1 - u * u) * (1 - v * v)
    rounded[:, 2] += 0.004 * v * (1 - u * u) * (1 - t * t)
    return rounded


def soften_cover(vertices, triangles, size):
    # Weld UV splits and average the original cloth quads without the diagonal edges.
    points, index = np.unique(vertices, axis=0, return_inverse=True)
    index = index.ravel()
    faces = index[triangles]
    pairs = np.sort(faces.reshape(-1, 6), axis=1)
    quads = pairs[np.diff(pairs, axis=1, prepend=-1) != 0].reshape(-1, 4)
    grid = cushion_grid(points, quads)
    shape = cushion_shape(grid, size)
    count = np.bincount(quads.ravel())[:, None]
    for _ in range(2):
        centers = points[quads].mean(axis=1)
        total = np.zeros_like(points)
        np.add.at(total, quads, centers[:, None])
        points = 0.5 * points + 0.5 * total / count
    points = 0.78 * shape + 0.22 * points

    a, b, c = points[faces].transpose(1, 0, 2)
    normals = np.zeros_like(points)
    np.add.at(normals, faces, np.cross(b - a, c - a)[:, None])
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    # Wrap the weave from both broad faces to the middle of each rounded edge.
    flat = grid[:, (0, 2)]
    depth = (1 - np.abs(grid[:, 1:2])) * size[1] / 2
    uv = flat * (np.array(size)[[0, 2]] / 2) + depth * flat**9
    return points[index], normals[index], uv[index] * 3


def fit_cord(uv, cover, triangles, size):
    # Each U coordinate is one cross section of the piping. Keep the loop closed.
    along, section = np.unique(uv[:, 0] % 1, return_inverse=True)
    section = section.ravel()
    corners = [(-1, 0.56, 1), (1, 0.56, 1), (1, 0.56, -1), (-1, 0.56, -1)]
    start = np.array(corners)
    edge = (along * 4).astype(int)
    direction = np.roll(start, -1, axis=0) - start
    center = cushion_shape(start[edge] + direction[edge] * (along * 4 - edge)[:, None], size)

    # Seat the cord on the new cover and keep its cross section round.
    surface = BVHTree.FromPolygons(cover.tolist(), triangles.tolist(), all_triangles=True)
    center = np.array([surface.find_nearest(Vector(p))[0] for p in center])
    tangent = np.roll(center, -1, axis=0) - np.roll(center, 1, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    side = np.cross(tangent, [0, 1, 0])
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    angle = 2 * np.pi * uv[:, 1:2]
    normals = np.cos(angle) * side[section] + np.sin(angle) * np.cross(side, tangent)[section]
    return center[section] + 0.0016 * normals, normals


def prune_textures(model):
    # Remove images that web/surfaces.js replaces before the first frame.
    replaced = {
        "Printed | auto", "Printed | sport", "Printed | journal", "Printed | road",
        "Print | rally", "Print | game", "Print | jersey", "Print | map",
        "Print | pier", "Print | landscape", "Print | photo", "Print | field",
        "Print / Route 66", "Print / Skip Barber Racing School", "Print / Microwave pad", "Print / EWR",
    }
    textures, images = [], []
    for material in model["materials"]:
        pbr = material["pbrMetallicRoughness"]
        name = material["name"]
        if name in replaced or name.startswith("Print / Cereal"):
            pbr.pop("baseColorTexture", None)
        if "baseColorTexture" in pbr:
            ref = pbr["baseColorTexture"]
            texture = model["textures"][ref["index"]]
            ref["index"] = len(textures)
            textures.append(dict(texture, source=len(images)))
            images.append(model["images"][texture["source"]])
    model.update(textures=textures, images=images)


def read_model():
    source = SOURCE.read_bytes()
    (size,) = struct.unpack_from("<I", source, 12)
    model = json.loads(source[20 : 20 + size])
    binary = memoryview(source)[28 + size :]

    def view(index):
        v = model["bufferViews"][index]
        offset = v.get("byteOffset", 0)
        return binary[offset : offset + v["byteLength"]]

    def array(index):
        attr = model["accessors"][index]
        dtype = {5126: "<f4", 5123: "<u2"}[attr["componentType"]]
        return np.frombuffer(view(attr["bufferView"]), dtype).reshape(attr["count"], -1)

    anchors = {}
    batches = defaultdict(list)
    lintels = defaultdict(list)
    cushions = {}

    def fit_cushion(children, size):
        parts = {model["nodes"][i]["name"].split(".")[0]: i for i in children}
        cover, cord = parts["Tailored cover"], parts["Edge cord"]
        fabric = model["meshes"][model["nodes"][cover]["mesh"]]["primitives"][0]
        trim = model["meshes"][model["nodes"][cord]["mesh"]]["primitives"][0]["attributes"]
        triangles = array(fabric["indices"]).reshape(-1, 3)
        cushions[cover] = soften_cover(array(fabric["attributes"]["POSITION"]), triangles, size)
        uv = array(trim["TEXCOORD_0"])
        cushions[cord] = (*fit_cord(uv, cushions[cover][0], triangles, size), uv)

    def placement(node):
        pos = node.get("translation", (0, 0, 0))
        x, y, z, w = node.get("rotation", (0, 0, 0, 1))
        return Matrix.LocRotScale(pos, Quaternion((w, x, y, z)), node.get("scale", (1, 1, 1)))

    roots = {model["nodes"][i]["name"]: model["nodes"][i] for i in model["scenes"][0]["nodes"]}
    sofa = np.array(placement(roots["Sitting area"]).inverted())
    window = np.array(placement(roots["Windows"]).inverted())
    # The door and the jamb use the same floor datum.
    heights = {n["name"]: n["translation"][1] for n in model["nodes"] if n["name"] in {"Slide", "Chain"}}
    chain_shift = heights["Slide"] - heights["Chain"]
    cupboard = next(i for i, mat in enumerate(model["materials"]) if mat["name"] == "Base cupboard paint")

    def visit(index, parent, room):
        node = model["nodes"][index]
        name = node["name"]
        part = name.split(".")[0]
        if name in ("Telephone", "Wall lead", "Wastebasket", "Wrapped loaf") or part == "Frosted top":
            return
        if room == "Windows" and part in {"Return", "Lower return", "Return trim", "Beading"}:
            return
        if room == "Entry" and name == "Latch knob":
            return
        if room == "Refrigerator datum" and part == "Red band":
            return
        if room == "Breakfast bar datum" and part in {"Casserole", "Casserole lip", "Nut jar"}:
            return
        if room == "Writing desk" and part in {
            "Waste bin", "Domed lid", "Swing lid", "Keyboard", "Keyboard cord", "Mouse", "Mouse cord"
        }:
            return
        if room == "Coffee table" and part in {"Candy", "Candy dish"}:
            return
        if room == "Television stand" and part in {
            "Convex screen",
            "Monitor bezel",
            "Tube recess",
            "Control",
            "LED",
            "On switch",
        }:
            return
        if name in (
            "Sitting area",
            "Television stand",
            "Writing desk",
            "Coffee table",
            "Dining ensemble",
            "Hall coordinate frame",
            "Black stereo rack",
            "Windows",
            "Passage",
            "Entry",
            "Breakfast bar datum",
            "Refrigerator datum",
            "Armchair",
            "Two seat sofa",
            "End cabinet and lamp",
        ):
            room = name
        local = placement(node)
        if room == "Breakfast bar datum":
            local = fit_counter(part, local)
        if room == "Entry" and part == "Chain":
            local.translation.y += chain_shift
        if name == "Armchair":
            # Align the right edge of the chair with the left edge of the sofa.
            local.translation = (-1.015 - 0.47, 0.01, 0.94)
        if name == "End cabinet and lamp":
            local.translation = (-1.37, 0.01, 0.03)
        if name == "Pier left":
            local = Matrix.Translation((-0.274, 0, 0.54)) @ Matrix.Rotation(math.pi / 2, 4, "Y")
        # Extend the front of the rug under the straightened TV stand.
        if name == "Rug":
            local.translation.z += 0.095
            local @= Matrix.Scale(4.44 / 4.25, 4, (0, 0, 1))
        # Face the sofa and keep the original 1.806 m from the eye to the glass.
        if name == "Television stand":
            local = Matrix.Translation((0, local.translation.y, 0.08 + 1.806 + 0.247))
            local @= Matrix.Rotation(math.pi, 4, "Y")
        if name in MAGAZINES:
            x, z = MAGAZINES[name]
            layer = list(MAGAZINES).index(name)
            local.translation = (x, 0.38 + layer * MAGAZINE_HEIGHT, z)
            if layer == len(MAGAZINES) - 1:
                cover = parent @ local @ Matrix.Translation((0, MAGAZINE_HEIGHT, 0))
                anchors["Magazine stack"] = np.array(cover).T.flatten().tolist()
        transform = parent @ local
        if room == "Entry" and name == "Escutcheon":
            anchors["Deadbolt"] = np.array(transform).T.flatten().tolist()
            return
        if name == "Windows":
            anchors[name] = np.array(transform).T.flatten().tolist()
            wall = transform @ Matrix.Translation((0, 0, INSET))
            anchors["Living wall"] = np.array(wall).T.flatten().tolist()
            for child in node["children"]:
                item = model["nodes"][child]
                if item["name"].split(".")[0] == "Bead":
                    for section in window_beads(item["translation"][0]):
                        visit(child, transform @ section, room)
                else:
                    visit(child, transform, room)
            return
        # Anchor each speaker at the back of its cabinet, against the raised beads.
        if name in {"Right speaker", "Left speaker"}:
            if name == "Right speaker":
                wall = placement(roots["Entry"])
                x, depth = 0.192, 0
            else:
                wall = placement(roots["Windows"])
                x, depth = (PIER + PIER_END) / 2, PIER_DEPTH
            back = wall @ Matrix.Translation((x, 0, depth + 0.019))
            anchors[name] = np.array(back).T.flatten().tolist()
            return
        # Keep the anchors for models built in Three.js.
        if part in {"Half bowl", "Red hall shade", "Wall bicycle", "Quilted potholder", "Table lamp", "Bottle rack"} or (
            room == "Writing desk" and name in {"Desktop station", "Swivel chair", "Task lamp"}
        ):
            anchors[name] = np.array(transform).T.flatten().tolist()
            return
        if name in {
            "Chain",
            "Microwave",
            "Television stand",
            "Coffee table",
            "Two seat sofa",
            "Writing desk",
            "End cabinet and lamp",
            "Armchair",
            "Dining ensemble",
            "Black stereo rack",
            "Square stool",
            "Square stool.001",
        }:
            anchors[name] = np.array(transform).T.flatten().tolist()
        if (room, part) in CUSHIONS:
            fit_cushion(node["children"], CUSHIONS[room, part])
        for child in node.get("children", []):
            visit(child, transform, room)
        if "mesh" not in node:
            return
        (primitive,) = model["meshes"][node["mesh"]]["primitives"]
        attrs = primitive["attributes"]
        if index in cushions:
            vertices, normals, uv = cushions[index]
        else:
            vertices, normals = array(attrs["POSITION"]), array(attrs["NORMAL"])
            uv = array(attrs["TEXCOORD_0"]) if "TEXCOORD_0" in attrs else np.zeros((len(vertices), 2))
        matrix = np.array(transform)
        xyz = vertices @ matrix[:3, :3].T + matrix[:3, 3]
        if room == "Windows":
            raise_window(part, xyz, matrix[1, 3])
        # Move only the end bevels to keep the entry profiles intact.
        if room == "Entry" and part in {"Base", "Cornice", "Dado", "Partition", "Wainscot"}:
            if np.isclose(xyz[:, 0].max(), ENTRY_END):
                xyz[vertices[:, 0] > 0, 0] += KITCHEN_END - ENTRY_END
        normals = normals @ np.linalg.inv(matrix[:3, :3])
        normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-6)
        material = primitive["material"]
        if room == "Breakfast bar datum" and part == "Base":
            material = cupboard
        finish = model["materials"][material]["name"]
        if finish.startswith("Printed | ") and part == "Cover":
            uv = 1 - uv
        # Set the grain direction in the local coordinates of each board.
        if finish == "Cherry leaf" or finish.startswith("Oak strip"):
            uv = vertices[:, (0, 2)] * ([0.78, 1.5] if finish == "Cherry leaf" else [0.6, 1.8]) + 0.5
        if finish == "Sea green basket weave" and part != "Tailored cover":
            uv = (vertices[:, (0, 2)] + vertices[:, 1:2] * [0.5, 0.83]) * 3
        triangles = array(primitive["indices"]).reshape(-1, 3)
        chunk = np.column_stack((xyz, normals, uv))
        if part in {"Oak strip", "Stage underlay", "Pocket left"}:
            if part == "Pocket left":
                # Stop the angled fridge enclosure just inside the entry wall.
                chunk, triangles = clip(chunk, triangles, [0, 0, -1, -0.001])
            else:
                chunk, triangles = cut_floor(chunk, triangles, sofa, window)
            if not len(triangles):
                return
            chunk[:, 3:6] /= np.linalg.norm(chunk[:, 3:6], axis=1, keepdims=True)
        if room == "Windows" and part in {"Base", "Cornice", "Dado", "Partition", "Wainscot"}:
            if local.translation.x < PIER_END:
                batches[room, material].extend(window_sections(chunk, triangles, window))
                return
        if part == "Lintel":
            start = sum(len(v) for v, _ in batches[room, material])
            front = array(attrs["NORMAL"])[:, 2] > 0.99
            lintels[room, material].append(start + np.flatnonzero(front))
        batches[room, material].append((chunk, triangles))
        if room == "Windows" and part == "Venetian" and matrix[1, 3] > WINDOW_HEAD - SLAT_SPACING:
            for row in range(1, EXTRA_SLATS + 1):
                slat = chunk.copy()
                slat[:, 1] += row * SLAT_SPACING
                batches[room, material].append((slat, triangles))
        if name == "Bead.020":
            # Continue the last bead at the same spacing up to the fridge.
            for x in np.arange(matrix[0, 3] + BEAD_SPACING, KITCHEN_END, BEAD_SPACING):
                bead = chunk.copy()
                bead[:, 0] = vertices[:, 0] + x
                batches[room, material].append((bead, triangles))

    for root in model["scenes"][0]["nodes"]:
        part = model["nodes"][root]["name"].split(".")[0]
        # Replace both hooks and their tips with one coat hook in Three.js.
        if part in {"Double hook", "Tip"}:
            continue
        # Keep the view from camera 4 clear beside the kitchen cabinets.
        if part == "Side wing":
            continue
        # The entry wall and trim now replace the separate kitchen return.
        if part in {"Kitchen return", "Low panelling", "Rail", "Panelling seam"}:
            continue
        visit(root, Matrix.Identity(4), "Set")
    prune_textures(model)
    images = [view(im["bufferView"]) for im in model["images"]]
    return model, images, anchors, batches, lintels


def merge(parts):
    chunks, faces = [], []
    offset = 0
    for chunk, indices in parts:
        chunks.append(chunk)
        faces.append(indices.astype(np.int32) + offset)
        offset += len(chunk)
    return np.vstack(chunks), np.vstack(faces)


def occlusion(batches):
    # Trace short rays to shade seams and contact points under soft light.
    vertices, triangles = merge(batches)
    tree = BVHTree.FromPolygons(vertices[:, :3].tolist(), triangles.tolist(), all_triangles=True)
    rays = []
    for i in range(16):
        y = (i + 0.5) / 8 - 1
        r = math.sqrt(1 - y * y)
        rays.append(Vector((r * math.cos(i * 2.4), y, r * math.sin(i * 2.4))))
    colors = np.empty(len(vertices), dtype=np.uint8)
    for i, v in enumerate(vertices):
        normal = Vector(v[3:6])
        origin = Vector(v[:3]) + 0.001 * normal
        shade = 0
        for ray in rays:
            weight = normal.dot(ray)
            if weight <= 0:
                continue
            d = tree.ray_cast(origin, ray, 0.36)[3]
            if d is not None:
                shade += weight * (1 - d / 0.36)
        colors[i] = max(50, round(255 - 50 * shade))
    return colors


def join_lintel(vertices, faces, corners):
    # Extend the plaster over the 2 mm bevel. Use the wall shade at the same height.
    xz = vertices[:, [0, 2]]
    normal = vertices[corners[0], 3:6]
    alignment = vertices[:, 3:6] @ normal
    wall = alignment > 0.999
    wall[corners] = False
    sides = np.zeros(len(vertices), dtype=bool)
    for i in corners:
        distance = np.linalg.norm(xz - xz[i], axis=1)
        near = distance < 0.003
        # Exclude the apron directly below the window opening.
        edge = np.flatnonzero(wall & near & (distance > 0.001))
        bottom = edge[vertices[edge, 1].argmin()]
        top = edge[vertices[edge, 1].argmax()]
        vertices[i, [0, 2]] = xz[top]
        heights, shades = vertices[[bottom, top]][:, [1, -1]].T
        vertices[i, -1] = np.interp(vertices[i, 1], heights, shades)
        sides |= near & (np.abs(vertices[:, 4]) < 0.001) & (alignment < 0.99)

    # Stop the jamb faces at the opening so they cannot show through the plaster.
    height = vertices[corners, 1].min()
    ends = sides[faces].any(axis=1)
    jamb = faces[ends & (vertices[faces, 1].min(axis=1) < height)]
    cut, triangles = clip(vertices, jamb, [0, -1, 0, height])
    cut[:, 3:6] /= np.linalg.norm(cut[:, 3:6], axis=1, keepdims=True)
    return merge([(vertices, faces[~ends]), (cut, triangles)])


def build():
    model, images, anchors, parts, lintels = read_model()
    batches = {key: merge(values) for key, values in parts.items()}
    colors = occlusion(batches.values())
    binary = bytearray()
    views, accessors, nodes, meshes = [], [], [], []

    def append(raw):
        views.append(dict(buffer=0, byteOffset=len(binary), byteLength=len(raw)))
        binary.extend(raw)
        binary.extend(bytes(-len(binary) % 4))
        return len(views) - 1

    def attribute(values, dtype, component, shape, **extra):
        index = append(values.astype(dtype).tobytes())
        accessors.append(
            dict(bufferView=index, componentType=component, count=len(values), type=shape, **extra)
        )
        return len(accessors) - 1

    for im, raw in zip(model["images"], images):
        im["bufferView"] = append(raw)
    offset = 0
    for (room, material), (vertices, faces) in batches.items():
        shade = colors[offset : offset + len(vertices)]
        offset += len(vertices)
        if room == "Entry" and model["materials"][material]["name"] == "Door | grey":
            # Hidden corners darken the entire door face. Keep a light shadow on the recessed panels.
            front = vertices[:, 5] > 0.999
            shade[front] = np.where(vertices[front, 2] < -0.01, 185, 216)
        if (room, material) in lintels:
            vertices = np.column_stack((vertices, shade))
            for corners in lintels[room, material]:
                vertices, faces = join_lintel(vertices, faces, corners)
            vertices, shade = vertices[:, :-1], vertices[:, -1].round()
        xyz = vertices[:, :3].round(5).astype("<f4")
        color = np.full((len(xyz), 4), 255, dtype=np.uint8)
        color[:, :3] = shade[:, None]
        attrs = dict(
            POSITION=attribute(xyz, "<f4", 5126, "VEC3", min=xyz.min(0).tolist(), max=xyz.max(0).tolist()),
            NORMAL=attribute(vertices[:, 3:6].round(4), "<f4", 5126, "VEC3"),
            TEXCOORD_0=attribute(vertices[:, 6:].round(5), "<f4", 5126, "VEC2"),
            COLOR_0=attribute(color, "u1", 5121, "VEC4", normalized=True),
        )
        dtype, component = ("<u2", 5123) if len(xyz) < 65535 else ("<u4", 5125)
        indices = attribute(faces.flatten(), dtype, component, "SCALAR")
        nodes.append(dict(name=room, mesh=len(meshes)))
        meshes.append(dict(primitives=[dict(attributes=attrs, indices=indices, material=material)]))
    scene = dict(nodes=list(range(len(nodes))), extras=dict(anchors=anchors))
    model.update(
        scenes=[scene],
        nodes=nodes,
        meshes=meshes,
        bufferViews=views,
        accessors=accessors,
        buffers=[dict(byteLength=len(binary))],
    )
    header = json.dumps(model, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    glb = struct.pack("<4sIII4s", b"glTF", 2, 28 + len(header) + len(binary), len(header), b"JSON")
    glb += header + struct.pack("<I4s", len(binary), b"BIN\0") + binary
    OUTPUT.write_bytes(gzip.compress(glb, compresslevel=9, mtime=0))
    print(len(nodes), "batches,", len(colors), "vertices,", OUTPUT.stat().st_size, "bytes")


if __name__ == "__main__":
    build()

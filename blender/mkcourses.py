"""Bake sampled Apex Riot course surfaces into Blender meshes and export GLBs.

Usage: blender --background --python mkcourses.py -- inputDir outputDir
Input is little-endian float32 triangles with engine position, normal, RGB and material.
Keep the source profiles in race.html so the road and collision surface agree.
"""
import math
import struct
import sys
from pathlib import Path

import bpy


def export_course(source, output_dir):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    batches = {}
    raw = source.read_bytes()
    for triangle in struct.iter_unpack("<30f", raw):
        key = (int(triangle[9]), *triangle[6:9])
        batches.setdefault(key, []).append(triangle)

    vertices, normals, faces, slots = [], [], [], []
    index = {}
    for slot, triangles in enumerate(batches.values()):
        for triangle in triangles:
            face = []
            for i in (0, 10, 20):
                key = triangle[i:i+6]
                if key not in index:
                    index[key] = len(vertices)
                    x, y, z, nx, ny, nz = key
                    vertices.append((x, -z, y))
                    length = math.sqrt(nx*nx + ny*ny + nz*nz)
                    normals.append((nx/length, -nz/length, ny/length) if length else (0,0,1))
                face.append(index[key])
            if len(set(face)) == 3:
                faces.append(face)
                slots.append(slot)
    mesh = bpy.data.meshes.new(source.stem)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    for slot, (shader, r, g, b) in enumerate(batches):
        material = bpy.data.materials.new(f"m{shader}_surface_{slot}")
        material.use_nodes = True
        material.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (r,g,b,1)
        mesh.materials.append(material)
    for face, slot in zip(mesh.polygons, slots):
        face.use_smooth = True
        face.material_index = slot
    mesh.normals_split_custom_set_from_vertices(normals)

    course = bpy.data.objects.new("base", mesh)
    bpy.context.collection.objects.link(course)
    bpy.ops.export_scene.gltf(filepath=str(output_dir / f"{source.stem}.glb"), export_format="GLB")


source_dir, output_dir = map(Path, sys.argv[sys.argv.index("--")+1:])
output_dir.mkdir(parents=True, exist_ok=True)
sources = sorted(source_dir.glob("*.bin"))
if not sources:
    raise SystemExit("No sampled course meshes were found.")
for source in sources:
    export_course(source, output_dir)

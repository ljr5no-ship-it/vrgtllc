"""Render the Watch and Friends lobby illustrations in Blender."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def color(name, rgba, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = .34
    return mat


def material(obj, mat):
    obj.data.materials.append(mat)
    return obj


def box(location, dimensions, mat, radius=.12):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = material(bpy.context.object, mat)
    obj.scale = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = obj.modifiers.new("Soft manufactured edges", "BEVEL")
    bevel.width = radius
    bevel.segments = 5
    obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")


def sphere(location, dimensions, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, location=location)
    obj=material(bpy.context.object, mat)
    obj.scale=dimensions
    for p in obj.data.polygons:
        p.use_smooth=True


def helmet(x, z, scale, mats):
    shell, visor, trim = mats
    sphere((x,0,z),(.9*scale,.78*scale,1.02*scale),shell)
    sphere((x,-.05,z-.55*scale),(.8*scale,.78*scale,.44*scale),shell)
    sphere((x,-.57*scale,z+.13*scale),(.75*scale,.37*scale,.43*scale),visor)
    sphere((x,-.73*scale,z-.30*scale),(.65*scale,.26*scale,.18*scale),trim)
    sphere((x,.21*scale,z-1.25*scale),(.9*scale,.5*scale,.29*scale),trim)


def point(obj, target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()


def area(name, pos, power, tint, size):
    light=bpy.data.lights.new(name, "AREA")
    light.energy=power
    light.color=tint
    light.shape="DISK"
    light.size=size
    obj=bpy.data.objects.new(name,light)
    bpy.context.collection.objects.link(obj)
    obj.location=pos
    point(obj,(0,0,.2))


def render(kind, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    dark=color("Housing",(.044,.064,.12,1),.35)
    visor=color("Screen and visor",(.01,.024,.05,1),.68)
    pale=color("Shell",(.35,.41,.54,1),.52)
    yellow=color("Vergent yellow",(.96,.65,.027,1),.25)
    base=color("Backdrop",(.024,.036,.081,1))
    box((0,0,-1.4),(30,30,.12),base)
    if kind=="friends":
        helmet(.7,.12,.94,(pale,visor,dark))
        helmet(-.82,-.05,.78,(dark,visor,yellow))
    else:
        box((0,0,.1),(3.35,.32,2),pale,.20)
        box((0,-.19,.1),(3.06,.10,1.71),visor,.15)
        box((0,0,-1.1),(.45,.26,.55),dark)
        box((0,0,-1.39),(1.72,.61,.15),pale)
        vertices=[(-.32,-.26,-.33),(-.32,-.26,.54),(.52,-.26,.1)]
        mesh=bpy.data.meshes.new("Play symbol")
        mesh.from_pydata(vertices,[],[(0,2,1)])
        obj=bpy.data.objects.new("Play",mesh)
        bpy.context.collection.objects.link(obj)
        material(obj,yellow)
        thick=obj.modifiers.new("Metal thickness","SOLIDIFY")
        thick.thickness=.09

    area("Key",(1,-5,5),720,(.87,.91,1.0),5)
    area("Edge",(-4,1,4),820,(.56,.68,1.0),4)
    area("Fill",(2,1,3),500,(1.0,.82,.55),3)
    bpy.ops.object.camera_add(location=(3.5,-7.5,2.55))
    camera=bpy.context.object
    point(camera,(0,0,-.04))
    camera.data.type="ORTHO"
    camera.data.ortho_scale=4.15
    scene=bpy.context.scene
    scene.camera=camera
    scene.render.engine="CYCLES"
    scene.cycles.samples=18
    scene.cycles.use_denoising=True
    scene.render.resolution_x=440
    scene.render.resolution_y=330
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="JPEG"
    scene.render.image_settings.quality=90
    scene.render.filepath=str(folder/f"art-{kind}.jpg")
    bpy.ops.render.render(write_still=True)


folder=Path(sys.argv[sys.argv.index("--")+1]).resolve()
for kind in ("friends","watch"):
    render(kind,folder)

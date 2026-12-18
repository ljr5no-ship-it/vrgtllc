"""Build the open-wheel car and the four motorcycles for Apex Riot."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def material(name, rgb, metallic=0, roughness=.42):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat


def host(point):
    x, y, z = point
    return x, -z, y


def assign(mat):
    obj = bpy.context.object
    obj.data.materials.append(mat)
    return obj


def panel(point, dimensions, mat, rounding=.15):
    bpy.ops.mesh.primitive_cube_add(size=1, location=host(point))
    obj = assign(mat)
    x, y, z = dimensions
    obj.scale = (x, z, y)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if rounding:
        bevel = obj.modifiers.new("Rounded manufacturing edges", "BEVEL")
        bevel.width = rounding
        bevel.segments = 3
        bpy.ops.object.modifier_apply(modifier=bevel.name)
    return obj


def shaft(start, end, radius, mat):
    a, b = Vector(host(start)), Vector(host(end))
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=12, radius=radius, depth=(b-a).length, location=(a+b)/2
    )
    obj = assign(mat)
    obj.rotation_euler = (b-a).to_track_quat("Z", "Y").to_euler()
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) == 4


def shell(sections, mat, offset=0, power=.72):
    count = 24
    vertices = []
    for x, bottom, top, width in sections:
        for j in range(count):
            angle = math.tau * j / count
            c, s = math.cos(angle), math.sin(angle)
            vertices.append(host((
                x, (bottom+top)/2 + (top-bottom)/2 * math.copysign(abs(s)**power, s),
                offset + width * math.copysign(abs(c)**power, c)
            )))
    faces = [tuple(reversed(range(count)))]
    for i in range(len(sections)-1):
        for j in range(count):
            a, b = i*count+j, i*count+(j+1)%count
            faces.append((a,b,b+count,a+count))
    faces.append(tuple(range(len(vertices)-count, len(vertices))))
    mesh = bpy.data.meshes.new("Lofted panels")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new("Panel", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for face in mesh.polygons:
        face.use_smooth = len(face.vertices) == 4
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def formula(paint, carbon, metal, glass):
    shell([(-19,2,3.6,1.3),(-13,1.6,5,2.2),(-6,1.5,7,3),
           (0,1.5,6.1,3.2),(7,1.5,4.8,2.7),(15,1.8,3.5,1.6),(21,2,2.8,.8)], paint)
    panel((-2,1.5,0),(27,.33,13),carbon)
    for side in (-1,1):
        shell([(-12,1.7,2.9,.7),(-6,1.7,4,1.5),(0,1.7,4.8,2),
               (5,1.7,4.4,1.7),(6.3,1.7,3.8,1.2)],paint,4.5*side)
        panel((5,3.5,4.55*side),(.3,1.05,2.3),carbon)
        panel((20.1,2,9.1*side),(3.4,2.1,.42),paint)
        panel((-20,7.9,6.6*side),(3.1,4.2,.38),paint)
        for x in (12.5,-12):
            for shift in (-2.1,2.1):
                shaft((x+shift,3.8,2.2*side),(x,3.5,8*side),.23,carbon)
        shaft((4,8.5,0),(-1,7,2.2*side),.28,carbon)
        shaft((-16,3.6,.8*side),(-19.8,8.8,1.1*side),.3,metal)
    panel((20.8,1.4,0),(3,.34,18),carbon)
    panel((19.6,2.2,0),(1.55,.32,17.4),carbon)
    panel((-20,8.9,0),(2.9,.38,13),carbon)
    panel((-20.6,10,0),(1.55,.38,13),paint)
    shaft((5.7,5,0),(4,8.5,0),.32,carbon)
    panel((.9,6.2,0),(4,.35,3.4),carbon)
    panel((1.8,7.1,0),(1.1,.95,2.3),glass)


def motorcycle(kind, paint, carbon, metal, glass):
    dirt = kind in {"ridge", "volt"}
    electric = kind == "volt"
    axle, height = (9.4,4.2) if dirt else (8.6,3.5)
    seat = 12 if dirt else 10.5
    for side in (-1,1):
        shaft((axle,height,1.1*side),(axle-3,14 if dirt else 11,1.1*side),.38,metal)
        shaft((-axle,height,1.65*side),(-1.2,height+1.5,1.65*side),.43,carbon)
        shaft((-1.2,height+1.5,1.55*side),(axle-3,10.6,1.4*side),.45,metal)
    panel((-1.6,6,0),(5.8,4.2,3.25),carbon if electric else metal,.65)
    shell([(-10,seat-.25,seat+.4,1.1),(-6,seat-.4,seat+.45,1.55),
           (-1,seat-.7,seat+.45,1.4),(2,seat-.65,seat+.3,1.2)],carbon)
    shell([(-2,8,seat,.95),(0,7.8,seat+1.35,1.75),
           (3.5,7.6,seat+1.8,2.35),(5.3,8.5,seat+.8,1.25)],paint)
    if dirt:
        shell([(6.5,10.4,11,1.35),(10,10.9,11.4,1.55),(15,10.1,10.5,.9)],paint)
        shell([(-16,13,13.6,.75),(-11,12.4,13.1,1.3),(-7,11.3,12.4,1.55)],paint)
        panel((6.8,13.6,0),(.48,2.7,3.6),paint)
    else:
        wide = 3.2 if kind == "mx" else 2.65
        shell([(-2.5,3.7,8,1.65),(2,3.4,11.2,wide),
               (6.5,4.4,12.5,wide),(10.1,7.1,12,1.9),(12.2,8.4,10.9,1.25)],paint)
        shell([(6.6,11.6,13.3,1.5),(8.9,11.2,13,1.65),(10.8,11,12,1.15)],glass)
        shell([(-12.5,10.4,11.7,.8),(-8.2,9.7,11.5,1.5),(-4,9.4,10.8,1.55)],paint)
    shaft((axle-3,14.3 if dirt else 11.6,-4.3 if dirt else -2.95),
          (axle-3,14.3 if dirt else 11.6,4.3 if dirt else 2.95),.27,carbon)
    if not electric:
        shaft((-3.5,5,1.9),(-11,8.2,2.2),.52,metal)


def harbor():
    ground = material("m0_ground", (.032,.044,.06))
    asphalt = material("m0_asphalt", (.054,.064,.087))
    walk = material("m0_concrete", (.16,.18,.215))
    glass = material("m0_windows", (.045,.065,.09))
    mark = material("m0_marking", (.65,.57,.34))
    facades = [material(f"m0_facade{i}", rgb) for i,rgb in enumerate(
        [(.41,.34,.27),(.21,.25,.30),(.15,.20,.28),(.28,.21,.19)])]
    rows, cols = [600,1500,2450,3350], [600,1600,2700,3800,4600]
    panel((2600,-8,1950),(5100,14,3500),ground,0)
    for z in rows:
        panel((2600,-1.05,z),(4210,2,226),walk,0)
        panel((2600,-.91,z),(4150,1.8,188),asphalt,0)
        for x in range(625,4590,100):
            if all(abs(c-x)>123 for c in cols):
                panel((x,.04,z),(36,.1,3),mark,0)
    for x in cols:
        panel((x,-.97,1975),(188,1.92,2920),asphalt,0)
    index = 0
    for row, (top,bottom) in enumerate(zip(rows, rows[1:])):
        for col, (left,right) in enumerate(zip(cols, cols[1:])):
            for i in range(3):
                for j in range(2):
                    x, z = left+(right-left)*(i+1)/4, top+(bottom-top)*(j+1)/3
                    w, d = 69+(row+col+j)%3*16, 104-i*12
                    height = 42+((row*41+col*53+i*32+j*17)%8)*21
                    panel((x,1,z),(2*w+36,2,2*d+36),walk,0)
                    panel((x,height/2,z),(2*w,height,2*d),facades[index%4],1.25)
                    panel((x,height+1.5,z),(2*w+2,3,2*d+2),walk,.5)
                    for y in range(17,height-6,19):
                        for side in (-1,1):
                            panel((x,y,z+side*d),(w*1.62,6,1.4),glass,0)
                    index += 1


def build(kind, out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    paint = material("m4_paint", (.55,.61,.72), .25)
    carbon = material("m0_carbon", (.038,.045,.055), .2)
    metal = material("m6_metal", (.31,.35,.4), .8)
    glass = material("m5_glass", (.045,.105,.15), .35, .16)
    if kind == "harbor":
        harbor()
    elif kind == "f10":
        formula(paint, carbon, metal, glass)
    else:
        motorcycle(kind, paint, carbon, metal, glass)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    bpy.context.object.name = "base"
    bpy.ops.export_scene.gltf(filepath=str(out / f"{kind}.glb"), export_format="GLB")


args = sys.argv[sys.argv.index("--")+1:]
output = Path(args[0]).resolve()
output.mkdir(parents=True, exist_ok=True)
for vehicle in args[1:] or ["f10","bee","mx","ridge","volt","harbor"]:
    build(vehicle, output)

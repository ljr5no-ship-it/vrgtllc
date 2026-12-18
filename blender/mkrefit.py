"""Build the five refit car bodies and modular aero parts for Apex Riot."""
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


def interpolated(sections, samples=5):
    for i, (a, b) in enumerate(zip(sections, sections[1:])):
        for step in range(samples):
            t = step / samples
            before = sections[max(0, i-1)]
            after = sections[min(len(sections)-1, i+2)]
            values = [a[0]+(b[0]-a[0])*t]
            for j in range(1,len(a)):
                u, v = a[j], b[j]
                slope1 = (v-before[j])/(b[0]-before[0])*(b[0]-a[0])
                slope2 = (after[j]-u)/(after[0]-a[0])*(b[0]-a[0])
                values.append((2*t**3-3*t*t+1)*u + (t**3-2*t*t+t)*slope1 +
                              (-2*t**3+3*t*t)*v + (t**3-t*t)*slope2)
            yield values
    yield sections[-1]


def shell(sections, mat, power=.72, glass=None, pillars=(), arches=None):
    count = 56
    stations = list(interpolated(sections))
    vertices, faces, trims = [], [], []
    for x, bottom, top, width in stations:
        for j in range(count):
            angle = math.tau*j/count
            c, s = math.cos(angle), math.sin(angle)
            z = width * math.copysign(abs(c)**power,c)
            y = (bottom+top)/2 + (top-bottom)/2*math.copysign(abs(s)**power,s)
            if arches and s > 0:
                axles, radius = arches
                bulge = max(math.exp(-((x-axle)/5.35)**2) for axle in axles)
                shoulders = math.exp(-((abs(c)-.72)/.52)**6)
                y += max(0, 2*radius+1.04-y)*bulge*shoulders
                z *= 1 + .105*bulge*max(0,s)**.65
            vertices.append(host((
                x, y,
                z
            )))
    faces.append(tuple(reversed(range(count))))
    trims.append(0)
    first, last = sections[0][0], sections[-1][0]
    for i in range(len(stations)-1):
        x = (stations[i][0]+stations[i+1][0])/2
        where = (x-first)/(last-first)
        for j in range(count):
            a, b = i*count+j, i*count+(j+1)%count
            faces.append((a,b,b+count,a+count))
            fraction = (j+.5)/count
            if glass and .04 < where < .955 and .007 < fraction < .493:
                side = min(fraction, .5-fraction)
                screen = where > .65 or where < .28
                pillars_here = any(abs(where-p) < .026 for p in pillars)
                pane = not pillars_here and (.050 < side < .166 or screen and side > .06)
                trims.append(int(pane))
            else:
                trims.append(0)
    faces.append(tuple(range(len(vertices)-count,len(vertices))))
    trims.append(0)
    mesh = bpy.data.meshes.new("Body surface")
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj = bpy.data.objects.new("Body surface",mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if glass:
        obj.data.materials.append(glass)
    for face, index in zip(mesh.polygons, trims):
        face.use_smooth = len(face.vertices)==4
        face.material_index = index
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")


# Stations are x, floor, top, half width. All vehicles retain their existing wheel mounts.
STYLES = {
    "c8": ("Revuelto", (12.2,-12), 3.3,
        [(-21,2.2,4.7,7.5),(-19,1.5,5.9,8.9),(-12,1.45,6.1,9.55),(-5,1.45,5.8,9.1),(4,1.45,5.1,8.8),(12,1.5,4.85,9.2),(17,1.6,4.45,8.9),(20.8,1.6,3.3,7.85),(21.6,1.8,2.7,6.4)],
        [(-12,4.8,5.95,6.2),(-8,4.85,7.7,7.1),(-3.8,4.7,9.9,7.4),(1.2,4.7,9.75,7.15),(5.8,4.65,7.7,6.45),(9,4.4,5.3,5.5)],
        (.84,.29,.045)),
    "gt": ("Chiron", (12.6,-11.8), 3.3,
        [(-21,2,5.3,7.8),(-19.5,1.5,6.6,9.15),(-12,1.45,6.75,9.7),(-4,1.45,6.1,9.25),(4,1.45,5.9,9.1),(12,1.45,5.8,9.4),(17,1.6,5.5,8.9),(20.4,1.7,4.65,7.4),(21.5,1.8,3.95,6.15)],
        [(-12,5,6.4,6.65),(-7.8,5,7.7,7.1),(-4.2,5,9.8,7.5),(1.4,4.9,10.2,7.4),(5.0,4.9,9.0,7.1),(9.0,4.8,5.85,6.0)],
        (.075,.24,.58)),
    "iron": ("Utopia", (12.2,-12), 3.5,
        [(-20.5,2.1,5.15,7.9),(-18.5,1.5,6.4,9.25),(-12,1.4,6.8,9.5),(-4,1.4,5.65,8.7),(4,1.4,5.05,8.7),(11,1.4,5.8,9.45),(16,1.5,5.6,8.8),(20,1.6,4.4,7.7),(21.4,1.8,3.4,6.2)],
        [(-11.5,4.78,5.85,4.6),(-7.8,4.8,8.1,5.9),(-4.3,4.75,10.15,6.65),(0.5,4.6,10.0,6.4),(4.5,4.5,8.2,5.75),(8.1,4.6,5.35,4.9)],
        (.52,.4,.25)),
    "pulse": ("Jesko", (12.3,-12), 3.3,
        [(-22,2.05,4.85,7.85),(-18,1.45,6.3,9.25),(-11,1.4,6.4,9.6),(-3.8,1.4,5.7,8.9),(4,1.4,5.2,8.6),(11.8,1.4,5.1,9.1),(16,1.4,4.5,8.7),(21,1.55,3.7,7.8),(22,1.7,2.6,6.9)],
        [(-11.8,4.75,5.9,5.5),(-7.2,4.85,8.1,6.4),(-3.2,4.8,9.35,7.15),(1.8,4.8,9.25,7.0),(5.7,4.6,7.45,6.3),(9.8,4.5,5.2,5.45)],
        (.73,.76,.79)),
    "rally": ("Brawler Rally", (11.8,-11.8), 3.6,
        [(-18.6,2.15,6,7.6),(-17,1.75,6.6,8.75),(-11,1.6,6.75,9.1),(-4,1.55,6.4,8.3),(5,1.55,6.25,8.3),(11,1.55,6.4,9.1),(17,1.8,5.9,8.5),(19.3,2,4.9,7.4)],
        [(-17,5.25,7.1,6.9),(-14,5.5,10.0,7.0),(-10,5.5,11.55,7.0),(-1.5,5.4,11.55,6.9),(3.5,5.4,10.05,6.7),(9,5.3,6.25,6.5)],
        (.135,.48,.35))
}

def stick(name, start, end, thickness, mat):
    shaft(start,end,thickness,mat)
    bpy.context.object.name=name

def arc_trim(name,x,y,z,rw,rh,start,end,thick,mat,plane="front"):
    def p(t):
        a=math.radians(t)
        return (x,y+rh*math.sin(a),z+rw*math.cos(a)) if plane=="front" else (x+rw*math.cos(a),y+rh*math.sin(a),z)
    for i in range(18):
        stick(name,p(start+(end-start)*i/18),p(start+(end-start)*(i+1)/18),thick,mat)

def arch_cut(obj,axles,r):
    for x in axles:
        for side in (-1,1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=r+.53,depth=5.1,location=host((x,r,10.03*side)),rotation=(math.pi/2,0,0))
            cutter=bpy.context.object
            bpy.context.view_layer.objects.active=obj
            modifier=obj.modifiers.new("Wheel arch", "BOOLEAN")
            modifier.operation="DIFFERENCE"
            modifier.object=cutter
            bpy.ops.object.modifier_apply(modifier=modifier.name)
            bpy.data.objects.remove(cutter,do_unlink=True)

def hood_lamps(obj, key, side, head, carbon):
    profiles = {
        "c8": [(17.1,6.25),(18.3,5.97),(19.6,5.05),(20.3,4.55)],
        "gt": [(19.6,4.05),(19.46,4.95),(19.25,5.85),(19.05,6.75)],
        "iron": [(18.28,5.57),(17.59,6.33)],
        "pulse": [(19.92,3.92),(19.16,5.35),(18.1,6.8),(17.22,7.10)],
        "rally": [(17.64,4.1),(17.51,4.81),(17.31,5.52),(17.07,6.23)]
    }
    def find(x,z):
        hit, loc, _, _ = obj.ray_cast(Vector(host((x,14,z*side))),Vector((0,0,-1)))
        return (loc.x,loc.z+.095,-loc.y) if hit else None
    nodes = profiles[key]
    if key in ("iron","gt","rally"):
        for x,z in nodes:
            p = find(x,z)
            q = find(x-.14,z)
            if p and q:
                stick("Lens bezel",(p[0],p[1]-.04,p[2]),q,.36 if key in ("iron","rally") else .27,carbon)
                stick("Headlamp lens",(p[0],p[1]+.10,p[2]),(q[0],q[1]+.12,q[2]),.29 if key in ("iron","rally") else .20,head)
        return
    for a,b in zip(nodes,nodes[1:]):
        for step in range(8):
            t, u = step/8, (step+1)/8
            p = find(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
            q = find(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u)
            if p and q:
                stick("Headlamp surround",p,q,.22,carbon)
                stick("Running light",(p[0],p[1]+.10,p[2]),(q[0],q[1]+.10,q[2]),.116,head)

def shoulder_trim(obj, side, center_x, center_y, mat):
    """Conform the Chiron window surround to the upper door and quarter."""
    points = []
    for i in range(37):
        angle = math.radians(62 + 239*i/36)
        x, y = center_x+4.0*math.cos(angle), center_y+2.6*math.sin(angle)
        hit, co, _, _ = obj.ray_cast(Vector(host((x,y,15*side))), Vector((0,side,0)))
        if hit:
            points.append((co.x,co.z,-co.y+.11*side))
    for a,b in zip(points,points[1:]):
        stick("Side inlet boundary",a,b,.11,mat)


def group(name,objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.object.join()
    bpy.context.object.name=name

def draw_car(key):
    name,axles,r,body,glass,c=STYLES[key]
    paint=material('m4_paint',(.70,.73,.78),.34,.30)
    window=material('m5_glass',(.115,.155,.194),.17,.21)
    black=material('m0_carbon',(.021,.027,.034),.15,.42)
    trim=material('m6_metal',(.51,.54,.60),.74,.29)
    head=material('m3_head',(.77,.9,1))
    tail=material('m3_tail',(.91,.025,.033))
    accent=material('m8_accent',(.65,.66,.68),.34)
    shell(body,paint,power=.53 if key in ('c8','rally') else .72, arches=(axles,r))
    body_mesh = bpy.context.object
    arch_cut(body_mesh,axles,r)
    cabin = [(x, bottom, top, width*.96) for x,bottom,top,width in glass]
    shell(cabin,paint,power=.68 if key!='rally' else .49,
          glass=window,pillars=(.31,.63) if key!='rally' else (.35,.56,.71))
    nose=body[-1][0]; rear=body[0][0]
    panel((nose-1.75,1.35,0),(4.3,.42,15.6),black,.12)
    panel((rear+1.5,1.5,0),(4.1,.55,15.5),black,.14)
    for side in (-1,1):
        hood_lamps(body_mesh,key,side,head,black)
        panel((.25,1.75,8.68*side),(15.7,.68,.76),black,.19)
        stick('Mirror stem',(4,6.5,6.0*side),(4.15,7.4,8.85*side),.16,black)
        panel((4.0,7.45,8.87*side),(1.45,.53,.86),paint,.23)
        panel((-2.9,4.81,8.83*side),(1.48,.12,.19),black,.042)
        stick('Recessed sill shadow',(4.7,2.11,8.56*side),(-6.7,2.18,8.65*side),.105,black)
        for end_x in axles:
            arc_trim('Wheel-opening edge',end_x,r,9.03*side,r+.5,r+.51,26,155,.086,paint,plane='side')
        if key=='c8':
            panel((19.36,3.34,5.67*side),(2.25,.76,4.0),black,.20)
            stick('Y running lamp',(20.09,3.7,4.1*side),(19.2,4.26,6.19*side),.13,head)
            stick('Y running lamp',(19.2,4.26,6.19*side),(17.94,4.6,7.7*side),.13,head)
            stick('Y running lamp',(19.2,4.26,6.19*side),(19.39,3.64,7.1*side),.13,head)
            intake = panel((-6.82,3.36,8.96*side),(5.0,1.1,.36),black,.33)
            intake.rotation_euler.y = side*.17
            stick('Intake shoulder',(-3.85,2.8,8.81*side),(-9.6,4.19,9.15*side),.16,paint)
            stick('Rear blade',(rear+.64,5.12,2.65*side),(rear+1.30,5.36,7.7*side),.22,tail)
            for j in range(5):panel((-10-j*.85,5.97,3.1*side),(.18,.15,3.22),black,.025)
        elif key=='gt':
            panel((19.72,4.63,5.59*side),(1.18,.53,4.5),black,.17)
            for j in range(4):panel((20.39-j*.11,4.84,side*(4.05+j*.94)),(.34,.28,.63),head,.065)
            shoulder_trim(body_mesh,side,-3.65,4.5,trim)
            stick('Rear light bar',(rear+.29,4.93,0),(rear+.67,5.13,7.5*side),.14,tail)
            for j in range(3):panel((rear+1.94,1.62,side*(j*.96+1.1)),(2.4,1.45,.19),black,.05)
        elif key=='iron':
            for j in range(2):
                stick('Round headlamp', (18.46-j*.72,4.62+j*.21,side*(5.38+j*.85)), (18.68-j*.72,4.71+j*.21,side*(5.38+j*.85)),.41,head)
                stick('Round tail lamp',(rear+.48,4.7+j*.7,side*(5.43+j*.72)),(rear+.76,4.73+j*.7,side*(5.43+j*.72)),.38,tail)
            arc_trim('Sill intake',-6.3,3.72,8.66*side,2.58,1.21,35,319,.18,black,plane='side')
            for k in range(2):
                stick('Quad exhaust',(rear+.04,5.85+k*.56,side*.49),(rear+1.02,5.73+k*.56,side*.49),.28,trim)
            panel((2.66,8.14,6.8*side),(1.36,.47,.59),paint,.15)
        elif key=='pulse':
            panel((19.67,3.72,5.8*side),(1.65,.38,4.6),black,.16)
            stick('Hook headlamp',(20.15,3.68,4.07*side),(18.14,4.38,7.73*side),.15,head)
            stick('Hook headlamp',(18.14,4.38,7.73*side),(17.2,4.58,7.65*side),.14,head)
            panel((-5.44,3.81,8.72*side),(5.16,1.11,.48),black,.34)
            stick('Intake shoulder',(-2.06,3.29,8.56*side),(-8.5,4.52,9.16*side),.16,paint)
            stick('High wing support',(rear+2.4,5.9,3.45*side),(rear+1.8,8.18,4.15*side),.28,black)
            stick('Tail blade',(rear+.38,4.65,2.0*side),(rear+.79,5.22,7.72*side),.17,tail)
        else:
            panel((18.27,5.35,5.46*side),(.50,.91,3.1),head,.19)
            panel((rear+.5,5.11,6.89*side),(.35,1.58,.65),tail,.18)
            panel((-14.6,2.0,8.01*side),(.31,1.20,1.55),black,.06)
            stick('Rally wing mount',(-14.35,9.15,5.25*side),(-15.3,11.7,5.8*side),.235,black)
    if key=='gt':
        panel((21.24,3.4,0),(.29,2.88,4.20),black,.53)
        arc_trim('Horseshoe surround',21.5,3.66,0,2.04,1.54,0,360,.15,trim)
    elif key=='pulse':
        panel((rear+1.4,8.25,0),(3.05,.38,16.2),black,.17)
        for side in (-1,1):panel((rear+1.5,8.27,8.0*side),(3.2,1.04,.23),paint,.06)
    elif key=='rally':
        panel((-15.30,11.85,0),(2.23,.31,12.7),black,.14)
        panel((16.72,3.65,0),(.38,2.15,7.2),black,.33)
        for j in (-2,-1,1,2):stick('Stage lamp',(19.03,5.75,j*1.3),(19.56,5.75,j*1.3),.37,head)
    else:
        panel((nose-.15,2.65,0),(.8,.62,9.10),black,.14)
    group('base',list(bpy.context.scene.objects))
    for n in range(1,5):
        before=set(bpy.context.scene.objects)
        panel((rear+1.85,6.99+n*.31,0),(1.46+n*.23,.25,14.0+n*.25),paint,.12)
        for side in (-1,1):
            stick('Wing support',(rear+2.25,5.50,4.36*side),(rear+1.85,6.97+n*.28,4.65*side),.13,black)
        group('sp'+str(n),[o for o in bpy.context.scene.objects if o not in before])
    for n in (1,2):
        before=set(bpy.context.scene.objects)
        for side in (-1,1):
            panel((.15,1.96,8.85*side),(15.1,.45,.61+(.38 if n==1 else 0)),accent if n==2 else black,.08)
        group('kit'+str(n),[o for o in bpy.context.scene.objects if o not in before])

args=sys.argv[sys.argv.index("--")+1:]
out=Path(args[0]).resolve()
out.mkdir(parents=True,exist_ok=True)
for key in args[1:] or STYLES:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    draw_car(key)
    bpy.ops.export_scene.gltf(filepath=str(out/(key+"-refit.glb")),export_format="GLB")
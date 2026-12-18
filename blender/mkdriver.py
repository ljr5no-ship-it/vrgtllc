from pathlib import Path
import sys
import bpy
from mathutils import Vector

src, out, project = map(Path,sys.argv[-3:])
bpy.ops.wm.read_factory_settings(use_empty=True)
verts, polys, groups = [], [], []
group = ''
for line in src.read_text().splitlines():
    fields = line.split()
    if not fields:
        continue
    if fields[0]=='v':
        x,y,z=map(float,fields[1:4])
        verts.append((x,-z,y))
    elif fields[0]=='g':
        group=fields[1]
    elif fields[0]=='f' and group in {'body','joint-l-eye','joint-r-eye'}:
        polys.append(tuple(int(s.split('/')[0])-1 for s in fields[1:]))
        groups.append(group)
def mat(name,rgb):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1)
    shader.inputs['Roughness'].default_value=.52
    return m
skin=mat('Skin',(.43,.237,.15))
suit=mat('Racing jacket',(.027,.044,.075))
body=[p for p,g in zip(polys,groups) if g=='body' and min(verts[i][2] for i in p)>4.52]
mesh=bpy.data.meshes.new('MakeHuman portrait bust')
mesh.from_pydata(verts,[],body)
mesh.update()
for m in [skin,suit]: mesh.materials.append(m)
for p in mesh.polygons:
    x,y,z=p.center
    if z<5.85: p.material_index=1
    p.use_smooth=True
obj=bpy.data.objects.new('Driver',mesh)
bpy.context.collection.objects.link(obj)
mod=obj.modifiers.new('Subdivided portrait surface','SUBSURF')
mod.levels=1
mod.render_levels=2
def sphere(name,location,scale,material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=location)
    o=bpy.context.object
    o.name=name
    o.scale=scale
    o.data.materials.append(material)
    for p in o.data.polygons:p.use_smooth=True
    return o
white=mat('Sclera',(.67,.64,.59))
iris=mat('Iris',(.085,.045,.026))
pupil=mat('Pupil',(.009,.007,.006))
for key in ('joint-l-eye','joint-r-eye'):
    points=[Vector(verts[i]) for p,g in zip(polys,groups) if g==key for i in p]
    c=sum(points,Vector())/len(points)
    print(key,c)
    # Helper joints mark the eyeball centers in source space.
    sphere('Eye',c,(.139,.137,.139),white)
    sphere('Iris',(c.x,c.y-.129,c.z),(.062,.012,.062),iris)
    sphere('Pupil',(c.x,c.y-.139,c.z),(.029,.006,.029),pupil)
def point(obj, where):
    obj.rotation_euler=(Vector(where)-obj.location).to_track_quat('-Z','Y').to_euler()
def light(name, loc, power, size, color):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.shape='DISK'
    data.size=size
    data.color=color
    ob=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(ob)
    ob.location=loc
    point(ob,(0,0,6.7))
light('Key',(-3,-5,9),650,4,(1,.89,.81))
light('Fill',(4,-4,6.8),350,4,(.75,.85,1))
light('Rim',(1.5,2.7,8),460,2.5,(.68,.81,1))
cam=bpy.data.objects.new('Portrait camera',bpy.data.cameras.new('Portrait lens'))
bpy.context.collection.objects.link(cam)
cam.location=(2.05,-10,7.18)
point(cam,(0,-.45,6.72))
cam.data.type='ORTHO'
cam.data.ortho_scale=3.42
sc=bpy.context.scene
sc.camera=cam
sc.render.engine='CYCLES'
sc.cycles.samples=12
sc.cycles.use_denoising=True
sc.world=bpy.data.worlds.new('Studio')
sc.world.color=(.16,.16,.16)
sc.render.film_transparent=True
bpy.context.preferences.filepaths.save_version=0
sc.render.resolution_x=560
sc.render.resolution_y=560
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='WEBP'
sc.render.image_settings.color_mode='RGBA'
sc.render.image_settings.quality=94
bpy.data.texts.new('Model credit').write('MakeHuman Community base.obj, CC0 1.0. Adapted as the VergentX driver portrait. https://github.com/makehumancommunity/makehuman')
bpy.ops.wm.save_as_mainfile(filepath=str(project.resolve()))
for i,rgb in enumerate([(.55,.322,.224),(.38,.176,.103),(.225,.093,.059),(.111,.046,.032)]):
    skin.diffuse_color=(*rgb,1)
    skin.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*rgb,1)
    sc.render.filepath=str((out/f'driver-{i}.webp').resolve())
    bpy.ops.render.render(write_still=True)
